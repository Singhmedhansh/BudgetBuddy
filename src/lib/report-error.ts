/** Sends a caught rendering error to monitoring when it is switched on (NEXT_PUBLIC_SENTRY_DSN). Silent otherwise; never throws. */
export function reportError(error: unknown) {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN?.trim()) return;
  void import("@sentry/nextjs").then((S) => S.captureException(error)).catch(() => undefined);
}
