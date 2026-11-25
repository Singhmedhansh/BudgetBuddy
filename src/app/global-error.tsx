"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

/** The last resort: the page itself failed to render. It replaces the whole document, so it carries its own minimal styling. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error), [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#faf8f3", color: "#1d2b25" }}>
        <main style={{ maxWidth: 520, margin: "0 auto", padding: "96px 24px", textAlign: "center" }}>
          <h1 style={{ fontSize: 26, margin: 0 }}>Something went wrong on our side</h1>
          <p style={{ marginTop: 12, lineHeight: 1.6, color: "#4b5a52" }}>Your records are safe. This page could not be shown. Try again, and if it keeps happening please tell us.</p>
          <p style={{ marginTop: 28 }}>
            <button type="button" onClick={reset} style={{ padding: "10px 22px", borderRadius: 999, border: 0, background: "#1f5a45", color: "#fff", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
              Try again
            </button>
          </p>
          <p style={{ marginTop: 20 }}>
            <a href="/contact" style={{ color: "#1f5a45" }}>Contact us</a>
          </p>
        </main>
      </body>
    </html>
  );
}
