import type { Instrumentation } from "next";
import { BUILD_SHA } from "@/config/build";
import { SENTRY_COMMON, scrubEvent } from "@/lib/sentry-scrub";

/**
 * Error monitoring (Sentry), on only when SENTRY_DSN is set. Without it nothing is loaded, nothing is sent and nothing changes.
 * Every report passes through scrubEvent first: no amounts, descriptions, statement text, cookies, bodies, users or IP addresses
 * (src/lib/sentry-scrub.ts, with tests). Tracing, session replay and breadcrumbs are off.
 */
export async function register() {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init({ ...SENTRY_COMMON, dsn, release: BUILD_SHA, environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV, beforeSend: (e) => scrubEvent(e as never) as never, ignoreErrors: [...SENTRY_COMMON.ignoreErrors] });
}

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (!process.env.SENTRY_DSN?.trim()) return;
  const Sentry = await import("@sentry/nextjs");
  // Only the method and path (no query) are passed on; the scrubber removes anything else.
  Sentry.captureRequestError(err, { path: request.path.split("?")[0], method: request.method, headers: {} }, context);
};
