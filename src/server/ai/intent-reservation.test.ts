import { describe, expect, it, vi } from "vitest";
import { ask } from "./assistant";
import { readAiConfig } from "./config";

const QUESTION = "Mere recorded kharche ka October ka total nikaal do";
const config = readAiConfig({ AI_ENABLED: "true", GROQ_API_KEYS: "fixture" });
const reply = (text: string) => ({
  text, provider: "groq" as const, model: "fixture", attempts: 1, fallbacks: 0, rateLimited: 0, promptTokens: 30, completionTokens: 15,
});
const usage = () => ({
  reserve: vi.fn(async () => ({ allowed: true as const, id: 1 })),
  settle: vi.fn(async () => undefined),
});

describe("the reservation when the read-only lookup fails", () => {
  it("gives the message back when the lookup itself throws", async () => {
    const store = usage();
    const result = await ask(QUESTION, {
      config,
      usage: store,
      loadFacts: vi.fn(),
      generate: vi.fn(async () => reply('{"kind":"get_balances"}')),
      runReadOnlyIntent: vi.fn(async () => {
        throw new Error("database down");
      }),
    });
    expect(result.ok).toBe(false);
    expect(store.settle).toHaveBeenCalledTimes(1);
    expect(store.settle).toHaveBeenCalledWith(1, expect.objectContaining({ status: "error" }));
  });

  it("gives the message back when the classifier and then the records both fail", async () => {
    const store = usage();
    const runReadOnlyIntent = vi.fn();
    const result = await ask(QUESTION, {
      config,
      usage: store,
      loadFacts: vi.fn(async () => {
        throw new Error("database down");
      }),
      generate: vi.fn(async () => {
        throw new Error("provider down");
      }),
      runReadOnlyIntent,
    });
    expect(result.ok).toBe(false);
    expect(runReadOnlyIntent).not.toHaveBeenCalled();
    expect(store.settle).toHaveBeenCalledTimes(1);
    expect(store.settle).toHaveBeenCalledWith(1, expect.objectContaining({ status: "error" }));
  });
});
