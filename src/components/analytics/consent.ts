/**
 * The visitor's answer to the analytics question, kept in a first-party cookie so the server can read it too.
 * Nothing is tracked in the browser until the answer is "granted".
 */
export const CONSENT_COOKIE = "ft_analytics";
export type Consent = "granted" | "declined";
export const OPEN_CONSENT_EVENT = "fintrack:open-consent";

export function readConsent(): Consent | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=(granted|declined)`));
  return (m?.[1] as Consent | undefined) ?? null;
}

export function writeConsent(value: Consent) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${value}; Path=/; Max-Age=${60 * 60 * 24 * 180}; SameSite=Lax${secure}`;
  window.dispatchEvent(new CustomEvent("fintrack:consent", { detail: value }));
}

/** Address with its query string and fragment removed, so no amount typed into a calculator or link token leaves the browser. */
export function bareUrl(href: unknown): unknown {
  if (typeof href !== "string") return href;
  try {
    const u = new URL(href);
    return u.origin + u.pathname;
  } catch {
    return href.split(/[?#]/)[0];
  }
}
