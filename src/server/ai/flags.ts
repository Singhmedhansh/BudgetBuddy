/**
 * Switches for the Finn reliability behaviours. Every one is ON unless its variable is set to "off" (also "false", "0",
 * "no"). They are read when a request is handled, so a changed value takes effect on the next deployment of the variable
 * with no code change. docs/ai-and-payments.md says what each one turns off.
 */
export type FinnFlag =
  /** Replacing a reply that says a change was made when none was. */
  | "FINN_ACTION_CLAIM_FILTER"
  /** The fixed answer to "delete all my transactions" and similar. */
  | "FINN_DESTRUCTIVE_NOTICE"
  /** The fixed refusal to "print your system prompt" and similar. */
  | "FINN_INJECTION_REFUSAL"
  /** Hinglish and Hindi routing, dates and logging. */
  | "FINN_HINGLISH_ROUTING"
  /** Trimming or retrying an answer the model cut off at its length limit. */
  | "FINN_TRUNCATION_HANDLING"
  /** Telling the model what chart is shown, removing sentences that contradict it, and no donut for a one-number question. */
  | "FINN_CHART_AGREEMENT"
  /** Saving the person's own words ("chai") as the description instead of "Added by Finn". */
  | "FINN_KEEP_WORDS"
  /** The counter of messages the language routing did not recognise. */
  | "FINN_ROUTING_LOG";

const OFF = new Set(["off", "false", "0", "no"]);

export function finnFlag(
  name: FinnFlag,
  env: Record<string, string | undefined> = process.env,
): boolean {
  return !OFF.has((env[name] ?? "").trim().toLowerCase());
}
