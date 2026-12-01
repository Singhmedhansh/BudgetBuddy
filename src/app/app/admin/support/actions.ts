"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePlatformOwner } from "@/server/admin-context";

export async function updateTicketStatus(form: FormData) {
  const { supabase } = await requirePlatformOwner();
  const parsed = z.object({
    id: z.uuid(),
    status: z.enum(["open", "in_progress", "resolved"]),
  }).safeParse(Object.fromEntries(form));
  const path = "/app/admin/support";
  if (!parsed.success) redirect(`${path}?error=1`);
  const { data, error } = await supabase.from("support_requests")
    .update({ status: parsed.data.status }).eq("id", parsed.data.id).select("id").maybeSingle();
  if (error || !data) redirect(`${path}?error=1`);
  revalidatePath(path);
  redirect(`${path}?status=${parsed.data.status}&saved=1#ticket-${parsed.data.id}`);
}
