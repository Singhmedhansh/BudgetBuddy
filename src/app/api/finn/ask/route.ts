import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import type { Turn } from "@/app/app/assistant-actions";
import { planIncludes } from "@/config/plans";
import { tripBudgetFromQuestion } from "@/domain/trip-budget";
import { ask, MESSAGES, type UsageStore } from "@/server/ai/assistant";
import { readAttachment } from "@/server/ai/attachment";
import { saveExchange } from "@/server/ai/chats";
import { databaseAnswerCache } from "@/server/ai/answer-cache";
import { loadFacts } from "@/server/ai/facts";
import { earlierText, isGeneralQuestion } from "@/server/ai/scope";
import { resolveFinnIntent } from "@/server/ai/intent";
import { isIntentFallbackCandidate } from "@/server/ai/intent-fallback";
import { draftForIntent, runFinnTool } from "@/server/ai/intent-tools";
import { quickRecordText } from "@/server/ai/finn-actions";
import { deterministicNotice } from "@/server/ai/guard";
import { autoSaveLogsOn } from "@/server/ai/finn-settings";
import { planLimitsFor } from "@/server/ai/session";
import { usageStoreFor } from "@/server/ai/usage-store";
import { requireSpace } from "@/server/context";
import { hashKey, hourWindow, withinLimit } from "@/server/rate-limit";

/**
 * One question to Finn, answered as a stream of newline-separated JSON events:
 *   {t:"status", v}   what Finn is doing ("Reading your records")
 *   {t:"delta", v}    a sentence that has already passed the figure check
 *   {t:"done", ...}   the final, fully checked answer (replaces what was streamed), with charts and the saved ids
 *   {t:"error", message, code, retryable, limit?}   never an HTTP 500: a failure is a structured event and the message is not counted
 * The same rules as the form action apply: sign-in, plan allowance, figure checks and saving.
 */
export const maxDuration = 60;

/** How many fixed answers (delete, wipe, system-prompt requests) are saved to a person's chat history per hour. Not exported: a route file may only export its handlers and settings. */
const FIXED_REPLIES_PER_HOUR = 60;

const history = z
  .array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string().max(2000),
    }),
  )
  .max(40);

export async function POST(request: NextRequest) {
  let ctx: Awaited<ReturnType<typeof requireSpace>>;
  try {
    ctx = await requireSpace();
  } catch {
    return NextResponse.json({ error: "signin" }, { status: 401 });
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const question = String(form.get("question") ?? "");
  const chatField = String(form.get("chat") ?? "");
  const chatId = /^[0-9a-f-]{36}$/i.test(chatField) ? chatField : null;
  let past: z.infer<typeof history> = [];
  try {
    const p = history.safeParse(
      JSON.parse(String(form.get("history") ?? "[]")),
    );
    if (p.success) past = p.data;
  } catch {
    /* a malformed history field is an empty conversation */
  }
  const file = form.get("file");
  const brief = form.get("brief") === "1";

  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (o: Record<string, unknown>) => {
        try {
          controller.enqueue(enc.encode(JSON.stringify(o) + "\n"));
        } catch {
          /* the person closed the tab */
        }
      };
      // Say something at once: the person should see Finn react before any database work starts.
      send({ t: "status", v: "Thinking" });
      const t0 = performance.now();
      const marks: Record<string, number> = {};
      const mark = (k: string) => {
        marks[k] = Math.round(performance.now() - t0);
      };
      try {
        let doc: { name: string; text: string } | undefined;
        let saveAs = question.trim();
        if (file instanceof File && file.size > 0) {
          const a = await readAttachment(file);
          if (!a.ok) {
            send({ t: "error", message: a.message });
            return;
          }
          doc = { name: a.name, text: a.text };
          saveAs = `[Attached: ${a.name}] ${saveAs}`;
        }

        // Delete, wipe and reset requests get a fixed answer first: they must never be read as "add an entry" below.
        const refused = doc ? null : deterministicNotice(question);
        if (refused) {
          const reply: Turn = {
            role: "assistant",
            content: refused.text,
            source: "general",
            visuals: refused.visuals,
          };
          // A fixed answer costs no model call and no allowance, so it must not become an unlimited way to write chat
          // history either: past FIXED_REPLIES_PER_HOUR the answer is still shown, but no longer saved. If the limit
          // cannot be counted it counts as reached (fail closed).
          const persist = await withinLimit(
            "finn_fixed_hour",
            hashKey("user", ctx.user.id),
            hourWindow(),
            FIXED_REPLIES_PER_HOUR,
          );
          const saved = persist
            ? await saveExchange(ctx.supabase, {
                userId: ctx.user.id,
                spaceId: ctx.space.id,
                chatId,
                question: saveAs,
                answer: reply,
              })
            : null;
          send({
            t: "done",
            answer: reply.content,
            source: reply.source,
            visuals: reply.visuals ?? [],
            id: saved?.answerId ?? null,
            chatId: saved?.chatId ?? chatId,
            proposal: true,
          });
          return;
        }

        const intent = doc ? null : resolveFinnIntent(question, past);
        // A request to change something becomes a card to confirm: no model, no allowance used.
        if (intent) {
          try {
            const proposal = await draftForIntent(intent, question, past, ctx);
            if (proposal) {
              // Saved at once, with an Undo, only when the person opted in. The stored copy keeps the confirm card.
              const auto = proposal.quick && (await autoSaveLogsOn(ctx));
              const reply: Turn = {
                role: "assistant",
                content: proposal.text,
                source: "figures",
                visuals: proposal.visuals,
              };
              const persist = await withinLimit("finn_fixed_hour", hashKey("user", ctx.user.id), hourWindow(), FIXED_REPLIES_PER_HOUR);
              const saved = persist ? await saveExchange(ctx.supabase, {
                userId: ctx.user.id,
                spaceId: ctx.space.id,
                chatId,
                question: saveAs,
                answer: reply,
              }) : null;
              send({
                t: "done",
                // The stored copy keeps the confirm wording; what is shown now says "Recorded" when it is being saved at once.
                answer: quickRecordText(reply.content, reply.visuals?.length ?? 1, Boolean(auto)),
                source: reply.source,
                visuals: auto
                  ? (reply.visuals ?? []).map((v) =>
                      v.type === "action" && v.action.kind === "add_transaction"
                        ? { ...v, action: { ...v.action, auto: true } }
                        : v,
                    )
                  : (reply.visuals ?? []),
                id: saved?.answerId ?? null,
                chatId: saved?.chatId ?? chatId,
                proposal: true,
              });
              return;
            }
          } catch {
            if (intent.kind === "draft_transaction") {
              send({ t: "done", answer: "I couldn't prepare that record. Nothing was saved; please try again.", source: "general", visuals: [], proposal: true });
              return;
            }
          }
        }

        const usage: UsageStore = usageStoreFor(ctx.user.id);
        // Start reading their records now: the plan lookup below and the records load run side by side.
        // A general question needs none of their records, so nothing is loaded for it.
        const general = !doc && isGeneralQuestion(question, earlierText(past));
        const tripCurrency = ctx.space.currency;
        const tripBudget = !doc && (tripCurrency === "INR" || tripCurrency === "USD") ? tripBudgetFromQuestion(question, tripCurrency) : undefined;
        const usesTool = intent && intent.kind !== "answer" && intent.kind !== "draft_transaction";
        const classify = intent?.kind === "answer" && isIntentFallbackCandidate(question);
        const factsNow = general || tripBudget || usesTool || classify ? null : loadFacts(ctx);
        factsNow?.catch(() => undefined);
        const { plan, limits } = await planLimitsFor(ctx);
        mark("plan");
        const toolAnswer = usesTool ? await runFinnTool(intent, ctx, plan) : null;
        const out = tripBudget ? {
          ok: true as const,
          source: "general" as const,
          answer: "I can help you split that trip budget. Add your route, trip length and group size, then adjust the suggested amounts.",
          visuals: [{ type: "link" as const, title: "Trip budget", body: "Allocate travel, stay, food, activities and a buffer.", cta: "Open trip planner", href: `/app/assistant/trip?budget=${tripBudget}` }],
        } : toolAnswer ?? await ask(
          question,
          {
            usage,
            plan: limits,
            charts: planIncludes(plan, "finnCharts"),
            runReadOnlyIntent: classify ? (resolved) => runFinnTool(resolved, ctx, plan) : undefined,
            loadFacts: () => factsNow ?? loadFacts(ctx),
            region: {
              country: ctx.profile.country ?? null,
              currency: ctx.space.currency,
            },
            answerCache: databaseAnswerCache(),
            brief,
            trace: mark,
            // The person pressed Cancel or left: stop asking providers and give the reservation back.
            signal: request.signal,
            document: doc,
            stream: {
              status: (v) => send({ t: "status", v }),
              delta: (v) => send({ t: "delta", v }),
            },
          },
          past.map(({ role, content }) => ({ role, content })),
        );
        if (!out.ok) {
          send({
            t: "error",
            message: out.message ?? MESSAGES.unavailable,
            // A structured error, never a 500: the page shows the sentence and offers Retry when trying again can help.
            code: out.reason,
            retryable: out.reason === "unavailable" || out.reason === "timeout" || out.reason === "busy",
            limit:
              out.reason === "plan_window"
                ? { kind: "window", plan, retryAt: out.retryAt ?? null }
                : out.reason === "plan_day"
                  ? { kind: "day", plan }
                  : out.reason === "plan_month"
                    ? { kind: "month", plan }
                    : undefined,
          });
          return;
        }
        const answer: Turn = {
          role: "assistant",
          content: out.answer,
          source: out.source,
          visuals: out.visuals,
        };
        const persist = out.source !== "figures" || await withinLimit("finn_fixed_hour", hashKey("user", ctx.user.id), hourWindow(), FIXED_REPLIES_PER_HOUR);
        const saved = persist ? await saveExchange(ctx.supabase, {
          userId: ctx.user.id,
          spaceId: ctx.space.id,
          chatId,
          question: saveAs,
          answer,
        }) : null;
        send({
          t: "done",
          answer: out.answer,
          source: out.source,
          visuals: out.visuals ?? [],
          id: saved?.answerId ?? null,
          chatId: saved?.chatId ?? chatId,
          // Stage timings in milliseconds from the start of the request. Names and numbers only.
          timing: { ...marks, total: Math.round(performance.now() - t0) },
        });
      } catch {
        send({
          t: "error",
          message: MESSAGES.unavailable,
          code: "unavailable",
          retryable: true,
        });
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });
  return new Response(body, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
    },
  });
}

/** A no-op that wakes this route's server instance, so the first real question does not pay for a cold start. */
export async function GET() {
  return new Response(null, {
    status: 204,
    headers: { "cache-control": "no-store" },
  });
}
