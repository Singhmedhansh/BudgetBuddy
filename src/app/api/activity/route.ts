import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sameOrigin } from "@/server/payments/http";
import { captureProductEvent } from "@/server/posthog";

/** Records that the signed-in person used the app today, once per day, and sends one "active day" milestone for it. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const client = await createClient();
  if (!client) return new Response(null, { status: 503 });
  const { data, error } = await client.rpc("record_product_activity");
  if (error) return new Response(null, { status: 503 });
  if (data === true) {
    const { data: auth } = await client.auth.getUser();
    if (auth.user) captureProductEvent("active day", auth.user.id);
  }
  return new Response(null, { status: 204 });
}
