import { billingEnabled } from "@/server/payments/config";
import { aiStatus, readAiConfig, type AiConfig } from "./config";
import { referenceFor } from "@/config/reference-data";
import { detectCalculation } from "./calculators";
import { detectScenario } from "./scenario";
import { isIntentFallbackCandidate, parseReadOnlyIntent, READ_ONLY_INTENT_PROMPT } from "./intent-fallback";
import type { FinnIntent } from "./intent";
import { hinglishLedgerAnswer, hypotheticalCashFlow, monthlyCutAnswer } from "./read-only-answers";
import { ONE_FEATURES } from "@/config/plans";
import { buildVisuals, gateVisuals, type Visual } from "./visuals";
import {
  clean,
  enforceFigures,
  factsSummary,
  savingsPlan,
  splitTag,
  statedFigures,
  generalPrompt,
  systemPrompt,
  type Facts,
} from "./grounding";
import {
  AiUnavailableError,
  generate,
  generateStream,
  type RouterResult,
} from "./router";
import { SentenceVerifier } from "./stream";
import { finnFlag } from "./flags";
import { detectLanguage, noteUnrecognised } from "./language";
import { trimTruncated } from "./text-shape";
import { reconcileWithVisuals, visualsNote } from "./reconcile";
import { cacheKey, type AnswerCache } from "./answer-cache";
import {
  earlierText,
  emptyFacts,
  isGeneralQuestion,
  pruneFacts,
} from "./scope";
import {
  deterministicNotice,
  findActionClaims,
  noActionNotice,
  type Notice,
} from "./guard";
import type { ChatMessage, CompletionRequest } from "./types";

export type AssistantOutcome =
  | {
      ok: true;
      answer: string;
      verified: true;
      source: "model" | "figures" | "general";
      visuals?: Visual[];
    }
  | {
      ok: false;
      reason:
        | "disabled"
        | "no_providers"
        | "plan_day"
        | "plan_month"
        | "plan_window"
        | "minute"
        | "too_long"
        | "empty"
        | "hourly"
        | "daily"
        | "unavailable"
        | "timeout"
        | "busy"
        | "not_ready";
      message: string;
      /** When the next message frees up, for a window or burst limit. ISO time. */
      retryAt?: string;
    };

/** Sentences shown to people. None names a provider, a key, a model or an internal error. */
export const MESSAGES = {
  disabled:
    "The assistant is not switched on yet. Your dashboard and Analytics already show every figure it will use.",
  no_providers:
    "The assistant is not switched on yet. Your dashboard and Analytics already show every figure it will use.",
  empty:
    "Ask a question about your own money, for example how much you spent this month.",
  hourly:
    "You have reached the hourly limit for the assistant. Try again a little later.",
  daily:
    "You have used today's assistant allowance. It resets within 24 hours.",
  plan_day:
    "You have used all of today's questions for your plan. They reset at midnight.",
  plan_window:
    "You have used the Finn messages for this stretch. More free up in a few hours. Recording what you spent still works.",
  minute:
    "That is a lot of messages in a minute. Give Finn a few seconds and try again.",
  plan_month:
    "You have used this month's Finn allowance for your plan. It resets on the 1st.",
  busy: "Finn is very busy right now and the free service has hit its limit for the moment. Try again in a minute. This did not use up one of your questions.",
  unavailable:
    "Finn could not answer right now. This did not use up one of your messages. Please try again in a moment.",
  timeout:
    "Finn took too long to answer, so I stopped waiting. This did not use up one of your messages. Please try again.",
  not_ready:
    "The assistant needs a database update that has not been applied yet.",
} as const;

export interface UsageResult {
  status: "ok" | "error";
  provider: string | null;
  model: string | null;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  /** Failure category (rate_limit, auth, timeout, ...) for the usage dashboard. Never a message or a key. */
  errorKind?: string | null;
  attempts?: number;
  fallbacks?: number;
  rateLimited?: number;
}

export interface UsageStore {
  /** Reserve a call before making it, so parallel requests cannot slip past the limits. */
  reserve(limits: {
    perHour: number;
    tokensPerDay: number;
    plan?: {
      questionsPerDay: number;
      questionsPerWindow?: number;
      windowHours?: number;
      perMinute?: number;
      tokensPerMonth: number;
      dayStart: string;
      monthStart: string;
    };
  }): Promise<
    | { allowed: true; id: number }
    | {
        allowed: false;
        reason:
          | "hourly"
          | "daily"
          | "plan_day"
          | "plan_month"
          | "plan_window"
          | "minute";
        retryAt?: string;
      }
    | { allowed: false; reason: "not_ready" }
  >;
  settle(id: number, r: UsageResult): Promise<void>;
}

export interface AssistantDeps {
  runReadOnlyIntent?: (intent: FinnIntent) => Promise<Extract<AssistantOutcome, { ok: true }> | null>;
  /** Whether the person's plan includes charts in answers (FinTrack One). Absent means no: charts are removed. */
  charts?: boolean;
  config?: AiConfig;
  usage: UsageStore;
  /** The person's plan allowance and the start of their day and month, counted in the database. */
  plan?: {
    questionsPerDay: number;
    questionsPerWindow?: number;
    windowHours?: number;
    perMinute?: number;
    tokensPerMonth: number;
    dayStart: string;
    monthStart: string;
  };
  loadFacts: () => Promise<Facts>;
  /** A smaller chat window: shorter answers, which are also faster. */
  brief?: boolean;
  /** Called as each stage finishes, for timing. Receives only a stage name. */
  trace?: (
    stage: "cache" | "reserved" | "facts" | "first_text" | "model_done",
  ) => void;
  /** Their country and currency. Needed to answer a general question without loading any of their records. */
  region?: { country: string | null; currency: string };
  /** Shared answers to general questions. Absent means every question goes to a model. */
  answerCache?: AnswerCache | null;
  /** A file the person attached to this question (text already extracted). Used for this question only, never stored. */
  document?: { name: string; text: string };
  /** When set, the answer is released sentence by sentence as it is written, each checked first. */
  stream?: {
    status?: (text: string) => void;
    delta: (text: string) => void;
  };
  generateStream?: (
    config: AiConfig,
    req: CompletionRequest,
    onDelta: (text: string) => void,
  ) => Promise<RouterResult>;
  generate?: (
    config: AiConfig,
    req: CompletionRequest,
  ) => Promise<RouterResult>;
  now?: () => number;
  /** The person closed the page or pressed Cancel: stop asking providers and give the reservation back. */
  signal?: AbortSignal;
  /** Overrides the configured overall deadline (milliseconds). For tests. */
  deadlineMs?: number;
}

/**
 * A fixed answer, with no model and no allowance used. Its source is "general" so it never carries the "figures checked
 * against your records" badge: nothing in it comes from, or was done to, the records.
 */
const noticeOutcome = (n: Notice): AssistantOutcome => ({
  ok: true,
  answer: n.text,
  verified: true,
  source: "general",
  visuals: n.visuals,
});

const fail = (
  reason: Extract<AssistantOutcome, { ok: false }>["reason"],
): AssistantOutcome => ({
  ok: false,
  reason,
  message: MESSAGES[reason as keyof typeof MESSAGES] ?? MESSAGES.unavailable,
});

/**
 * One question, end to end. Order is deliberate: validate, check the switch, reserve usage, gather verified figures,
 * call a provider, verify every figure in the answer, then settle usage. No provider is called unless the assistant
 * is enabled, configured, within limits and has facts to ground on.
 */
export async function ask(
  question: string,
  deps: AssistantDeps,
  history: ChatMessage[] = [],
): Promise<AssistantOutcome> {
  const config = deps.config ?? readAiConfig();
  const status = aiStatus(config);
  if (!status.available) return fail(status.reason);

  const q = question.replace(/\s+/g, " ").trim();
  if (!q) return fail("empty");
  if (q.length > config.limits.maxQuestionChars)
    return {
      ok: false,
      reason: "too_long",
      message: `Keep the question under ${config.limits.maxQuestionChars} characters.`,
    };

  // Requests Finn cannot carry out ("delete all my transactions") get a fixed answer before anything else happens.
  const refused = deterministicNotice(q);
  if (refused) return noticeOutcome(refused);

  // A question that needs none of their records is answered without loading any, and may already have an answer.
  const earlier = earlierText(history);
  const general =
    Boolean(deps.region) && !deps.document && isGeneralQuestion(q, earlier);
  // A Hindi or Hinglish message that reaches here as a general question was not recognised as one about their records
  // (anything to record has already been taken as a card). Counted by language only, never with its text.
  if (general) noteUnrecognised(detectLanguage(q));
  const calc = general ? detectCalculation(q) : null;
  const cache =
    general && !calc && history.length === 0 && q.length <= 240
      ? (deps.answerCache ?? null)
      : null;
  const key =
    cache && deps.region ? cacheKey(q, deps.region, Boolean(deps.brief)) : "";
  if (cache) {
    const hit = await cache.get(key);
    if (hit && findActionClaims(hit).length === 0) {
      deps.trace?.("cache");
      deps.stream?.delta(hit);
      return {
        ok: true,
        answer: hit,
        verified: true,
        source: "general",
        visuals: [],
      };
    }
  }

  const slot = await deps.usage.reserve({
    perHour: config.limits.perHour,
    tokensPerDay: config.limits.tokensPerDay,
    plan: deps.plan,
  });
  deps.trace?.("reserved");
  if (!slot.allowed)
    return {
      ...fail(slot.reason),
      ...("retryAt" in slot && slot.retryAt ? { retryAt: slot.retryAt } : {}),
    };

  const now = deps.now ?? Date.now;
  const started = now();
  // Exactly one settle per reservation, whatever happens: a finished answer, a failure, a deadline, a closed page or an
  // unexpected error. Only an "ok" settle counts against the person's messages, so every failure path gives it back.
  let settled = false;
  let classification: RouterResult | undefined;
  const settle = (
    status: "ok" | "error",
    r?: RouterResult,
    failure?: { kind: string; attempts: number; rateLimited: number },
  ) => {
    if (settled) return Promise.resolve();
    settled = true;
    return deps.usage
      .settle(slot.id, {
        status,
        provider: r?.provider ?? classification?.provider ?? null,
        model: r?.model ?? classification?.model ?? null,
        promptTokens: (r?.promptTokens ?? 0) + (classification?.promptTokens ?? 0),
        completionTokens: (r?.completionTokens ?? 0) + (classification?.completionTokens ?? 0),
        latencyMs: now() - started,
        errorKind: failure?.kind ?? null,
        attempts: (r?.attempts ?? failure?.attempts ?? 0) + (classification?.attempts ?? 0),
        fallbacks: r?.fallbacks ?? Math.max(0, (failure?.attempts ?? 0) - 1),
        rateLimited: (r?.rateLimited ?? failure?.rateLimited ?? 0) + (classification?.rateLimited ?? 0),
      })
      .catch(() => undefined);
  };

  // One deadline for the whole question, across every provider, retry and fallback. It also fires when the person leaves.
  const deadline = new AbortController();
  // Plain chat gets 7 s to a first token inside 15 s overall. A request with an attached statement, or one that asks for a
  // long plan, is given more room: 20 s per provider inside 35 s overall (still under the route's 60 s limit).
  const heavy = isHeavyRequest(q, Boolean(deps.document));
  const deadlineMs =
    deps.deadlineMs ??
    (heavy
      ? (config.limits.heavyDeadlineMs ?? 35_000)
      : (config.limits.deadlineMs ?? 15_000));
  const providerTimeoutMs = heavy
    ? (config.limits.heavyTimeoutMs ?? 20_000)
    : config.limits.timeoutMs;
  const timer = setTimeout(() => deadline.abort("deadline"), deadlineMs);
  const leave = () => deadline.abort("aborted");
  if (deps.signal?.aborted) leave();
  else deps.signal?.addEventListener("abort", leave, { once: true });
  const over = new Promise<never>((_, reject) => {
    const stop = () =>
      reject(
        new AiUnavailableError(
          deadline.signal.reason === "aborted" ? "aborted" : "deadline",
        ),
      );
    if (deadline.signal.aborted) stop();
    else deadline.signal.addEventListener("abort", stop, { once: true });
  });
  over.catch(() => undefined);

  try {
    const work = answer();
    work.catch(() => undefined); // if the deadline wins, a late failure here is not an unhandled rejection
    return await Promise.race([work, over]);
  } catch (e) {
    const trail = e instanceof AiUnavailableError ? e.trail : [];
    const cause = e instanceof AiUnavailableError ? e.cause_ : "internal";
    await settle("error", undefined, {
      kind:
        cause === "deadline"
          ? "timeout"
          : cause === "all_failed"
            ? (trail.at(-1)?.kind ?? "all_failed")
            : cause,
      attempts: trail.length,
      rateLimited: trail.filter((t) => t.kind === "rate_limit").length,
    });
    return fail(cause === "deadline" ? "timeout" : "unavailable");
  } finally {
    clearTimeout(timer);
    deps.signal?.removeEventListener("abort", leave);
    // A path that returned without settling (an unexpected throw is caught above; this is the backstop): never leave it pending.
    await settle("error", undefined, {
      kind: "internal",
      attempts: 0,
      rateLimited: 0,
    });
  }

  async function answer(): Promise<AssistantOutcome> {
    const hypothetical = deps.document ? null : hypotheticalCashFlow(q);
    if (hypothetical) {
      await settle("ok");
      return { ok: true, answer: hypothetical, verified: true, source: "general", visuals: [] };
    }

    if (!deps.document && deps.runReadOnlyIntent && isIntentFallbackCandidate(q)) {
      const signal = AbortSignal.any([deadline.signal, AbortSignal.timeout(2500)]);
      try {
        classification = await (deps.generate ?? generate)(config, {
          system: READ_ONLY_INTENT_PROMPT,
          messages: [{ role: "user", content: q }],
          maxOutputTokens: 240,
          timeoutMs: 2000,
          signal,
        });
      } catch {
        // The normal answer path is still available when intent classification fails.
      }
      const intent = classification && !classification.truncated && parseReadOnlyIntent(classification.text);
      if (intent && !signal.aborted) {
        const answer = await deps.runReadOnlyIntent(intent);
        if (answer) {
          await settle("ok");
          return answer;
        }
      }
    }

    let facts: Facts;
    deps.stream?.status?.(general ? "Thinking" : "Reading your records");
    try {
      facts =
        general && deps.region
          ? emptyFacts(deps.region, new Date(now()).toISOString().slice(0, 10))
          : await deps.loadFacts();
      deps.trace?.("facts");
    } catch {
      await settle("error", undefined, {
        kind: "facts",
        attempts: 0,
        rateLimited: 0,
      });
      return fail("unavailable");
    }

    const monthlyCut = !deps.document ? monthlyCutAnswer(q, facts.space.currency) : null;
    if (monthlyCut) { await settle("ok"); return { ok: true, answer: monthlyCut, verified: true, source: "general", visuals: [] }; }

    const ledgerAnswer = !general && !deps.document && finnFlag("FINN_HINGLISH_ROUTING")
      ? hinglishLedgerAnswer(q, facts)
      : null;
    if (ledgerAnswer) {
      await settle("ok");
      return { ok: true, answer: ledgerAnswer, verified: true, source: "figures", visuals: [] };
    }

    // Figures they typed themselves are theirs to repeat; the check must not mistake them for invented ones.
    const said = general ? undefined : statedFigures(q, earlier);
    if (said) facts = { ...facts, said };
    const plan = savingsPlan(q, facts);
    if (plan) facts = { ...facts, savingsPlan: plan };
    const calculation = detectCalculation(q);
    if (calculation) facts = { ...facts, calculation };
    const scenario = detectScenario(q, facts);
    if (scenario) facts = { ...facts, scenario };
    const reference = referenceFor(q);
    if (reference.length) facts = { ...facts, reference };
    if (deps.document)
      facts = {
        ...facts,
        document: {
          name: clean(deps.document.name, 80),
          text: deps.document.text
            .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, " ")
            .slice(0, 12_000),
        },
      };

    // Pictures are drawn from everything known; the model is shown only what the question needs.
    const allFacts = facts;
    const shown = general ? facts : pruneFacts(facts, q, earlier);
    facts = shown;
    // The pictures are decided now, before the model writes, so it is told what will be shown and its words match it.
    const chartAgreement = finnFlag("FINN_CHART_AGREEMENT");
    const planned = visualsFor(general ? "G" : "A", facts, allFacts);

    // Only the last few turns are sent, capped in length, so a long conversation cannot inflate cost.
    const turns = history
      .slice(-4)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 800) }));
    const req: CompletionRequest = {
      system: general
        ? generalPrompt(facts, {
            brief: deps.brief,
            visualsNote: chartAgreement ? visualsNote(planned) : undefined,
          })
        : systemPrompt(facts, {
            brief: deps.brief,
            visualsNote: chartAgreement ? visualsNote(planned) : undefined,
          }),
      ...(general ? { general: true } : {}),
      ...(general && !facts.calculation ? { tier: "light" as const } : {}),
      messages: [...turns, { role: "user", content: q }],
      maxOutputTokens: deps.brief
        ? Math.min(config.limits.maxOutputTokens, 280)
        : config.limits.maxOutputTokens,
      signal: deadline.signal,
      timeoutMs: providerTimeoutMs,
    };
    let out: RouterResult;
    let firstText = false;
    const verifier = deps.stream
      ? new SentenceVerifier(facts, deps.stream.delta)
      : null;
    deps.stream?.status?.("Working it out");
    try {
      out = verifier
        ? await (deps.generateStream ?? generateStreamed(deps.generate))(
            config,
            req,
            (t) => {
              if (!firstText) {
                firstText = true;
                deps.trace?.("first_text");
              }
              verifier.push(t);
            },
          )
        : await (deps.generate ?? generate)(config, req);
      verifier?.finish();
      deps.trace?.("model_done");
    } catch (e) {
      const trail = e instanceof AiUnavailableError ? e.trail : [];
      const kind =
        e instanceof AiUnavailableError
          ? e.cause_ === "all_failed"
            ? (trail.at(-1)?.kind ?? "all_failed")
            : e.cause_ === "deadline"
              ? "timeout"
              : e.cause_
          : "internal";
      await settle("error", undefined, {
        kind,
        attempts: trail.length,
        rateLimited: trail.filter((t) => t.kind === "rate_limit").length,
      });
      // Every provider refused because its free quota is used up: say so, rather than a vague failure.
      const busy =
        trail.length > 0 && trail.every((t) => t.kind === "rate_limit");
      return fail(
        busy
          ? "busy"
          : e instanceof AiUnavailableError && e.cause_ === "deadline"
            ? "timeout"
            : "unavailable",
      );
    }

    // The model stopped because it ran out of room: never show an answer that ends mid-sentence or mid-list.
    if (out.truncated && finnFlag("FINN_TRUNCATION_HANDLING"))
      out = await completeCutOff(out, req);

    let outcome: AssistantOutcome;
    try {
      outcome = await finish(out, facts, allFacts, said);
    } catch {
      // Something went wrong turning the model's text into an answer: the person gets no answer, so it is not counted.
      await settle("error", out, {
        kind: "internal",
        attempts: out.attempts,
        rateLimited: out.rateLimited,
      });
      return fail("unavailable");
    }
    await settle("ok", out);
    return outcome;
  }

  /** The pictures for this question, built from the verified facts and then limited by the person's plan. Never throws. */
  function visualsFor(tag: "A" | "G", facts: Facts, allFacts: Facts): Visual[] {
    let visuals: Visual[] = [];
    try {
      visuals =
        facts.document || (tag === "G" && !facts.calculation)
          ? []
          : buildVisuals(q, allFacts);
    } catch {
      visuals = [];
    }
    return gateVisuals(
      visuals,
      deps.charts === true,
      billingEnabled() ? { title: ONE_FEATURES.finnCharts.upgradeTitle, body: ONE_FEATURES.finnCharts.upgradeBody, cta: "See FinTrack One", href: "/app/billing" } : null,
    );
  }

  /**
   * An answer cut off by the length limit. It is trimmed back to its last complete sentence or list item; if hardly
   * anything is left, the question is asked once more with an instruction to answer briefly. The second call is part of
   * the same message: nothing more is reserved or counted.
   */
  async function completeCutOff(
    cut: RouterResult,
    req: CompletionRequest,
  ): Promise<RouterResult> {
    const { tag, body } = splitTag(cut.text);
    const trimmed = trimTruncated(body);
    if (trimmed.length >= 40)
      return { ...cut, text: `[${tag}] ${trimmed}`, truncated: false };
    if (!deadline.signal.aborted) {
      try {
        const again = await (deps.generate ?? generate)(config, {
          ...req,
          system: `${req.system}\n\nYour previous reply was cut off. Answer again in at most 60 words, finish every sentence, and use no lists or tables.`,
          maxOutputTokens: Math.min(req.maxOutputTokens, 220),
        });
        const t = splitTag(again.text);
        const text = again.truncated ? trimTruncated(t.body) : t.body;
        if (text)
          return {
            ...again,
            text: `[${t.tag}] ${text}`,
            truncated: false,
            promptTokens: cut.promptTokens + again.promptTokens,
            completionTokens: cut.completionTokens + again.completionTokens,
            attempts: cut.attempts + again.attempts,
            fallbacks: cut.fallbacks + again.fallbacks,
            rateLimited: cut.rateLimited + again.rateLimited,
          };
      } catch {
        /* fall back to what the first reply allows */
      }
    }
    return {
      ...cut,
      text: trimmed
        ? `[${tag}] ${trimmed}`
        : "[G] I ran out of room before finishing that answer. Ask again, or ask for a shorter answer.",
      truncated: false,
    };
  }

  async function finish(
    out: RouterResult,
    facts: Facts,
    allFacts: Facts,
    said: Facts["said"],
  ): Promise<AssistantOutcome> {
    // Every figure about the person must come from the facts. General answers may quote benchmarks, but never their numbers.
    const { tag, body } = splitTag(out.text);
    // A model never changes anything, so a sentence saying a change was made has no receipt behind it. The whole reply is
    // replaced by a fixed statement of what did happen: nothing.
    if (findActionClaims(body).length > 0)
      return noticeOutcome(noActionNotice());
    const checked = enforceFigures(body, tag, facts);
    if (!checked)
      return general
        ? {
            ok: true,
            answer:
              "I could not put together a reliable answer to that one. Try asking it another way.",
            verified: true,
            source: "general",
            visuals: [],
          }
        : {
            ok: true,
            answer: `${
              said
                ? "I could not turn those figures into a reliable answer. Tell me what you want worked out, such as how long the money lasts or how to split it, and I will use them. For now, here is what your records show. "
                : "I could not put together a reliable answer to that one, so here is what your records show. "
            }${factsSummary(facts)}`,
            verified: true,
            source: "figures",
          };
    // Pictures come from the verified facts, never from the model. A general answer gets one only for a what-if with numbers.
    const visuals = visualsFor(tag, facts, allFacts);
    // Whatever the model still said that contradicts the pictures actually shown ("copy this into Excel" above a chart) goes.
    const agreed = finnFlag("FINN_CHART_AGREEMENT")
      ? reconcileWithVisuals(checked.text, visuals)
      : { text: checked.text, removed: 0 };
    if (!agreed.text)
      return {
        ok: true,
        answer: `${factsSummary(facts)}`,
        verified: true,
        source: "figures",
        visuals,
      };
    // A clean general answer contains nothing about anyone, so it can serve the next person who asks the same thing.
    if (
      cache &&
      tag === "G" &&
      checked.clean &&
      agreed.removed === 0 &&
      checked.text.length >= 20
    )
      await cache.set(key, checked.text);
    return {
      ok: true,
      answer: agreed.text,
      verified: true,
      source: tag === "G" ? "general" : "model",
      visuals,
    };
  }
}

/** Asks for a plan, a schedule or a detailed walk-through: a long answer, which needs longer than a quick reply. */
const LONG_PLAN =
  /\b(plan|roadmap|schedule|step[- ]by[- ]step|in detail|detailed|month[- ]by[- ]month|strategy|walk me through)\b/i;

/** An attached statement or a long-plan question gets the longer time limits. */
export function isHeavyRequest(question: string, hasDocument: boolean): boolean {
  return hasDocument || LONG_PLAN.test(question);
}

/** Streams through the gateway, or, when a test supplies its own generate, calls it once and passes the whole text on. */
function generateStreamed(
  custom?: AssistantDeps["generate"],
): NonNullable<AssistantDeps["generateStream"]> {
  if (!custom) return generateStream;
  return async (config, req, onDelta) => {
    const r = await custom(config, req);
    onDelta(r.text);
    return r;
  };
}
