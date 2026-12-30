import { NextResponse, connection } from "next/server";
import { absoluteUrl } from "@/config/seo";
import { dodoConfig, paypalConfig } from "@/server/payments/config";
import { dodoHealth } from "@/server/payments/dodo";
import { paypalHealth } from "@/server/payments/paypal";

/**
 * Whether PayPal and Dodo Payments are set up to take payments: the keys sign in, and each plan and the webhook exist in the same PayPal
 * mode. Nothing is created or charged, and only a word for each check and each plan's public price come back, never an id,
 * a key or PayPal's reply. The answer is reused for five minutes so the page cannot be used to hammer PayPal.
 */
let cached: { at: number; body: unknown } | null = null;

export async function GET() {
  await connection();
  if (cached && Date.now() - cached.at < 5 * 60_000) return NextResponse.json(cached.body, { headers: { "cache-control": "no-store" } });
  const cfg = paypalConfig();
  const [paypal, dodo] = await Promise.all([
    cfg ? paypalHealth(cfg, absoluteUrl("/api/webhooks/paypal")) : Promise.resolve({ configured: false }),
    dodoHealth(dodoConfig()),
  ]);
  const body = { paypal, dodo: dodo ?? { configured: false } };
  cached = { at: Date.now(), body };
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}
