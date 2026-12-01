import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sameOrigin } from "@/server/payments/http";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const client = await createClient();
  if (!client) return new Response(null, { status: 503 });
  const { error } = await client.rpc("record_product_activity");
  return new Response(null, { status: error ? 503 : 204 });
}
