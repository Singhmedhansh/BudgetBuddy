/** The caller's address as the platform reports it (Vercel sets x-real-ip and x-forwarded-for). "unknown" when neither is present. */
export function clientIp(h: { get(name: string): string | null }): string {
  return h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
