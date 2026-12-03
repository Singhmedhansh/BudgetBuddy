"use client";

import Script from "next/script";

/** Cloudflare Turnstile widget. It adds a hidden `cf-turnstile-response` field to the surrounding form. Renders nothing without a site key. */
export function Turnstile({ siteKey }: { siteKey?: string }) {
  if (!siteKey) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" />
      <div className="cf-turnstile" data-sitekey={siteKey} data-theme="auto" />
    </>
  );
}
