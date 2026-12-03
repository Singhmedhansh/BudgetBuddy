import { randomUUID } from "node:crypto";
import { toDecimalString } from "@/domain/money";
import { localDate } from "@/domain/period";
import type { requireSpace } from "@/server/context";
import { listAccounts, listBudgets, listCategories } from "@/server/queries";
import { destructiveNotice } from "./guard";
import { isReadOnlyPrompt, parseQuickLog, readDate } from "./quick-log";
import type { FinnAction, Visual } from "./visuals";

type Ctx = Awaited<ReturnType<typeof requireSpace>>;

const SUFFIX: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  l: 1e5,
  lac: 1e5,
  lakh: 1e5,
  lakhs: 1e5,
  m: 1e6,
  million: 1e6,
  cr: 1e7,
  crore: 1e7,
};

/** The first amount in a sentence ("450", "1.5k", "2 lakh"), or null. Used only to read what the person asks to record. */
export function actionAmount(text: string): number | null {
  for (const m of text.matchAll(
    /(\d[\d,]*(?:\.\d+)?)\s*(thousand|lakhs?|lac|crore|million|cr|k|l|m)?(?![a-z0-9])/gi,
  )) {
    const v =
      Number(m[1].replace(/,/g, "")) *
      (m[2] ? (SUFFIX[m[2].toLowerCase()] ?? 1) : 1);
    if (Number.isFinite(v) && v > 0 && v <= 1e9)
      return Math.round(v * 100) / 100;
  }
  return null;
}

/** Words that point at a category name when the name itself is not in the sentence. */
const HINTS: [RegExp, RegExp][] = [
  [
    /grocer|vegetable|fruit|supermarket|kirana|milk|blinkit|zepto|instamart|bigbasket|dmart|jiomart|ration|sabzi|sabji|subzi|dudh|doodh|fal\b|सब्जी|दूध|राशन/,
    /grocer|food/,
  ],
  [
    /lunch|dinner|breakfast|restaurant|cafe|coffee|chai|tea|swiggy|zomato|eat|snack|meal|biryani|pizza|domino|mcdonald|kfc|starbucks|burger|juice|canteen|mess|khana|khane|khaana|nashta|naashta|bhojan|samosa|paratha|thali|lassi|खाना|नाश्ता|चाय/,
    /food|dining|restaurant|eating/,
  ],
  [
    /uber|ola|rapido|cab|taxi|petrol|diesel|fuel|metro|bus|auto|rickshaw|rikshaw|train|irctc|flight|indigo|parking|toll|fastag|\b(?:scooty|scooter|bike|motorcycle|activa)\b|ऑटो|पेट्रोल/,
    /transport|travel|fuel|commute/,
  ],
  [
    /movie|netflix|prime video|hotstar|spotify|youtube premium|game|concert|pvr|inox|bookmyshow/,
    /entertain|fun|leisure|subscri/,
  ],
  [
    /electric|water bill|gas|internet|wifi|broadband|phone|recharge|jio|airtel|\bvi\b|dth|bill|bijli|बिजली/,
    /bill|utilit/,
  ],
  [/rent|landlord|pg\b|hostel|kiraya|किराया/, /rent|housing/],
  [
    /doctor|medicine|pharmacy|chemist|hospital|clinic|apollo|1mg|pharmeasy|netmeds|gym|dawai|dawa\b|dawaai|दवा|दवाई/,
    /health|medic|fitness/,
  ],
  [
    /fees|tuition|course|udemy|book|stationery|college|school/,
    /educat|study|school/,
  ],
  [/salary|paycheck|payday|stipend|tankhwah|tankha|vetan|pagar|तनख्वाह|वेतन/, /salary|income|pay/],
  [/allowance|pocket money/, /allowance|pocket|income/],
  [/freelance|client/, /freelance|income/],
  [/refund|cashback/, /refund|cashback|income/],
  [
    /shirt|shoes|amazon|flipkart|myntra|ajio|meesho|nykaa|clothes|shopping/,
    /shop|cloth/,
  ],
];

export function pickCategory<T extends { id: string; name: string }>(
  q: string,
  cats: T[],
): T | null {
  const lower = q.toLowerCase();
  const byName = cats
    .filter((c) => lower.includes(c.name.toLowerCase()))
    .sort((a, b) => b.name.length - a.name.length)[0];
  if (byName) return byName;
  const words = new Set(lower.split(/[^a-z0-9]+/).filter(Boolean));
  const byWord = cats.find((c) =>
    c.name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .some((w) => w.length >= 4 && (words.has(w) || words.has(`${w}s`))),
  );
  if (byWord) return byWord;
  for (const [word, nameHint] of HINTS)
    if (word.test(lower)) {
      for (const part of nameHint.source.split("|")) {
        const one = new RegExp(part);
        const hit = cats.find((c) => one.test(c.name.toLowerCase()));
        if (hit) return hit;
      }
    }
  return null;
}

/** True when a message reads as a request to change something (so it is handled as a proposal, not sent to the model). */
export function looksLikeAction(question: string, now = new Date()): boolean {
  const q = question.trim();
  if (isReadOnlyPrompt(q) || isQuestionOrPlan(q)) return false;
  if (isTransferRequest(q)) return true;
  if (q.endsWith("?")) return false;
  const d = {
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
    day: now.getUTCDate(),
  };
  return (
    (SET_LIMIT.test(q) && /\b(budget|limit)\b/i.test(q)) ||
    parseQuickLog(q, d) !== null
  );
}

export interface Proposal {
  text: string;
  visuals: Visual[];
  /** True when every card is a transaction read from a quick record, so it may be saved at once if the person opted in. */
  quick?: boolean;
}

const SET_LIMIT =
  /\b(set|change|make|update|raise|lower|increase|reduce)\b[^?]*\b(budget|limit)\b/i;

const isQuestionOrPlan = (q: string) =>
  /^\s*(?:how|what|why|when|where|which|who|show|tell|explain|should|is it|do i|did i)\b/i.test(q) ||
  /\b(?:i want to|i plan to|i am planning to|i'm planning to|i intend to|what if|suppose|if i)\b/i.test(q);

/**
 * Paying a credit card's bill moves money between the person's own accounts; paying WITH a card is spending. Only
 * wording that names the card as what is being paid counts ("card bill", "to my card").
 */
const isCardRepayment = (q: string) =>
  /\b(?:pay|paid|repay|repaid|payment|bhara|bhar diya)\b/i.test(q) &&
  !/\b(?:need to|have to|going to|want to|will)\b/i.test(q) &&
  !/\b(?:with|using|via|by|on|through)\s+(?:(?:my|the|a)\s+)?(?:[a-z]+\s+){0,2}card\b/i.test(q) &&
  !/\b(?:gift|sim|debit|id|metro|greeting|memory)\s+card\b/i.test(q) &&
  (/\bcard(?:\s+ka)?\s+(?:bill|dues?|payment|outstanding)\b/i.test(q) ||
    /\b(?:to|towards)\s+(?:(?:my|the)\s+)?(?:[a-z]+\s+){0,2}card\b(?!\s+(?:fee|charges?|shop|store))/i.test(q));

const isTransferRequest = (q: string) =>
  !isQuestionOrPlan(q) && (/\b(?:transfer(?:red)?|move(?:d)?|send|sent|bhej(?:o|a|na)?)\b/i.test(q) || isCardRepayment(q));

/** The one account a few words point to: by its full name, or by a word of the name that only it has. */
function ownAccount(part: string, accounts: AccountRow[]): AccountRow | null {
  const lower = part.toLowerCase();
  const exact = accounts.filter((a) => lower.includes(a.name.toLowerCase()));
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const hits = accounts.filter((a) => a.name.toLowerCase().split(/\s+/).some((word) => word.length >= 3 && new RegExp(`\\b${literal(word)}\\b`, "i").test(lower)));
  return hits.length === 1 ? hits[0] : null;
}

function transferParts(q: string): { from: string; to: string } {
  const english = /\bfrom\s+(.+?)\s+to\s+(.+)/i.exec(q);
  if (english) return { from: english[1], to: english[2] };
  const reverse = /\bto\s+(.+?)\s+from\s+(.+)/i.exec(q);
  if (reverse) return { from: reverse[2], to: reverse[1] };
  const hinglish = /(.+?)\s+se\s+(.+?)\s+(?:mein|me|ko)\b/i.exec(q);
  if (hinglish) return { from: hinglish[1], to: hinglish[2] };
  return { from: "", to: /\bto\s+(.+)/i.exec(q)?.[1] ?? "" };
}

type Pair = { from: AccountRow; to: AccountRow };

function transferAccounts(q: string, accounts: AccountRow[]): Pair | null {
  const parts = transferParts(q);
  const from = ownAccount(parts.from, accounts), to = ownAccount(parts.to, accounts);
  return from && to && from.id !== to.id ? { from, to } : null;
}

/** Words before "card" that do not say which card. */
const NOT_A_CARD_NAME = new Set(["my", "the", "a", "to", "towards", "credit", "paid", "pay", "repaid", "repay", "of", "ka", "se", "for"]);

/** Both ends of a card repayment, or the question to ask. The card and the paying account are never guessed. */
function repaymentAccounts(q: string, accounts: AccountRow[]): Pair | { ask: string } {
  const cards = accounts.filter((a) => a.type === "credit_card");
  const others = accounts.filter((a) => a.type !== "credit_card");
  if (!cards.length) return { ask: "I can't find a credit card account. Add the card under Accounts first, then tell me again. Nothing was saved." };
  const word = /\b([a-z]+)\s+(?:credit\s+)?card\b/i.exec(q)?.[1]?.toLowerCase();
  const named = word && !NOT_A_CARD_NAME.has(word) ? cards.filter((c) => c.name.toLowerCase().includes(word)) : cards;
  if (named.length !== 1) return { ask: `Which card did you pay? You have: ${cards.map((c) => c.name).join(", ")}. Say, for example: paid 5000 to ${cards[0].name} from ${others[0]?.name ?? "your bank account"}.` };
  const source = /\bfrom\s+(.+)/i.exec(q)?.[1] ?? /^(.+?)\s+se\b/i.exec(q)?.[1] ?? "";
  const from = ownAccount(source, others);
  if (!from) return { ask: `Which account did you pay from? Say, for example: paid 5000 to ${named[0].name} from ${others[0]?.name ?? "your bank account"}.` };
  return { from, to: named[0] };
}

/**
 * Turns a plain request ("add a 450 grocery expense", "set my Food budget to 6000") into a proposal for the person to
 * confirm, using their own accounts, categories and budgets. No model is involved, so nothing can be made up: if a
 * detail is unclear Finn says what it needs. Returns null when the message is not a request to change something.
 */
export async function proposeAction(
  question: string,
  ctx: Ctx,
  now = new Date(),
): Promise<Proposal | null> {
  const q = question.trim();
  if (isReadOnlyPrompt(q) || isQuestionOrPlan(q) || (q.endsWith("?") && !isTransferRequest(q))) return null;
  // "delete the 120 chai" or "remove everything" is never a request to ADD an entry, here or on WhatsApp.
  if (destructiveNotice(q)) return null;
  if (/\b(?:lent|loaned|udhaar|udhar)\b/i.test(q) && /\b(?:lent|loaned|gave|diya|diye|to)\b/i.test(q) && actionAmount(q)) {
    return {
      text: "That sounds like a loan someone owes you. I haven't recorded it. Tracking money owed back needs a separate loan record so it stays out of your spending totals.",
      visuals: [],
    };
  }
  const cur = ctx.space.currency;
  const fmt = new Intl.NumberFormat(cur === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: cur,
    maximumFractionDigits: 2,
  });

  if (isTransferRequest(q)) {
    const accounts = await listAccounts(ctx);
    const repayment = isCardRepayment(q);
    // "Sent 500 to mom" is money paid to someone, not a transfer: sending counts only towards an account of their own.
    const paidSomeone = !repayment && !/\b(?:transfer(?:red)?|move(?:d)?)\b/i.test(q) && !ownAccount(transferParts(q).to, accounts);
    if (!paidSomeone) {
      const amount = actionAmount(q);
      const found = repayment ? repaymentAccounts(q, accounts) : transferAccounts(q, accounts);
      if (found && "ask" in found) return { text: found.ask, visuals: [] };
      if (!amount || !found) return { text: "Tell me the amount and two different accounts, for example: transfer 100 from Everyday Checking to Emergency Savings.", visuals: [] };
      const date = localDate(now, ctx.profile.timezone);
      const action: FinnAction = { kind: "transfer", amount, amountDisplay: fmt.format(amount), fromAccountId: found.from.id, fromAccountName: found.from.name, toAccountId: found.to.id, toAccountName: found.to.name, date: readDate(q, date).date, clientKey: randomUUID() };
      return { text: "Here is the transfer to record. Nothing is saved until you confirm.", visuals: [{ type: "action", action }] };
    }
  }

  if (SET_LIMIT.test(q) && /\b(budget|limit)\b/i.test(q)) {
    const amount = actionAmount(q);
    const [budgets, cats] = await Promise.all([
      listBudgets(ctx),
      listCategories(ctx, "expense"),
    ]);
    const cat = pickCategory(q, cats);
    if (!amount || !cat)
      return {
        text: "Tell me the category and the amount, for example: set my Food budget to 6,000.",
        visuals: [],
      };
    const budget =
      budgets.find((b) => b.lines.some((l) => l.categoryId === cat.id)) ??
      budgets[0];
    if (!budget)
      return {
        text: "You do not have a budget yet. Create one in Budgets first, then I can change its limits for you.",
        visuals: [],
      };
    const prev = budget.lines.find((l) => l.categoryId === cat.id);
    const action: FinnAction = {
      kind: "set_budget_limit",
      budgetId: budget.id,
      budgetName: budget.name,
      categoryId: cat.id,
      categoryName: cat.name,
      amount,
      amountDisplay: fmt.format(amount),
      previousDisplay: prev
        ? fmt.format(
            Number(toDecimalString(prev.status.allocated - prev.carried, cur)),
          )
        : null,
    };
    return {
      text: `Here is the change I will make to your budget. Confirm and it is saved.`,
      visuals: [{ type: "action", action }],
    };
  }

  const t = localDate(now, ctx.profile.timezone);
  const log = parseQuickLog(q, t);
  if (!log) return null;
  const [accounts, expenseCats, incomeCats] = await Promise.all([
    listAccounts(ctx),
    listCategories(ctx, "expense"),
    listCategories(ctx, "income"),
  ]);
  const resolved = log.items.map((item) => ({
    item,
    cat: pickCategory(
      item.text,
      item.type === "income" ? incomeCats : expenseCats,
    ),
  }));
  // "food 400" with no category we can match is not clearly a record: let Finn answer it instead.
  if (!log.explicit && resolved.some((r) => !r.cat)) return null;
  if (!accounts.length)
    return {
      text: "You need an account before I can record this. Add one in Accounts.",
      visuals: [],
    };
  const missing = resolved.filter((r) => !r.cat);
  if (missing.length) {
    const r = missing[0];
    const cats = r.item.type === "income" ? incomeCats : expenseCats;
    const names = cats
      .slice(0, 8)
      .map((c) => c.name)
      .join(", ");
    return {
      text: `Which category is ${fmt.format(r.item.amount)} for? You have: ${names || "no categories yet"}. For example: ${fmt.format(r.item.amount)} on ${cats[0]?.name ?? "Food"}.`,
      visuals: [],
    };
  }
  const cardAccounts = accounts.filter((account) => account.type === "credit_card");
  const ambiguousCard = resolved.some(({ item }) => /\b(?:on|with|using|via|by)\s+(?:my\s+)?(?:credit\s+)?card\b/i.test(item.text)
    && !ownAccount(item.text, cardAccounts) && cardAccounts.length !== 1);
  if (ambiguousCard) return {
    text: cardAccounts.length
      ? `Which card did you use? Say the card name, for example: spent 450 on petrol using ${cardAccounts[0].name}. Nothing was recorded.`
      : "Add the card under Accounts, or tell me which bank account paid. Nothing was recorded.",
    visuals: [],
  };
  const visuals: Visual[] = resolved.map(({ item, cat }) => {
    const source = /\b(?:from|using|with|via)\s+(?:my\s+)?(.+)$/i.exec(item.text);
    const fundingAccount = source && ownAccount(source[1], accounts);
    const account = fundingAccount || accountFor(`${item.text} ${q}`, accounts);
    const detail = source && fundingAccount ? item.text.slice(0, source.index).trimEnd() : item.text;
    const merchant =
      /\b(?:at|from|to)\s+([A-Z][\w&'.-]*(?:\s+[A-Z][\w&'.-]*){0,2})/.exec(
        detail,
      )?.[1] ?? knownMerchant(detail);
    const action: FinnAction = {
      kind: "add_transaction",
      type: item.type,
      amount: item.amount,
      amountDisplay: fmt.format(item.amount),
      accountId: account.id,
      accountName: account.name,
      categoryId: cat!.id,
      categoryName: cat!.name,
      date: log.date,
      merchant,
      note: noteFrom(detail, merchant),
      clientKey: randomUUID(),
    };
    return { type: "action", action };
  });
  return {
    text:
      visuals.length > 1
        ? `Here are the ${visuals.length} entries I will record. Confirm each one and it is saved.`
        : "Here is what I will record. Confirm and it is saved.",
    visuals,
    quick: true,
  };
}

/**
 * The sentence above quick-record cards. With "save quick records at once" on, the entries are already being saved when the
 * person reads it, so it must say so (and where Undo is) instead of asking them to confirm. Off: the confirm wording stands.
 */
export function quickRecordText(confirmText: string, entries: number, autoSaved: boolean): string {
  if (!autoSaved) return confirmText;
  return entries > 1 ? `Recorded ${entries} entries. Undo any of them below if it is wrong.` : "Recorded. Undo it below if it is wrong.";
}

/** A reply that asks for something to be put somewhere ("add it under Transport"), and one that does not. */
const FOLLOW_UP_INTENT = /\b(add|log|record|put|file|save|use|under|categor\w*|move)\b/i;
const FOLLOW_UP_NOT =
  /^(how|what|why|when|where|which|who|show|tell|is|are|do|does|did|can i|should)\b|\b(no|not|don't|dont|never|nahi|cancel)\b/i;
/** The sentences proposeAction answers with when it has drafted a card. */
const CARD_OFFERED = /^Here (?:is what I will record|are the \d+ entries)/;
const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * "Transport", or "sure, add it under Transport", after an amount that could not be given a category. The amount, date and
 * words come from the person's own earlier message and the category from their reply; the result is always a card to
 * confirm, never an automatic save. Without this the reply went to the model, which has no way to record anything.
 */
export async function proposeFollowUp(
  question: string,
  past: { role: "user" | "assistant"; content: string }[],
  ctx: Ctx,
  now = new Date(),
): Promise<Proposal | null> {
  const q = question.trim();
  if (!q || q.length > 80 || q.endsWith("?") || actionAmount(q) !== null) return null;
  if (FOLLOW_UP_NOT.test(q) || destructiveNotice(q) || isReadOnlyPrompt(q)) return null;
  let at = -1;
  for (let i = past.length - 1; i >= 0 && i >= past.length - 6; i--)
    if (past[i].role === "user" && actionAmount(past[i].content) !== null) {
      at = i;
      break;
    }
  if (at < 0) return null;
  if (past.slice(at + 1).some((t) => t.role === "assistant" && CARD_OFFERED.test(t.content))) return null;
  const log = parseQuickLog(past[at].content, localDate(now, ctx.profile.timezone));
  if (!log || log.items.length !== 1) return null;
  const item = log.items[0];

  const cats = await listCategories(ctx, item.type);
  const named = cats.filter((c) =>
    new RegExp(`(?<![\\p{L}\\p{N}])${literal(c.name)}(?![\\p{L}\\p{N}])`, "iu").test(q),
  );
  if (named.length !== 1) return null;
  // Either the reply is just the category, or it asks for it to be used. "My Transport budget feels high" is neither.
  const rest = q
    .replace(new RegExp(literal(named[0].name), "i"), " ")
    .replace(/\b(under|in|it'?s|its|for|the|category|please)\b/gi, " ")
    .replace(/[^\p{L}\p{N}]/gu, "");
  if (rest && !FOLLOW_UP_INTENT.test(q)) return null;

  const drafted = await proposeAction(`add ${item.text} ${named[0].name}`, ctx, now);
  const card = drafted?.visuals[0];
  if (!drafted || card?.type !== "action" || card.action.kind !== "add_transaction") return null;
  const action: FinnAction = {
    ...card.action,
    date: log.date,
    note: noteFrom(item.text, card.action.merchant),
  };
  return { text: drafted.text, visuals: [{ type: "action", action }] };
}

/** Words that are the instruction or the grammar of a record, not what was bought. */
const NOTE_FILLER = new Set(
  (
    "add log record note enter spent spend spending paid pay bought buy gave received got earned credited debited " +
    "transferred sent for on at in to from of the a an my i me and with via by as expense expenses income transaction " +
    "entry rs inr rupee rupees rupaye bucks today yesterday " +
    "pe par ka ki ke ko se mein me ne hai tha kharch kharcha kharche kiye kiya diye diya liya liye bhara bhare mila mile mili " +
    "aaya aayi aaye kamaya kamaye jama aaj kal parso aur"
  ).split(" "),
);

/**
 * What the person called it: their message with the amount, the date and the words of the instruction taken out.
 * "Add 120 for chai" gives "Chai"; "spent 250 on groceries at DMart" gives "Groceries" (DMart is the payee). Null when
 * nothing descriptive is left, in which case the Transactions page shows the category.
 */
export function noteFrom(text: string, merchant: string | null = null): string | null {
  const merchantWords = new Set((merchant ?? "").toLowerCase().split(/\s+/).filter(Boolean));
  const kept = text
    .replace(/[₹$]/g, " ")
    .replace(/\d[\d,]*(?:\.\d+)?\s*(?:thousand|lakhs?|lac|crore|million|cr|k|l|m)?(?![a-z0-9])/gi, " ")
    .split(/[^\p{L}\p{N}'&.-]+/u)
    .map((w) => w.replace(/^[.'-]+|[.'-]+$/g, ""))
    .filter((w) => w && !NOTE_FILLER.has(w.toLowerCase()) && !merchantWords.has(w.toLowerCase()));
  if (kept.length === 0 || kept.length > 6) return null;
  const note = kept.join(" ");
  return note.charAt(0).toUpperCase() + note.slice(1);
}

type AccountRow = Awaited<ReturnType<typeof listAccounts>>[number];

/** The account a message points to: by its name, by how it was paid (cash, card, UPI), or the main everyday account. */
function accountFor(text: string, accounts: AccountRow[]): AccountRow {
  const lower = text.toLowerCase();
  const named = accounts.filter((a) => lower.includes(a.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0];
  if (named) return named;
  const byType = (types: string[]) =>
    accounts.find((a) => types.includes(a.type));
  if (/\bcash\b/.test(lower)) {
    const cash = byType(["cash"]);
    if (cash) return cash;
  }
  if (/\b(credit card|card)\b/.test(lower)) {
    const card = byType(["credit_card", "credit"]);
    if (card) return card;
  }
  if (/\b(paytm|wallet)\b/.test(lower)) {
    const wallet = byType(["wallet"]);
    if (wallet) return wallet;
  }
  return (
    byType(["current", "savings"]) ?? byType(["cash", "wallet"]) ?? accounts[0]
  );
}

const MERCHANTS = [
  "Swiggy",
  "Zomato",
  "Blinkit",
  "Zepto",
  "Instamart",
  "BigBasket",
  "DMart",
  "Uber",
  "Ola",
  "Rapido",
  "IRCTC",
  "Amazon",
  "Flipkart",
  "Myntra",
  "Ajio",
  "Meesho",
  "Nykaa",
  "Netflix",
  "Spotify",
  "Hotstar",
  "Jio",
  "Airtel",
  "Starbucks",
  "Dominos",
  "McDonald's",
  "KFC",
  "PVR",
  "BookMyShow",
  "Apollo",
  "PharmEasy",
];
function knownMerchant(text: string): string | null {
  const lower = text.toLowerCase().replace(/['’]/g, "");
  return (
    MERCHANTS.find((m) =>
      lower.includes(m.toLowerCase().replace(/['’]/g, "")),
    ) ?? null
  );
}
