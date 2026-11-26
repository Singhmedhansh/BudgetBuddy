import { afterEach, expect, it, vi } from "vitest";
import { sendImportConfirmation } from "./import-email";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("sends a deduplicated confirmation with a sign-in link and no statement details", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("RESEND_IMPORT_TEMPLATE_ID", undefined);
  vi.stubEnv("RESEND_API_KEY", "test-key");
  vi.stubEnv("FINN_FROM_EMAIL", "Finn <finn@example.com>");
  vi.stubEnv("SEO_CANONICAL_ORIGIN", "https://fintrack.example");
  const fetchEmail = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetchEmail);

  expect(await sendImportConfirmation("reader@example.com", "sample-job")).toBe("sent");
  const request = fetchEmail.mock.calls[0][1];
  expect(new Headers(request?.headers).get("Idempotency-Key")).toBe("statement-import/sample-job");
  const payload = JSON.parse(String(request?.body));
  expect(payload).toMatchObject({
    from: "Finn <finn@example.com>",
    to: ["reader@example.com"],
    subject: "Statement imported into FinTrack",
  });
  expect(payload.html).toContain("Fraunces");
  expect(payload.html).toContain("Hanken Grotesk");
  expect(payload.html).toContain('src="https://fintrack.example/brand/finn-email-mark.png"');
  expect(payload.html).toContain('href="https://fintrack.example/app/import/sample-job"');
  expect(payload.text).toContain("https://fintrack.example/app/import/sample-job");
  expect(payload).not.toHaveProperty("template");
});

it("allows an explicitly configured Resend template without inline content", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("RESEND_IMPORT_TEMPLATE_ID", "custom-template");
  vi.stubEnv("RESEND_API_KEY", "test-key");
  vi.stubEnv("FINN_FROM_EMAIL", "Finn <finn@example.com>");
  const fetchEmail = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetchEmail);

  expect(await sendImportConfirmation("reader@example.com", "sample-job")).toBe("sent");
  const request = fetchEmail.mock.calls[0][1];
  expect(new Headers(request?.headers).get("Idempotency-Key")).toBe("statement-import/sample-job");
  expect(JSON.parse(String(request?.body))).toEqual({
    from: "Finn <finn@example.com>",
    to: ["reader@example.com"],
    subject: "Statement imported into FinTrack",
    template: { id: "custom-template" },
  });
});
