import { NextResponse } from "next/server";
import { BUILD_SHA, BUILT_AT } from "@/config/build";

/**
 * Liveness plus identity: which commit this deployment was built from. No secrets, no data, no database call, so it is safe to
 * expose and to poll. `sha` is the full commit (or "unknown" for a build made without Git).
 */
export function GET() {
  return NextResponse.json({ ok: true, sha: BUILD_SHA, builtAt: BUILT_AT, env: process.env.VERCEL_ENV ?? process.env.NODE_ENV }, { headers: { "cache-control": "no-store" } });
}
