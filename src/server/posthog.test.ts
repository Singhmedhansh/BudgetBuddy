import { afterEach, expect, it, vi } from "vitest";
import { captureProductEvent } from "./posthog";

const pending = vi.hoisted(() => [] as (() => Promise<void>)[]);
vi.mock("next/server", () => ({ after: (work: () => Promise<void>) => pending.push(work) }));

afterEach(() => {
  pending.length = 0;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("sends only server-side milestones and a stable pseudonymous identifier", async () => {
  vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_fixture");
  vi.stubEnv("POSTHOG_HOST", "https://eu.i.posthog.com");
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  captureProductEvent("account created", "internal-user-id");
  captureProductEvent("transaction recorded", "internal-user-id");
  await Promise.all(pending.map((work) => work()));
  const [url, first] = fetchMock.mock.calls[0];
  const payload = JSON.parse(String(first?.body));
  expect(url).toBe("https://eu.i.posthog.com/i/v0/e/");
  expect(payload).toEqual({
    api_key: "phc_fixture",
    event: "account created",
    distinct_id: expect.stringMatching(/^[a-f0-9]{64}$/),
    timestamp: expect.any(String),
    properties: { $geoip_disable: true, $process_person_profile: false },
  });
  expect(payload.distinct_id).toBe(JSON.parse(String(fetchMock.mock.calls[1][1]?.body)).distinct_id);
  expect(String(first?.body)).not.toContain("internal-user-id");
});

it("skips sample activity and requires a recognized capture host", () => {
  vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_fixture");
  vi.stubEnv("POSTHOG_HOST", "https://us.i.posthog.com");
  captureProductEvent("account created", "user", true);
  vi.stubEnv("POSTHOG_HOST", "https://invalid.example");
  captureProductEvent("account created", "user");
  expect(pending).toHaveLength(0);
});
