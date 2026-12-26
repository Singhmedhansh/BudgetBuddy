import { formatInr } from "@/domain/calculators";

/** "₹10 lakh", "₹1.5 crore", "₹50,000": a rupee amount the way people say it in India. */
export function inrWords(n: number): string {
  const r = Math.round(n);
  const trim = (x: number) => (Math.round(x * 100) / 100).toString();
  if (r >= 1_00_00_000) return `₹${trim(r / 1_00_00_000)} crore`;
  if (r >= 1_00_000) return `₹${trim(r / 1_00_000)} lakh`;
  return formatInr(r);
}

/** "10 lakh" or "1 crore" for a slug or a title, without the rupee sign. */
export const amountLabel = (n: number) => inrWords(n).replace("₹", "");

/** "10-lakh", "1-crore", "50000" for use in a URL. */
export const amountSlug = (n: number) => amountLabel(n).replace(/,/g, "").replace(/\./g, "-").replace(/\s+/g, "-");
