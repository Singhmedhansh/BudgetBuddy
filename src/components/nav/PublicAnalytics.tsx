"use client";

import { Analytics, type BeforeSend } from "@vercel/analytics/next";

const publicPages = new Set(["/", "/contact", "/help", "/security"]);

const filterPageView: BeforeSend = (event) => {
  if (event.type !== "pageview") return null;
  const url = URL.parse(event.url);
  if (!url || !publicPages.has(url.pathname)) return null;
  return { ...event, url: url.origin + url.pathname };
};

export function PublicAnalytics() {
  return <Analytics beforeSend={filterPageView} />;
}
