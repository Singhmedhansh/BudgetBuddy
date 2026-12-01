import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  after: vi.fn<(task: () => Promise<void>) => void>(),
  captureMessage: vi.fn(),
  flush: vi.fn(),
  reply: vi.fn(),
}));

vi.mock("next/server", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/server")>(),
  after: mocks.after,
}));
vi.mock("@sentry/nextjs", () => ({ captureMessage: mocks.captureMessage, flush: mocks.flush }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => null }));
vi.mock("@/server/payments/http", () => ({ sameOrigin: () => true }));
vi.mock("@/server/ai/finn-try", () => ({
  allowTry: async () => true,
  demoReply: mocks.reply,
  FINN_TRIES: 2,
  TRY_COOKIE: "test-finn-try",
  readTryCookie: () => ({ used: 0, claimed: 0, id: "test" }),
  writeTryCookie: () => null,
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

function request() {
  return new NextRequest("http://localhost/api/finn/try", {
    method: "POST",
    body: JSON.stringify({ message: "private visitor input" }),
  });
}

it("reports terminal demo outages without including visitor input or consuming a try", async () => {
  vi.stubEnv("SENTRY_DSN", "fixture");
  mocks.reply.mockResolvedValue({ kind: "unavailable" });
  expect(await (await POST(request())).json()).toEqual({ unavailable: true, left: 2 });
  expect(mocks.after).toHaveBeenCalledTimes(1);
  await mocks.after.mock.calls[0][0]();
  expect(mocks.captureMessage).toHaveBeenCalledExactlyOnceWith("Finn homepage demo unavailable", {
    level: "error",
    tags: { route: "/api/finn/try", handled: "true" },
  });
});

it.each([
  ["", { kind: "unavailable" }],
  ["fixture", { kind: "text", text: "An answer" }],
])("does not schedule an event when monitoring is off or the demo answered", async (dsn, reply) => {
  vi.stubEnv("SENTRY_DSN", dsn);
  mocks.reply.mockResolvedValue(reply);
  await POST(request());
  expect(mocks.after).not.toHaveBeenCalled();
});
