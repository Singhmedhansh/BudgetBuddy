"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OPEN_CONSENT_EVENT, readConsent, writeConsent } from "./consent";

/** Asks once whether FinTrack may measure how the site is used. Nothing is measured in the browser until the answer is yes. */
export function ConsentBanner({ enabled }: { enabled: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the stored answer is readable only in the browser
    if (readConsent() === null) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, [enabled]);
  if (!open) return null;
  const answer = (v: "granted" | "declined") => {
    writeConsent(v);
    setOpen(false);
  };
  return (
    <div role="region" aria-label="Analytics choice" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-lg border border-line bg-surface p-4 shadow-float sm:inset-x-auto sm:right-4">
      <p className="text-sm">
        May we measure which pages you visit and which features you use, so we can improve FinTrack? We never record your amounts, statements, messages or screen.{" "}
        <Link href="/legal/cookies" className="text-primary hover:underline">
          Cookie policy
        </Link>
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => answer("granted")} className="rounded-md bg-primary px-3.5 py-2 text-sm font-semibold text-primary-fg hover:bg-primary-hover">
          Allow
        </button>
        <button type="button" onClick={() => answer("declined")} className="rounded-md border border-line px-3.5 py-2 text-sm font-medium hover:border-primary/50">
          No thanks
        </button>
      </div>
    </div>
  );
}

/** "Cookie settings" link that reopens the question. */
export function ConsentSettingsLink({ className }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))} className={className}>
      Cookie settings
    </button>
  );
}
