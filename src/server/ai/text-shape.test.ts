import { describe, expect, it, vi } from "vitest";
import { parseBlocks } from "@/components/app/RichText";
import { ask, type UsageStore } from "./assistant";
import { readAiConfig } from "./config";
import { enforceFigures, splitTag, type Facts } from "./grounding";
import { gemini, groq } from "./providers";
import type { RouterResult } from "./router";
import { SentenceVerifier } from "./stream";
import { normalizeLists, splitUnits, trimTruncated } from "./text-shape";

const FACTS = {
  asOf: "2026-11-25",
  space: { name: "Home", currency: "INR", sample: false },
  netWorth: "1080.00",
  held: "1200.00",
  owed: "0.00",
  accounts: [],
  thisMonth: { label: "November 2026", income: "1000.00", spending: "120.00", net: "880.00", keptPercent: 88 },
  topCategories: [],
  budgets: [],
  spendable: "1200.00",
  monthlyNet: { amount: "1000.00", months: 1 },
  savingsPlan: { target: "15000.00", perMonth: "1000.00", months: 15, spendableNow: "1200.00", canAffordNow: false },
} as Facts;

describe("normalizeLists", () => {
  it("puts inline numbered steps on their own lines", () => {
    expect(normalizeLists("Next step: 1. Save ten percent. 2. Review it monthly. 3. Adjust.")).toBe(
      "Next step:\n1. Save ten percent.\n2. Review it monthly.\n3. Adjust.",
    );
  });
  it("joins a bare marker to the text on the next line", () => {
    expect(normalizeLists("1.\nSave ten percent.\n2.\nReview it.")).toBe("1. Save ten percent.\n2. Review it.");
  });
  it("leaves a list that is already one item per line alone", () => {
    const t = "Steps:\n1. One.\n2. Two.";
    expect(normalizeLists(t)).toBe(t);
  });
  it("does not invent a list out of a stray number", () => {
    const t = "Rates changed in 2026. 2. is not a step here. Check 3. again.";
    expect(normalizeLists(t)).toBe(t);
    expect(normalizeLists("It costs 1.5 lakh. See 2 below.")).toBe("It costs 1.5 lakh. See 2 below.");
  });
  it("needs a run that counts up from 1", () => {
    const t = "Pick 3. Then 4. Then 5.";
    expect(normalizeLists(t)).toBe(t);
  });
});

describe("splitUnits", () => {
  it("keeps a list marker with its item", () => {
    expect(splitUnits("Intro sentence. Second one.\n1. First step. More.\n2. Second step.")).toEqual([
      "Intro sentence.",
      "Second one.",
      "1. First step.",
      "More.",
      "2. Second step.",
    ]);
  });
  it("keeps table rows and headings whole", () => {
    expect(splitUnits("### Options\n| a | b |\n|---|---|\n| 1. x. y | 2 |")).toHaveLength(4);
  });
});

describe("trimTruncated", () => {
  it.each([
    ["cuts a sentence that was stopped part-way", "You can afford it. You would then have to wait for the", "You can afford it."],
    ["drops a bare trailing marker but keeps a lead-in that has items", "Here is a plan.\nNext step:\n1. Save ten percent.\n2.", "Here is a plan.\nNext step:\n1. Save ten percent."],
    ["drops a lead-in with nothing after it", "It is fine.\nNext steps:", "It is fine."],
    ["drops a half table row", "Compare:\n| a | b |\n|---|---|\n| 1 | 2 |\n| 3 | par", "Compare:\n| a | b |\n|---|---|\n| 1 | 2 |"],
    ["closes an unclosed bold", "**Short answer** yes. **And the", "**Short answer** yes."],
    ["keeps a decimal intact", "It costs 1.5 lakh. And then 2.", "It costs 1.5 lakh. And then 2."],
    ["a fragment with no finished sentence leaves nothing", "You can aff", ""],
  ])("%s", (_name, input, expected) => {
    expect(trimTruncated(input)).toBe(expected);
  });
});

describe("a dropped list item leaves no dangling marker", () => {
  it("the figure check removes the whole item", () => {
    const body =
      "You have ₹1,200.00 available.\n1. Save ₹1,000.00 a month.\n2. Put ₹9,999.00 into a fund.\n3. Review in three months.";
    const r = enforceFigures(body, "A", FACTS)!;
    expect(r.text).not.toMatch(/9,999/);
    expect(r.text).not.toMatch(/^\s*2\.\s*$/m);
    for (const line of r.text.split("\n")) expect(line).not.toMatch(/^\d{1,2}[.)]$/);
    expect(parseBlocks(r.text).filter((b) => b.kind === "ol")[0]).toMatchObject({
      lines: ["Save ₹1,000.00 a month.", "Review in three months."],
    });
  });
  it("an inline numbered list that fails the check does not end at 'Next step: 1. ... 2.'", () => {
    const body = "You have ₹1,200.00 available. Next step: 1. Save ₹1,000.00 a month. 2. Move ₹7,777.00 to a fund.";
    const r = enforceFigures(body, "A", FACTS)!;
    expect(r.text).not.toMatch(/7,777/);
    expect(r.text.trimEnd()).not.toMatch(/\b2\.$/);
  });
  it("the streaming check does not split a marker from its item", () => {
    const shown: string[] = [];
    const v = new SentenceVerifier(FACTS, (t) => shown.push(t));
    v.push("[A] Steps:\n1. Save ₹1,000.00 a month.\n2. Move ₹7,777.00 to a fund.\n3. Review it.");
    v.finish();
    const text = shown.join("");
    expect(text).toContain("1. Save ₹1,000.00 a month.");
    expect(text).toContain("3. Review it.");
    expect(text).not.toContain("7,777");
    expect(text).not.toMatch(/\n2\.\s*(\n|$)/);
  });
});

/** Five long answers, shaped the way the app shows them. The snapshots are the rendered block structure. */
const LONG: { name: string; tag: "A" | "G"; text: string }[] = [
  {
    name: "afford a phone: inline steps",
    tag: "A",
    text: "You have ₹1,200.00 available, so you cannot afford it today. At ₹1,000.00 a month you would need 15 months. Next step: 1. Set aside ₹1,000.00 each month. 2. Review your spending after the first month. 3. Decide whether a cheaper phone makes sense.",
  },
  {
    name: "stocks: declines, then general steps",
    tag: "G",
    text: "**I cannot name stocks to buy, and no one can promise to double your money.**\n### What to do instead\n1. Build an emergency fund of 3 to 6 months of expenses.\n2. Start a small SIP in a broad index fund.\n3. Learn how risk and time horizon work before you invest more.\n### Options\n| Option | Risk |\n|---|---|\n| Index fund | Medium |\n| Fixed deposit | Low |",
  },
  {
    name: "inline steps with the figure check biting",
    tag: "A",
    text: "You spent ₹120.00 this month. To plan: 1. Keep spending near ₹120.00. 2. Move ₹5,555.00 to savings. 3. Check again next month.",
  },
  {
    name: "bullets under a heading",
    tag: "G",
    text: "### Ways to save\n- Track every expense for a month.\n- Cut one subscription you do not use.\n- Automate a small transfer on payday.\nSmall steps add up over a year.",
  },
  {
    name: "one long paragraph with bold",
    tag: "A",
    text: "**You are saving 88% of your income.** Income was ₹1,000.00 and spending ₹120.00, which leaves ₹880.00 this month. That is a strong rate, but the base is thin, so one large bill would change it quickly. Keep logging so the picture gets reliable.",
  },
];

describe("five long answers keep their shape", () => {
  it.each(LONG)("$name", ({ tag, text }) => {
    const { tag: t, body } = splitTag(`[${tag}] ${text}`);
    const shaped = enforceFigures(body, t, FACTS)!;
    expect(shaped).not.toBeNull();
    const blocks = parseBlocks(shaped.text);
    // never a bare marker, never a list of one broken line, never an answer ending on a marker
    for (const b of blocks) {
      if (b.kind === "ol" || b.kind === "ul") for (const l of b.lines) expect(l.trim()).not.toBe("");
      if (b.kind === "p") for (const l of b.lines) expect(l).not.toMatch(/^\d{1,2}[.)]$/);
    }
    expect(shaped.text.trimEnd()).not.toMatch(/(^|\s)\d{1,2}[.)]$/);
    expect(blocks).toMatchSnapshot();
  });
  it("numbered steps render as a real ordered list", () => {
    const blocks = parseBlocks("Next step: 1. Save. 2. Review. 3. Adjust.");
    expect(blocks.map((b) => b.kind)).toEqual(["p", "ol"]);
    expect((blocks[1] as { lines: string[] }).lines).toEqual(["Save.", "Review.", "Adjust."]);
  });
});

describe("truncation", () => {
  const usage = (): UsageStore & { settled: string[] } => {
    const settled: string[] = [];
    return {
      settled,
      reserve: async () => ({ allowed: true as const, id: 1 }),
      settle: async (_id, r) => void settled.push(r.status),
    };
  };
  const out = (text: string, over: Partial<RouterResult> = {}): RouterResult => ({
    text,
    promptTokens: 5,
    completionTokens: 5,
    provider: "groq",
    model: "m",
    attempts: 1,
    fallbacks: 0,
    rateLimited: 0,
    ...over,
  });
  const run = async (replies: RouterResult[]) => {
    const u = usage();
    const gen = vi.fn(async () => replies.shift()!);
    const r = await ask("Can I afford a 15000 rupee phone this month?", {
      config: readAiConfig({ AI_ENABLED: "true", GROQ_API_KEYS: "k" }),
      usage: u,
      loadFacts: async () => FACTS,
      generate: gen,
    });
    return { r, gen, u };
  };

  it("a reply cut off mid-list is trimmed to its last complete item, with no second call", async () => {
    const { r, gen, u } = await run([
      out(
        "[A] You have ₹1,200.00 available, which is not enough for the phone today.\nNext step:\n1. Set aside ₹1,000.00 each month.\n2.",
        { truncated: true },
      ),
    ]);
    expect(gen).toHaveBeenCalledTimes(1);
    expect(r.ok && r.answer).toBe(
      "You have ₹1,200.00 available, which is not enough for the phone today.\nNext step:\n1. Set aside ₹1,000.00 each month.",
    );
    expect(u.settled).toEqual(["ok"]);
  });

  it("a reply with nothing usable is asked again once, briefly, as the same message", async () => {
    const { r, gen, u } = await run([
      out("[A] You can aff", { truncated: true }),
      out("[A] You have ₹1,200.00, so not yet: the phone needs about 15 months at ₹1,000.00 a month."),
    ]);
    expect(gen).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(gen.mock.calls[1])).toMatch(/cut off/);
    expect(r.ok && r.answer).toMatch(/15 months/);
    expect(u.settled).toEqual(["ok"]); // one reservation, settled once
  });

  it("if the retry fails too, the person gets an honest sentence, not a fragment", async () => {
    const u = usage();
    let n = 0;
    const r = await ask("Can I afford a 15000 rupee phone this month?", {
      config: readAiConfig({ AI_ENABLED: "true", GROQ_API_KEYS: "k" }),
      usage: u,
      loadFacts: async () => FACTS,
      generate: async () => {
        if (n++ === 0) return out("[A] You can aff", { truncated: true });
        throw new Error("provider down");
      },
    });
    expect(r.ok && r.answer).toMatch(/ran out of room/);
    expect(r.ok && r.answer).not.toMatch(/You can aff/);
  });

  it("a complete reply is never touched", async () => {
    const { r, gen } = await run([out("[A] You have ₹1,200.00 available.")]);
    expect(gen).toHaveBeenCalledTimes(1);
    expect(r.ok && r.answer).toBe("You have ₹1,200.00 available.");
  });
});

describe("providers report that the output limit was reached", () => {
  const json = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));
  const req = { system: "S", messages: [{ role: "user" as const, content: "hi" }], maxOutputTokens: 10 };
  it("Gemini finishReason MAX_TOKENS", async () => {
    vi.stubGlobal("fetch", json({ candidates: [{ content: { parts: [{ text: "Hello wor" }] }, finishReason: "MAX_TOKENS" }] }));
    expect(await gemini.complete("k", "m", req)).toMatchObject({ truncated: true });
    vi.unstubAllGlobals();
  });
  it("Groq finish_reason length", async () => {
    vi.stubGlobal("fetch", json({ choices: [{ message: { content: "Hello wor" }, finish_reason: "length" }] }));
    expect(await groq.complete("k", "m", req)).toMatchObject({ truncated: true });
    vi.unstubAllGlobals();
  });
  it("a normal stop is not truncation", async () => {
    vi.stubGlobal("fetch", json({ choices: [{ message: { content: "Done." }, finish_reason: "stop" }] }));
    expect(await groq.complete("k", "m", req)).not.toHaveProperty("truncated");
    vi.unstubAllGlobals();
  });
});
