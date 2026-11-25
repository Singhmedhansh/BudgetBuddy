import { finnFlag } from "./flags";

export type DetectedLanguage = "english" | "hinglish" | "hindi";

/**
 * Hindi function words that are not also common English words. Two of them in one message is Hinglish (Hindi in Roman
 * letters). "me", "the", "to", "ho" and "ya" are left out on purpose: they are English words too.
 */
const HINGLISH_WORDS = new Set(
  (
    "hai hain hoon tha thi ka ki ke ko se mein par pe nahi nahin kya kitna kitne kitni kaise kab kyun kyu kahan kidhar " +
    "mera meri mere mujhe mujhko maine hum humara hamara aap aapka tum yeh woh aur toh bhi karo kar kare karna karunga " +
    "batao bata dikhao chahiye sakta sakti hota hoti hote liye abhi kal aaj parso paise paisa kharch kharcha bache bacha " +
    "bachat mahine mahina pichle agle iss isi"
  ).split(" "),
);

/**
 * The language a message is written in, for counting only. Devanagari is Hindi; Roman letters with two or more Hindi
 * function words is Hinglish; anything else is English. Never stores or returns any of the text.
 */
export function detectLanguage(text: string): DetectedLanguage {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return "english";
  const deva = (text.match(/[ऀ-ॿ]/g) ?? []).length;
  if (deva / letters.length >= 0.3) return "hindi";
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const hits = new Set(words.filter((w) => HINGLISH_WORDS.has(w)));
  return hits.size >= 2 ? "hinglish" : "english";
}

const counts = new Map<DetectedLanguage, number>();

/**
 * A message in Hindi or Hinglish that was not recognised as a question about the person's records or as something to
 * record, so it was answered as general guidance. Counted and logged as one line with the detected language and nothing
 * else: no text, no length, no person, no chat. Counting these lines in the logs shows how much the keyword layer misses.
 */
export function noteUnrecognised(lang: DetectedLanguage): void {
  if (lang === "english" || !finnFlag("FINN_ROUTING_LOG")) return;
  counts.set(lang, (counts.get(lang) ?? 0) + 1);
  console.info(JSON.stringify({ event: "finn.routing.unrecognised", lang }));
}

/** This server instance's counts since it started. For tests and a health check; the logs are the durable counter. */
export function routingCounts(): Record<string, number> {
  return Object.fromEntries(counts);
}
export function resetRoutingCounts(): void {
  counts.clear();
}
