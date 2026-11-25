import { BUILD_SHA } from "@/config/build";
import { SENTRY_COMMON, scrubEvent } from "@/lib/sentry-scrub";

// Browser error monitoring, on only when NEXT_PUBLIC_SENTRY_DSN is set; otherwise the SDK is never even downloaded. Same rules as the
// server: scrubbed first, no tracing, no replay, no breadcrumbs. The browser SDK sets no cookies.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
if (dsn) {
  void import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({ ...SENTRY_COMMON, dsn, release: BUILD_SHA, environment: process.env.NEXT_PUBLIC_APP_ENV ?? "production", beforeSend: (e) => scrubEvent(e as never) as never, ignoreErrors: [...SENTRY_COMMON.ignoreErrors] });
  });
}
