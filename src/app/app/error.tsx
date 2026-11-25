"use client";

import Link from "next/link";
import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

/** A page inside the signed-in app failed to render. The menu and the rest of the app stay; nothing technical is shown. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error), [error]);
  return (
    <div role="alert" className="rounded-xl border border-line-strong bg-surface px-6 py-14 text-center">
      <h1 className="font-display text-2xl">This page could not be shown</h1>
      <p className="mx-auto mt-2 max-w-[46ch] text-sm leading-relaxed text-muted">Your records are safe and nothing was changed. Try again, or go back to your dashboard. If it keeps happening, tell us from the Help page.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover">Try again</button>
        <Link href="/app" className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-medium text-muted transition-colors hover:text-fg">Back to your dashboard</Link>
      </div>
    </div>
  );
}
