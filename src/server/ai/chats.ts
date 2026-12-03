import type { SupabaseClient } from "@supabase/supabase-js";
import { AI_ALLOWANCE, type PlanId } from "@/config/plans";
import { billingEnabled } from "@/server/payments/config";
import { localDate, monthRange, startOfLocalDay } from "@/domain/period";
import type { Visual } from "./visuals";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>;

export interface ChatSummary {
  id: string;
  title: string;
  pinned: boolean;
  updatedAt: string;
}
export interface StoredTurn {
  id?: number;
  feedback?: "up" | "down";
  role: "user" | "assistant";
  content: string;
  source?: "model" | "figures" | "general";
  visuals?: Visual[];
}

/** A chat's title from its first question: one line, trimmed to a sensible length. Pure, so it is tested. */
export function titleFrom(question: string): string {
  const t = question
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[?!.]+$/, "");
  if (!t) return "New chat";
  return t.length <= 52 ? t : `${t.slice(0, 50).trimEnd()}…`;
}

export type ChatGroup =
  "Pinned" | "Today" | "Yesterday" | "Previous 7 days" | "Earlier";
const ORDER: ChatGroup[] = [
  "Pinned",
  "Today",
  "Yesterday",
  "Previous 7 days",
  "Earlier",
];

/** Groups chats the way ChatGPT and Claude do: pinned first, then by how recently they were used. Pure. */
export function groupChats(
  chats: ChatSummary[],
  now: Date,
  timeZone: string,
): { group: ChatGroup; chats: ChatSummary[] }[] {
  const t = localDate(now, timeZone);
  const today = startOfLocalDay(t.year, t.month, t.day, timeZone).getTime();
  const buckets = new Map<ChatGroup, ChatSummary[]>();
  for (const c of [...chats].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )) {
    const at = new Date(c.updatedAt).getTime();
    const g: ChatGroup = c.pinned
      ? "Pinned"
      : at >= today
        ? "Today"
        : at >= today - 864e5
          ? "Yesterday"
          : at >= today - 7 * 864e5
            ? "Previous 7 days"
            : "Earlier";
    buckets.set(g, [...(buckets.get(g) ?? []), c]);
  }
  return ORDER.filter((g) => buckets.has(g)).map((g) => ({
    group: g,
    chats: buckets.get(g)!,
  }));
}

/** The start of the person's local day and month, which is what the allowances are counted from. Pure. */
export function periodStarts(
  now: Date,
  timeZone: string,
): { dayStart: Date; monthStart: Date } {
  const t = localDate(now, timeZone);
  return {
    dayStart: startOfLocalDay(t.year, t.month, t.day, timeZone),
    monthStart: monthRange(t.year, t.month, timeZone).from,
  };
}

export interface Quota {
  plan: PlanId;
  questionsPerDay: number;
  questionsToday: number;
  tokensPerMonth: number;
  tokensMonth: number;
  /** Set (true) only when paid plans are switched off (BILLING_ENABLED=false): the meter then offers no upgrade link. */
  billingOff?: true;
  /** The rolling window, once migration 19 is applied. Absent before, and the meter then counts the day. */
  window?: {
    per: number;
    hours: number;
    used: number;
    /** When the next message frees up (ISO), or null when nothing in the window is counted yet. */
    freesAt: string | null;
  };
}

/** What has been used today and this month. Null when the database has not been updated yet (then nothing is enforced). */
export async function loadQuota(
  db: Db,
  plan: PlanId,
  now: Date,
  timeZone: string,
): Promise<Quota | null> {
  const { dayStart, monthStart } = periodStarts(now, timeZone);
  const a = AI_ALLOWANCE[plan];
  const off = billingEnabled() ? {} : ({ billingOff: true } as const);
  const w = await db.rpc("ai_quota_window", {
    p_window_hours: a.windowHours,
    p_window_max: a.questionsPerWindow,
    p_day_start: dayStart.toISOString(),
    p_month_start: monthStart.toISOString(),
  });
  if (!w.error && w.data) {
    const r = w.data as {
      window_used: number;
      window_frees_at: string | null;
      questions_today: number;
      tokens_month: number;
    };
    return {
      plan,
      ...off,
      questionsPerDay: a.questionsPerDay,
      questionsToday: Number(r.questions_today),
      tokensPerMonth: a.tokensPerMonth,
      tokensMonth: Number(r.tokens_month),
      window: {
        per: a.questionsPerWindow,
        hours: a.windowHours,
        used: Number(r.window_used),
        freesAt: r.window_frees_at
          ? new Date(r.window_frees_at).toISOString()
          : null,
      },
    };
  }
  const { data, error } = await db.rpc("ai_quota", {
    p_day_start: dayStart.toISOString(),
    p_month_start: monthStart.toISOString(),
  });
  if (error || !data) return null;
  const r = data as { questions_today: number; tokens_month: number };
  return {
    plan,
    ...off,
    questionsPerDay: a.questionsPerDay,
    questionsToday: Number(r.questions_today),
    tokensPerMonth: a.tokensPerMonth,
    tokensMonth: Number(r.tokens_month),
  };
}

export async function listChats(db: Db): Promise<ChatSummary[]> {
  const { data, error } = await db
    .from("finn_conversations")
    .select("id,title,pinned,updated_at")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error || !data) return [];
  return (
    data as { id: string; title: string; pinned: boolean; updated_at: string }[]
  ).map((c) => ({
    id: c.id,
    title: c.title,
    pinned: c.pinned,
    updatedAt: c.updated_at,
  }));
}

export async function loadChat(
  db: Db,
  id: string,
): Promise<{ id: string; title: string; turns: StoredTurn[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data: convo } = await db
    .from("finn_conversations")
    .select("id,title")
    .eq("id", id)
    .maybeSingle();
  if (!convo) return null;
  const { data: msgs } = await db
    .from("finn_messages")
    .select("id,role,content,source,visuals,feedback")
    .eq("conversation_id", id)
    .order("id", { ascending: true })
    .limit(200);
  type Row = {
    id: number;
    role: "user" | "assistant";
    content: string;
    source: StoredTurn["source"] | null;
    visuals: Visual[] | null;
    feedback: "up" | "down" | null;
  };
  const turns: StoredTurn[] = ((msgs ?? []) as Row[]).map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      ...(m.source ? { source: m.source } : {}),
      ...(m.visuals?.length ? { visuals: m.visuals } : {}),
      ...(m.feedback ? { feedback: m.feedback } : {}),
  }));
  await markSavedCards(db, turns);
  return { id: convo.id as string, title: convo.title as string, turns };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A saved chat keeps the confirm cards as Finn drafted them. Cards whose entry was saved are marked with its id, so
 * reopening the chat shows "Saved" with Undo instead of a Confirm that would answer "already saved". Best effort.
 */
export async function markSavedCards(db: Db, turns: StoredTurn[]): Promise<void> {
  try {
    const keys = new Set<string>();
    for (const t of turns)
      for (const v of t.visuals ?? [])
        if (v.type === "action" && (v.action.kind === "add_transaction" || v.action.kind === "transfer")) {
          // A stored card is data, not trusted input: a key that is not a UUID never reaches the filter, and a savedId that
          // came with the stored copy is dropped (only the database's answer below may set it).
          delete v.action.savedId;
          if (UUID.test(v.action.clientKey)) keys.add(v.action.clientKey);
        }
    if (keys.size === 0) return;
    const ids = [...keys].slice(0, 60).flatMap((k) => [`finn:${k}`, `ui:${k}`]);
    const { data } = await db
      .from("transactions")
      .select("id,external_id")
      .in("external_id", ids);
    const saved = new Map<string, string>();
    for (const r of (data ?? []) as { id: string; external_id: string | null }[])
      if (r.external_id) saved.set(r.external_id.replace(/^(finn|ui):/, ""), r.id);
    for (const t of turns)
      for (const v of t.visuals ?? [])
        if (v.type === "action" && (v.action.kind === "add_transaction" || v.action.kind === "transfer")) {
          const id = saved.get(v.action.clientKey);
          if (id) v.action.savedId = id;
        }
  } catch {
    /* the cards then show Confirm, and a repeat is still caught as "already saved" */
  }
}

/** Saves one question and its answer, creating the chat if needed. Best effort: a failure never blocks the answer. */
export async function saveExchange(
  db: Db,
  args: {
    userId: string;
    spaceId: string;
    chatId: string | null;
    question: string;
    answer: StoredTurn;
  },
): Promise<{ chatId: string; answerId: number | null } | null> {
  try {
    let id = args.chatId;
    if (id) {
      const { data } = await db
        .from("finn_conversations")
        .select("id")
        .eq("id", id)
        .maybeSingle();
      if (!data) id = null;
    }
    if (!id) {
      const { data, error } = await db
        .from("finn_conversations")
        .insert({
          user_id: args.userId,
          space_id: args.spaceId,
          title: titleFrom(args.question),
        })
        .select("id")
        .single();
      if (error || !data) return null;
      id = data.id as string;
    }
    const rows = [
      {
        conversation_id: id,
        user_id: args.userId,
        role: "user",
        content: args.question.slice(0, 8000),
      },
      {
        conversation_id: id,
        user_id: args.userId,
        role: "assistant",
        content: args.answer.content.slice(0, 8000),
        source: args.answer.source ?? null,
        visuals: args.answer.visuals?.length ? args.answer.visuals : null,
      },
    ];
    const { data: saved, error } = await db
      .from("finn_messages")
      .insert(rows)
      .select("id,role");
    if (error) return null;
    const answerId =
      ((saved ?? []) as { id: number; role: string }[]).find(
        (r) => r.role === "assistant",
      )?.id ?? null;
    await db
      .from("finn_conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", id);
    return { chatId: id, answerId };
  } catch {
    return null;
  }
}
