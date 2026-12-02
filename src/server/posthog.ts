import { createHmac } from "node:crypto";
import { after } from "next/server";

type ProductEvent =
  | "signup confirmed"
  | "onboarding completed"
  | "account created"
  | "transaction recorded"
  | "statement imported"
  | "finn transaction recorded";

export function captureProductEvent(event: ProductEvent, userId: string, sample = false) {
  const token = process.env.POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.POSTHOG_HOST?.trim().replace(/\/$/, "");
  if (sample || !token?.startsWith("phc_") || !host ||
      !["https://us.i.posthog.com", "https://eu.i.posthog.com"].includes(host)) return;

  const distinctId = createHmac("sha256", token).update("fintrack:" + userId).digest("hex");
  const timestamp = new Date().toISOString();
  after(async () => {
    try {
      const response = await fetch(host + "/i/v0/e/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: token,
          event,
          distinct_id: distinctId,
          timestamp,
          properties: { $geoip_disable: true, $process_person_profile: false },
        }),
        signal: AbortSignal.timeout(2500),
        cache: "no-store",
        redirect: "error",
      });
      if (!response.ok) console.warn("[analytics] PostHog rejected an event", response.status);
    } catch {
      console.warn("[analytics] PostHog event delivery failed");
    }
  });
}
