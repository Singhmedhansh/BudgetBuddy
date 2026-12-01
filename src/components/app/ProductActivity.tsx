"use client";

import { useEffect } from "react";

export function ProductActivity() {
  useEffect(() => {
    let sentDay = "";
    let sending = false;
    const record = async () => {
      if (document.visibilityState !== "visible" || sending) return;
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", dateStyle: "short" }).format(new Date());
      if (day === sentDay) return;
      sending = true;
      try {
        const response = await fetch("/api/activity", { method: "POST" });
        if (response.ok) sentDay = day;
      } catch {
        // Retry when the app is next visible.
      } finally {
        sending = false;
      }
    };
    void record();
    const onVisible = () => { void record(); };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(onVisible, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, []);
  return null;
}
