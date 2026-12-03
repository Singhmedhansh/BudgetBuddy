/**
 * Cloudflare Turnstile, the human check on the public support form.
 * - TURNSTILE_SECRET_KEY unset: the check is OFF and every request passes (the honeypot and the per-address limits still apply).
 * - Set: a missing, invalid, expired or reused token is refused, and so is any failure to reach Cloudflare (fail closed).
 * The widget's public key is NEXT_PUBLIC_TURNSTILE_SITE_KEY (read on the server and handed to the form).
 */
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const turnstileSiteKey = () => process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || undefined;
export const turnstileRequired = () => Boolean(process.env.TURNSTILE_SECRET_KEY?.trim());

export async function verifyTurnstile(token: string | null | undefined, ip: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return true;
  if (!token || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip && ip !== "unknown") body.set("remoteip", ip);
    const res = await fetchImpl(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return false;
    return ((await res.json()) as { success?: boolean }).success === true;
  } catch {
    return false;
  }
}
