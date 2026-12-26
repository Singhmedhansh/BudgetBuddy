"use client";

import { useState } from "react";

/** The snippet a blogger pastes to show this calculator on their own page, with a credit link under it. */
export function EmbedCode({ slug, name, origin }: { slug: string; name: string; origin: string }) {
  const [copied, setCopied] = useState(false);
  const code = `<iframe src="${origin}/embed/${slug}" title="${name}" width="100%" height="640" style="border:0" loading="lazy"></iframe>\n<p><a href="${origin}/tools/${slug}">${name} by FinTrack</a></p>`;
  return (
    <details className="mt-10 rounded-lg border border-line p-4">
      <summary className="cursor-pointer text-sm font-semibold">Add this calculator to your website</summary>
      <p className="mt-2 text-sm text-muted">Free for any site. Paste this code where you want the calculator to appear.</p>
      <pre className="mt-3 overflow-x-auto rounded-md bg-sunken p-3 text-xs">{code}</pre>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(code).then(() => setCopied(true));
        }}
        className="mt-3 rounded-md border border-line px-3 py-1.5 text-sm font-medium hover:border-primary/50"
      >
        {copied ? "Copied" : "Copy code"}
      </button>
    </details>
  );
}
