"use client";

import { useEffect, useState } from "react";
import { bareUrl, readConsent } from "./consent";

type PostHog = typeof import("posthog-js").default;
let client: PostHog | null = null;
let pendingIdentity: string | null = null;

const URL_PROPS = ["$current_url", "$referrer", "$initial_referrer", "$pathname", "$prev_pageview_pathname"];

/**
 * PostHog in the browser, started only after the visitor says yes to analytics. It records page views and leaves,
 * with every address cut to its path, and the named events the app sends. Autocapture and session recording are off,
 * because pages in the app show balances and amounts that must never leave the browser.
 */
export function ProductAnalytics({ token, host }: { token?: string; host?: string }) {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const start = () => setOn(readConsent() === "granted");
    start();
    window.addEventListener("fintrack:consent", start);
    return () => window.removeEventListener("fintrack:consent", start);
  }, []);

  useEffect(() => {
    if (!token?.startsWith("phc_") || !host) return;
    if (!on) {
      client?.opt_out_capturing();
      return;
    }
    let cancelled = false;
    void import("posthog-js").then(({ default: posthog }) => {
      if (cancelled) return;
      if (!client) {
        posthog.init(token, {
          api_host: host,
          person_profiles: "identified_only",
          capture_pageview: "history_change",
          capture_pageleave: true,
          autocapture: false,
          disable_session_recording: true,
          disable_surveys: true,
          persistence: "localStorage+cookie",
          before_send: (event) => {
            if (!event) return event;
            for (const k of URL_PROPS) if (k in event.properties) event.properties[k] = bareUrl(event.properties[k]);
            return event;
          },
        });
        client = posthog;
      }
      client.opt_in_capturing();
      if (pendingIdentity) client.identify(pendingIdentity);
    });
    return () => {
      cancelled = true;
    };
  }, [on, token, host]);

  return null;
}

/** Ties this browser to the signed-in person by the same pseudonymous id the server uses. Never an email or a name. */
export function IdentifyVisitor({ id }: { id: string }) {
  useEffect(() => {
    pendingIdentity = id;
    if (client && readConsent() === "granted") client.identify(id);
  }, [id]);
  return null;
}

/** A named product event from the browser. Does nothing without consent. Never pass amounts, names or anything typed. */
export function track(event: string, props?: Record<string, string | number | boolean>) {
  try {
    if (client && readConsent() === "granted") client.capture(event, props);
  } catch {
    /* analytics must never break the page */
  }
}

/** Forgets the signed-in person in this browser, for sign-out, so the next visitor starts fresh. */
export function resetVisitor() {
  pendingIdentity = null;
  try {
    client?.reset();
  } catch {
    /* analytics must never break the page */
  }
}
