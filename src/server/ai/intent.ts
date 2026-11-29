import { looksLikeAction } from "./finn-actions";
import { isReadOnlyPrompt, numberWordsToDigits } from "./quick-log";

export type Period = { kind: "relative"; offset: number } | { kind: "calendar"; month: number; year?: number } | { kind: "dates"; from: string; through: string };
export type ScheduleChange = { name: string; delayDays: number | null };

export type FinnIntent =
  | { kind: "get_spending"; period: Period; categories: string[]; breakdown: boolean; account?: string; compare?: Period }
  | { kind: "get_balances" }
  | { kind: "get_transactions" }
  | { kind: "get_upcoming"; kinds: ("bill" | "subscription" | "income")[]; days: number }
  | { kind: "get_budgets" }
  | { kind: "simulate_cash_flow"; days: number; spendingChange: number; scheduleChanges?: ScheduleChange[] }
  | { kind: "clarify"; message: string }
  | { kind: "draft_transaction" }
  | { kind: "answer"; allowDraftFollowUp: boolean };

const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const monthPattern = months.join("|");
const periodPattern = `this month|last month|is mahine|iss mahine|pichh?le mahine|(?:${monthPattern})(?: \\d{4})?`;

function readPeriod(text: string): Period {
  if (/^(?:last|pichh?le)\b/i.test(text)) return { kind: "relative", offset: -1 };
  const [name, year] = text.toLowerCase().split(" ");
  const month = months.indexOf(name) + 1;
  if (!month) return { kind: "relative", offset: 0 };
  return { kind: "calendar", month, ...(year ? { year: Number(year) } : {}) };
}

function spendingIntent(text: string): Extract<FinnIntent, { kind: "get_spending" }> | null {
  const dated = /^(?:how much did i spend|show (?:me )?my spending)(?: on ([\p{L}\p{N} &-]{1,60}?))? from (\d{4}-\d{2}-\d{2}) (?:to|through) (\d{4}-\d{2}-\d{2})(?: (?:using|from account) ([\p{L}\p{N} .&'’-]{1,80}))?[?!.]*$/iu.exec(text);
  if (dated) return { kind: "get_spending", period: { kind: "dates", from: dated[2], through: dated[3] }, categories: dated[1] ? dated[1].split(/\s+and\s+|\s*&\s*/i) : [], breakdown: false, account: dated[4] };
  const comparison = new RegExp(`^compare (?:my )?spending(?: on ([\\p{L}\\p{N} &-]{1,60}?))? (?:in )?(${periodPattern}) (?:with|to|against|vs\\.?) (${periodPattern})(?: (?:using|from account) ([\\p{L}\\p{N} .&'’-]{1,80}))?[?!.]*$`, "iu").exec(text);
  if (comparison) return { kind: "get_spending", period: readPeriod(comparison[2]), compare: readPeriod(comparison[3]), categories: comparison[1] ? comparison[1].split(/\s+and\s+|\s*&\s*/i) : [], breakdown: false, account: comparison[4] };
  const english = new RegExp(`^(?:how much did i spend|what was my spending|where did my money go)(?: on ([\\p{L}\\p{N} &-]{1,60}?))? (?:in )?(${periodPattern})(?: by category)?[?!.]*$`, "iu").exec(text);
  if (english) return {
    kind: "get_spending", period: readPeriod(english[2]),
    categories: english[1] ? english[1].split(/\s+and\s+|\s*&\s*/i) : [],
    breakdown: /by category|where did/i.test(text),
  };
  const hinglish = new RegExp(`^(${periodPattern})(?: mein)? (?:maine )?(?:(.{1,60}?) (?:pe|par) )?(?:total )?kitna kharch(?:a| kiya)?(?: hua)?[?!.]*(?: ([\\p{L}\\p{N} &-]{1,60}) ka (?:alag )?breakdown do[.!]?(?: sirf recorded transactions use karo, kuch add mat karna[.!]?)?)?$`, "iu").exec(text);
  return hinglish ? {
    kind: "get_spending", period: readPeriod(hinglish[1]),
    categories: (hinglish[2] ?? hinglish[3])?.split(/\s+aur\s+|\s*&\s*/i) ?? [], breakdown: Boolean(hinglish[3]),
  } : null;
}

function scheduleChanges(text: string): ScheduleChange[] | null {
  const clauses = text.split(/\s*(?:,\s*(?:and |aur )?|\s+(?:and|aur)\s+)\s*/i)
    .filter((clause) => !/^(?:keep .+ on schedule|.+ stays on schedule|.+ time pe dena hai)$/i.test(clause));
  if (!clauses.length || clauses.length > 5) return null;
  const changes = clauses.map((clause): ScheduleChange | null => {
    const delayed = /^(.+?) (?:is |arrives? |comes? )?(\d{1,2}) (?:days?|din) (?:late|later)(?: ho (?:ja(?:ye|aye)|gaya))?$/i.exec(clause);
    const moved = /^(?:i )?(?:delay|move|push back) (.+?) (?:by )?(\d{1,2}) days?$/i.exec(clause);
    const omitted = /^(?:i )?(?:skip|omit|exclude) (.+?)$/i.exec(clause) ??
      /^(.+?) (?:does(?:n't| not) (?:arrive|come|happen)|nahi aa(?:ya|yi|ye|yega|yegi))$/i.exec(clause);
    const match = delayed ?? moved ?? omitted;
    const name = match?.[1].replace(/^(?:the|my|next) /i, "").replace(/\s+bhi$/i, "").trim();
    const delayDays = delayed || moved ? Number(match?.[2]) : null;
    if (!name || !/^[\p{L}\p{N} .&'’()-]{1,80}$/u.test(name) || (delayDays !== null && (delayDays < 1 || delayDays > 90))) return null;
    return { name, delayDays };
  });
  return changes.every((change) => change !== null) ? changes : null;
}

type Simulation = Extract<FinnIntent, { kind: "simulate_cash_flow" }>;

function scheduleIntent(text: string, previous?: Simulation): FinnIntent | null {
  const initial = /^(?:what if|suppose|agar|maan lo) (.+)$/i.exec(text);
  const followUp = previous && /^(?:and|aur) (.+)$/i.exec(text);
  const raw = (initial ?? followUp)?.[1];
  if (!raw) return null;
  const scenario = raw.replace(/[?!.]+$/, "")
    .replace(/,?\s*(?:then )?(?:when (?:do i run out of cash|will i run out of cash)|kis din balance negative hoga)$/i, "")
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)(?= (?:days?|din)\b)/gi, numberWordsToDigits);
  const horizon = /(?:,?\s+)(?:for (?:the next )?|agle )(\d{1,2}) (?:days?|din)(?: ke liye)?$/i.exec(scenario);
  const clauses = horizon ? scenario.slice(0, horizon.index) : scenario;
  const changes = scheduleChanges(clauses);
  if (!changes) return null;
  const days = horizon ? Number(horizon[1]) : followUp ? previous!.days : 30;
  if (days < 1 || days > 90) return { kind: "clarify", message: "Choose a projection between 1 and 90 days." };
  const combined = new Map((followUp ? previous!.scheduleChanges ?? [] : []).map((change) => [change.name.toLowerCase(), change]));
  for (const change of changes) combined.set(change.name.toLowerCase(), change);
  return { kind: "simulate_cash_flow", days, spendingChange: followUp ? previous!.spendingChange : 0, scheduleChanges: [...combined.values()] };
}

export function resolveFinnIntent(question: string, history: { role: string; content: string }[] = []): FinnIntent {
  const text = question.trim().replace(/\s+/g, " ");
  if (/^(?:show|list|display)(?: me)?(?: my)? (?:recent |latest |last )?(?:transactions|entries|purchases)[?!.]*$/i.test(text)) return { kind: "get_transactions" };
  const spending = spendingIntent(text);
  if (spending) return spending;
  const followUp = new RegExp(`^(?:and|aur) (?:for )?(${periodPattern})(?: ka| mein)?[?!.]*$`, "i").exec(text);
  if (followUp) {
    const previous = history.filter(({ role }) => role === "user").at(-1);
    const prior = previous && spendingIntent(previous.content.trim());
    if (prior) return { ...prior, period: readPeriod(followUp[1]), compare: undefined };
  }
  const upcoming = /^(?:show (?:me )?(?:my )?upcoming|what (?:are my upcoming|do i have coming up for)) (bills|subscriptions|income|payments)(?: (?:in|over) the next (\d{1,2}) days)?[?!.]*$/i.exec(text);
  if (upcoming) {
    const days = Number(upcoming[2] ?? 30);
    if (days < 1 || days > 90) return { kind: "clarify", message: "Choose a window between 1 and 90 days." };
    const kind = upcoming[1].toLowerCase();
    return { kind: "get_upcoming", days, kinds: kind === "payments" ? ["bill", "subscription"] : [kind === "income" ? "income" : kind === "bills" ? "bill" : "subscription"] };
  }
  if (/^(?:show (?:me )?my budgets|how are my budgets doing|mere budgets dikhao)[?!.]*$/i.test(text)) return { kind: "get_budgets" };
  if (/^(?:show (?:me )?my (?:current )?(?:account )?balances|what (?:are my (?:current )?account balances|is my (?:total|current) balance)|mere accounts? (?:ka|ke) balances? (?:dikhao?|batao?)|mera (?:current |total )?balance kitna hai)[?!.]*$/i.test(text)) return { kind: "get_balances" };

  const projection = /^(?:(?:what if i|suppose i) (cut|increase|reduce) (?:my )?(?:daily|everyday) spending by (\d+(?:\.\d+)?)\s*% for (?:the next )?(\d{1,2}) days|(?:if i|agar main) (?:daily spending|roz ka kharcha) (\d+(?:\.\d+)?)\s*% (kam|zyada) (?:karun|karu) (?:for )?(\d{1,2}) (?:din|days))[?!.]*$/i.exec(text);
  if (projection) {
    const days = Number(projection[3] ?? projection[6]);
    const percent = Number(projection[2] ?? projection[4]);
    if (days >= 1 && days <= 90 && percent <= 100) return {
      kind: "simulate_cash_flow", days,
      spendingChange: /^(?:increase|zyada)$/i.test(projection[1] ?? projection[5]) ? percent : -percent,
    };
  }
  let previous: Simulation | undefined;
  if (/^(?:and|aur) /i.test(text)) {
    for (const turn of history.filter(({ role }) => role === "user")) {
      const parsed = scheduleIntent(turn.content.trim().replace(/\s+/g, " "), previous) ?? resolveFinnIntent(turn.content);
      previous = parsed.kind === "simulate_cash_flow" ? parsed : undefined;
    }
  }
  const schedule = scheduleIntent(text, previous);
  if (schedule) return schedule;
  if (previous && /^(?:and|aur) /i.test(text)) return { kind: "answer", allowDraftFollowUp: false };
  if (looksLikeAction(text)) return { kind: "draft_transaction" };
  return { kind: "answer", allowDraftFollowUp: !followUp && !isReadOnlyPrompt(text) && !/[?]\s*$/.test(text) };
}
