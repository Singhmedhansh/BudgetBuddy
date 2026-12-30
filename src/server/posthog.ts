import { createHmac } from "node:crypto";
import { after } from "next/server";

type ProductEvent =
  | "signup confirmed"
  | "onboarding completed"
  | "account created"
  | "transaction recorded"
  | "statement imported"
  | "finn transaction recorded"
  | "budget created"
  | "goal created"
  | "active day"
  | "checkout started"
  | "checkout returned";

const HOSTS = ["https://us.i.posthog.com", "https://eu.i.posthog.com"];

/** The project token and ingestion host, or nothing when PostHog is not set up. The token is public by design. */
export function posthogBrowserConfig(): { token?: string; host?: string } {
  const token = process.env.POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.POSTHOG_HOST?.trim().replace(/\/$/, "");
  if (!token?.startsWith("phc_") || !host || !HOSTS.includes(host)) return {};
  return { token, host };
}

/** The pseudonymous id a person has in PostHog, the same from the server and the browser. Never their email or name. */
export function analyticsId(userId: string): string | null {
  const { token } = posthogBrowserConfig();
  return token ? createHmac("sha256", token).update("fintrack:" + userId).digest("hex") : null;
}

export function captureProductEvent(event: ProductEvent, userId: string, sample = false) {
  const { token, host } = posthogBrowserConfig();
  if (sample || !token || !host) return;

  const distinctId = analyticsId(userId)!;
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
