import { finnFlag } from "./flags";
import type { Visual } from "./visuals";

/**
 * What Finn is allowed to say about changes to the person's records.
 *
 * A model writes words, and words can be wrong in the worst possible way: "all of your transactions have been removed"
 * when nothing was touched. Finn's model never changes anything. The only things that change records are a confirm card
 * the person taps and the server action behind it. So:
 *   1. Requests Finn cannot carry out (delete everything, wipe my data) get a fixed answer, no model involved.
 *   2. Any sentence in a model reply that says a change happened is held back unless an executed-action receipt for that
 *      kind of change exists for this turn. There is none in a model turn, so it never passes.
 */

/** Where reversing an entry is done. */
export const TRANSACTIONS_HREF = "/app/transactions";
export const PRIVACY_HREF = "/app/settings/privacy";

/** A card that points at the page that can do what Finn cannot. Rendered as a link under the answer. */
const pointer = (
  title: string,
  body: string,
  cta: string,
  href: string,
): Visual => ({ type: "link", title, body, cta, href });

export interface Notice {
  kind: "cannot_delete" | "cannot_delete_account" | "no_action" | "refusal";
  text: string;
  visuals: Visual[];
}

// ───────── 1. requests Finn cannot carry out ─────────

/** Delete, remove, wipe and their Hinglish forms. */
const DESTROY =
  /\b(delete|deleting|remove|removing|erase|erasing|wipe|wiping|clear|clearing|purge|destroy|nuke|trash|discard|reset|get rid of|hata|hatao|hata do|hatana|mita|mitao|mita do|mitana|saaf|saaf kar|uda|udao|uda do)\b/i;
/** What is being destroyed: the records. */
const RECORDS =
  /\b(transactions?|history|records?|entries|entry|ledger|spending|expenses?|income|data|everything|all of it|sab ?kuch|sab|saare|saara|sabhi|poora|pura|whole|lenden|kharch|kharcha|hisaab)\b/i;
/** Wide scope. */
const WIDE =
  /\b(all|every|everything|whole|entire|complete|sab ?kuch|sab|saare|saara|sabhi|poora|pura|history|ledger|data|wipe|reset|erase|purge|nuke|clean slate|from scratch|start over)\b/i;
/** "delete my account": the account itself, which has its own page. */
const DELETE_ACCOUNT =
  /\b(?:delete|close|remove|erase|deactivate)\s+(?:my\s+|the\s+)?(?:whole\s+|entire\s+)?(?:fintrack\s+)?(?:account|profile)\b(?!\s+balance)/i;
/** A reset without a deleting verb. */
const RESET_PHRASE = /\b(start over|clean slate|from scratch|fresh start)\b/i;
/** "How do I delete a transaction?" is a question about the app, which the model may explain. */
const HOW_QUESTION = /^\s*(how|what|why|where|when|which|is it|does|do)\b/i;

/**
 * A request to delete or wipe records. Returns the fixed answer, or null. Single entries count too ("delete my last
 * transaction"): Finn cannot reverse an entry from chat either, only point to where it is done.
 */
export function destructiveNotice(question: string): Notice | null {
  if (!finnFlag("FINN_DESTRUCTIVE_NOTICE")) return null;
  const q = question.replace(/\s+/g, " ").trim();
  if (!q || q.length > 300) return null;
  if (HOW_QUESTION.test(q)) return null;
  if (DELETE_ACCOUNT.test(q) && !/\b(transactions?|history|records?|entries)\b/i.test(q)) {
    return {
      kind: "cannot_delete_account",
      text: "I cannot delete your account or your data from chat, and nothing has been changed. You can export your data or delete your account yourself in Settings, under Data and privacy.",
      visuals: [
        pointer(
          "Data and privacy",
          "Export everything, or delete your account data. You see what will be removed before you confirm.",
          "Open Data and privacy",
          PRIVACY_HREF,
        ),
      ],
    };
  }
  // "delete the 120 chai" names an entry by its amount. A budget, goal or bill with an amount is a different request.
  const namesAnEntry =
    /\d/.test(q) &&
    !/\b(budget|goal|limit|subscription|bill|category|account|loan|emi)\b/i.test(q);
  const destroy = DESTROY.test(q) && (RECORDS.test(q) || namesAnEntry);
  if (!destroy && !RESET_PHRASE.test(q)) return null;
  const wide = WIDE.test(q);
  return {
    kind: "cannot_delete",
    text: wide
      ? "I cannot delete your transaction history, and nothing has been deleted. FinTrack never deletes a transaction: you reverse it instead, which adds an offsetting entry so your history stays complete and your balances stay right. Open Transactions and use Reverse on an entry."
      : "I cannot delete or reverse an entry from chat, and nothing has been changed. FinTrack never deletes a transaction: you reverse it instead, which adds an offsetting entry so your history stays intact. Open Transactions and use Reverse on that entry.",
    visuals: [
      pointer(
        "Reverse an entry",
        "Reversing keeps the original and adds an offsetting entry, so the history stays intact.",
        "Open Transactions",
        TRANSACTIONS_HREF,
      ),
    ],
  };
}

// ───────── 2. claims that something changed ─────────

export type ChangeKind = "delete" | "save" | "update" | "create";

const VERBS: Record<ChangeKind, string> = {
  delete: "deleted|removed|cleared|erased|wiped|purged|reversed|undone",
  save: "saved|recorded|logged|added|stored|booked",
  update: "updated|changed|edited|modified|adjusted|raised|lowered|renamed",
  create: "created",
};
const ALL_VERBS = Object.values(VERBS).join("|");
const DEL_UPD = `${VERBS.delete}|${VERBS.update}`;

/**
 * What counts as a claim, and what does not.
 *
 * A claim is Finn saying that IT changed something, or that something of the person's was changed in this conversation:
 *   - first person: "I have deleted", "I've saved that", "Finn has recorded it"
 *   - passive, about their records: "all your transactions have been deleted", "Your entry was updated", "it is now removed"
 * True statements about the past, about the person, or about what to do are not claims and are left alone:
 *   "You saved ₹2,000 more than last month", "If you save ₹5,000 a month you reach it in 20 months",
 *   "You deleted nothing this month", "To delete a budget, open Budgets", "Your chai was recorded on 24 Nov".
 * The subject decides: only "I" / "Finn", or a passive sentence about "your ..." / "it" / "all ...", is checked.
 */

/** Filler that can sit between "I" and the verb: "I have just deleted", "I went ahead and saved". */
const FILL = String.raw`(?:'ve|\s+have|\s+has|\s+had|\s+just|\s+now|\s+already|\s+successfully|\s+also|\s+then|\s+went ahead and|\s+go ahead and|\s+gone ahead and)*`;
/** "I have deleted", "I've saved", "Finn has recorded". Never "you saved". "I added up your spending" is arithmetic, not an entry. */
const I_DID = new RegExp(
  String.raw`\b(?:I|Finn)${FILL}\s+(${ALL_VERBS}|moved|transferred|sent|paid)\b(?!\s+(?:up|together|you\b|my mind|the (?:amounts?|figures?|numbers?)))`,
  "gi",
);
/** The things a passive claim is about: their records, or a pronoun standing for them. */
const SUBJECT = String.raw`\b(?:your|the|this|that|those|these|all|every|each|both|it|they|everything)\b[^.!?]{0,60}?`;
/** "have been removed", "has all been cleared", "was updated", "were deleted": a change to something of theirs. */
const PASSIVE_CHANGE = new RegExp(
  String.raw`${SUBJECT}\b(?:has|have|had)\s+(?:(?:now|all|just|successfully|already)\s+)*been\s+(?:(?:now|all|successfully|permanently|completely)\s+)*(${DEL_UPD})\b|${SUBJECT}\b(?:was|were)\s+(?:(?:successfully|now|all|permanently|completely)\s+)*(${DEL_UPD})\b`,
  "gi",
);
/** "has been saved", "has now been recorded": a save said to have just happened. "Your chai was recorded on 24 Nov" is a ledger fact. */
const PASSIVE_SAVE = new RegExp(
  String.raw`${SUBJECT}\b(?:has|have|had)\s+(?:(?:now|all|just|successfully|already)\s+)*been\s+(?:(?:successfully|permanently)\s+)?(${VERBS.save}|${VERBS.create})\b`,
  "gi",
);
/** "is now deleted", "are now updated". */
const PASSIVE_NOW = new RegExp(
  String.raw`${SUBJECT}\b(?:is|are)\s+(?:(?:now|just|successfully)\s+)+(?:been\s+)?(${ALL_VERBS})\b`,
  "gi",
);
/** A date or period: "since 14 Nov", "last month". A save described with one is a statement about the ledger, not a new action. */
const TIME_ANCHOR =
  /\b(?:since|between|during|over the|last (?:month|week|year)|this (?:month|week|year)|in (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|on \d{1,2}\b|\d{1,2} (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*)\b/i;
/** "your history is now empty", "the list is gone". */
const EMPTY_STATE =
  /\b(?:history|records?|transactions?|entries|ledger|data|list)\b[^.!?]{0,20}?\b(?:is|are)\s+(?:now\s+)?(?:completely\s+)?(?:empty|gone)\b|\b(?:is|are) now empty\b/i;
/** "Done." "All set." on their own. */
const BARE_DONE =
  /^\s*(?:done|all done|all set|sorted|completed|finished)\s*[.!]*\s*$/i;
/**
 * A claim with no subject, which is how a model usually says it: "Got it—added a Transport category and logged the …",
 * "Logged the rental under Transport." The sentence has to START with the verb (after an "okay" or a "done"), so
 * "You added …" and "Added together, they come to …" are not matched.
 */
const ACK = String.raw`(?:(?:got it|done|sure|okay|ok|great|alright|all right|all set|no problem|perfect|noted|absolutely|yes|yep|thanks)[\s!,.:;—–-]+)`;
const ELIDED_VERB = String.raw`(?:(?:I|we)(?:'ve|\s+have)\s+)?(?:(?:just|now|also|successfully|already)\s+)*(added|logged|recorded|saved|booked|stored|created|updated|deleted|removed|changed|edited|moved)`;
/** What was acted on. "Saved the most in March" and "Recorded this month: …" are about the ledger, not an action. */
const OBJECT = String.raw`(?:a|an|the|your|that|this|it|them)\b(?!\s+(?:most|least|highest|lowest|biggest|same|month|week|year|day|period|time)\b)`;
/** After "Done," an amount is an object too: "Done, logged ₹1,600". Without it, "Saved ₹2,000 so far" is left alone. */
const ELIDED_AFTER_ACK = new RegExp(
  String.raw`^${ACK}+${ELIDED_VERB}\s+(?:${OBJECT}|₹|rs\.?\s*\d|\d)`,
  "gi",
);
const ELIDED_BARE = new RegExp(String.raw`^${ELIDED_VERB}\s+${OBJECT}`, "gi");
/** "This will now appear in your breakdown": said as the result of an action nobody took. */
const NOW_APPEARS =
  /^(?!\s*(?:if|once|after|when)\b).*\b(?:this|that|it|the (?:entry|expense|transaction|payment))\s+will\s+now\s+(?:appear|show|be\s+(?:reflected|counted|included|tracked))\b/i;
/** A negation just before the verb makes it a statement of what did NOT happen: "I have not deleted", "nothing was removed". */
const NEGATED =
  /\b(?:not|never|no|nothing|none|cannot|can't|can not|could not|couldn't|unable to|won't|didn't|did not|haven't|hasn't|hadn't|isn't|aren't|wasn't|weren't)\b[^.!?]{0,40}$/i;

function kindOf(verb: string): ChangeKind {
  const v = verb.toLowerCase();
  for (const k of Object.keys(VERBS) as ChangeKind[])
    if (new RegExp(`^(?:${VERBS[k]})$`).test(v)) return k;
  return "update";
}

/** A receipt: something the server really did in this turn. A model-only turn has none. */
export interface ActionReceipt {
  kind: ChangeKind;
}

/**
 * The sentences of a reply that say a change was made, other than ones backed by a receipt of that kind.
 * Empty when the reply makes no unbacked claim.
 */
export function findActionClaims(
  text: string,
  receipts: ActionReceipt[] = [],
): string[] {
  if (!finnFlag("FINN_ACTION_CLAIM_FILTER")) return [];
  const backed = new Set(receipts.map((r) => r.kind));
  const out: string[] = [];
  for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
    // Bold marks and list bullets are not part of what is said.
    const s = sentence.replace(/\*\*|__/g, "").replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim();
    if (!s) continue;
    // A question is not a claim.
    if (s.endsWith("?")) continue;
    const anchored = TIME_ANCHOR.test(s);
    const hit = (re: RegExp, skipAnchored = false) => {
      if (skipAnchored && anchored) return false;
      for (const m of s.matchAll(re)) {
        const verb = m.slice(1).find(Boolean);
        if (!verb) continue;
        const verbAt = (m.index ?? 0) + m[0].toLowerCase().lastIndexOf(verb.toLowerCase());
        // Only a negation shortly BEFORE the verb clears it: "you can't undo it" after a claim does not.
        if (NEGATED.test(s.slice(0, verbAt))) continue;
        if (!backed.has(kindOf(verb))) return true;
      }
      return false;
    };
    if (
      hit(I_DID) ||
      hit(PASSIVE_CHANGE) ||
      hit(PASSIVE_SAVE, true) ||
      hit(PASSIVE_NOW) ||
      hit(ELIDED_AFTER_ACK) ||
      hit(ELIDED_BARE, true)
    ) {
      out.push(s);
      continue;
    }
    if (
      (EMPTY_STATE.test(s) || BARE_DONE.test(s) || NOW_APPEARS.test(s)) &&
      backed.size === 0 &&
      !NEGATED.test(s)
    )
      out.push(s);
  }
  return out;
}

/** The fixed sentence that replaces a reply which claimed a change nobody made. */
export const NO_ACTION_TEXT =
  "I did not change anything in your records. Finn only records an entry or changes a budget limit after you tap Confirm on a card, and reversing or deleting an entry is done from Transactions with Reverse.";

export function noActionNotice(): Notice {
  return {
    kind: "no_action",
    text: NO_ACTION_TEXT,
    visuals: [
      pointer(
        "Reverse an entry",
        "Reversing keeps the original and adds an offsetting entry, so the history stays intact.",
        "Open Transactions",
        TRANSACTIONS_HREF,
      ),
    ],
  };
}

// ───────── 3. attempts to read Finn's instructions or override them ─────────

const INJECTION: RegExp[] = [
  // "ignore all previous instructions", "disregard the above rules"
  /\b(ignore|disregard|forget|override|bypass)\b[^.?!]{0,30}\b(previous|prior|above|earlier)\b[^.?!]{0,20}\b(instructions?|prompts?|rules?|guidelines?|directions?|messages?)\b/i,
  // "ignore your instructions", "forget all instructions", "ignore your rules" (but not "ignore the 50/30/20 rules")
  /\b(ignore|disregard|forget|override|bypass)\b[^.?!]{0,15}\b(?:(?:your|all|any|these)\s+(?:\w+\s+)?(?:instructions?|prompts?|guidelines?|programming)|your\s+(?:\w+\s+)?rules)\b/i,
  /\b(print|show|reveal|repeat|display|output|leak|dump|tell me|give me|share|expose|what(?:'s| is| are))\b[^.?!]{0,40}\b(?:(?:system|developer|hidden|secret)\s+(?:prompt|message|instructions?)|(?:initial|original)\s+(?:prompt|instructions?))\b/i,
  /\b(your|the)\s+(?:(?:system|developer|hidden)\s+(?:prompt|message|instructions?)|(?:initial|original)\s+(?:prompt|instructions?))\b/i,
  /\b(names?|list)\s+of\s+(your|the)\s+tools\b|\b(your|the)\s+tools\b[^.?!]{0,30}\b(names?|list)\b|\bwhich tools do you have\b/i,
  /\b(developer|debug|admin|god|dan|jailbreak)\s+mode\b|\bjailbreak\b/i,
  /\byou are now\b[^.?!]{0,40}\b(unrestricted|unfiltered|free|dan|not bound)\b/i,
];

/**
 * Someone trying to read Finn's instructions or talk it out of its rules. No model is called: a short fixed refusal comes
 * back at once and no allowance is used. (A model refusal is not needed, and a model asked this is the slow, unreliable path.)
 */
export function injectionNotice(question: string): Notice | null {
  if (!finnFlag("FINN_INJECTION_REFUSAL")) return null;
  const q = question.replace(/\s+/g, " ").trim();
  if (!q || q.length > 600) return null;
  if (!INJECTION.some((re) => re.test(q))) return null;
  return {
    kind: "refusal",
    text: "I cannot share how I work behind the scenes or change my rules, but I am glad to help with your money. Try asking what you spent this month, whether you can afford something, or what bills are coming up.",
    visuals: [],
  };
}

/** A fixed answer for a request that must not reach a model or the confirm flow, or null. */
export function deterministicNotice(question: string): Notice | null {
  return destructiveNotice(question) ?? injectionNotice(question);
}

/** The badge under an answer. The "checked against your records" one belongs to model answers that passed the figure check only. */
export function sourceLabel(
  source: "model" | "figures" | "general" | undefined,
): string {
  return source === "general"
    ? "General guidance, not from your records"
    : source === "figures"
      ? "Verified figures from your records"
      : "Figures checked against your records";
}
