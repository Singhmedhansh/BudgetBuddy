import { afterEach, expect, it, vi } from "vitest";
import { sendImportConfirmation } from "./import-email";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("sends a deduplicated confirmation with a sign-in link and no statement details", async () => {
  vi.stubEnv("RESEND_API_KEY", "test-key");
  vi.stubEnv("FINN_FROM_EMAIL", "Finn <finn@example.com>");
  vi.stubEnv("SEO_CANONICAL_ORIGIN", "https://fintrack.example");
  const fetchEmail = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetchEmail);

  expect(await sendImportConfirmation("reader@example.com", "sample-job")).toBe("sent");
  const request = fetchEmail.mock.calls[0][1];
  expect(new Headers(request?.headers).get("Idempotency-Key")).toBe("statement-import/sample-job");
  expect(JSON.parse(String(request?.body))).toEqual({
    from: "Finn <finn@example.com>",
    to: ["reader@example.com"],
    subject: "Statement imported into FinTrack",
    text: "Your statement import is complete. Sign in to review the result.\n\nhttps://fintrack.example/app/import/sample-job",
    html: '<p>Your statement import is complete. Sign in to review the result.</p><p><a href="https://fintrack.example/app/import/sample-job">Review your import</a></p>',
  });
});
