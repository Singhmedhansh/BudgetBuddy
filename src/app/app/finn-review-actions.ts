"use server";

import { revalidatePath } from "next/cache";
import { requirePlatformOwner } from "@/server/admin-context";

/** Marks a thumbs-down answer as looked at. Only a reviewer can do it, and only on an answer the person marked down. */
export async function markReviewedAction(formData: FormData): Promise<void> {
  const { supabase } = await requirePlatformOwner();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  await supabase.rpc("admin_mark_finn_reviewed", { p_id: id });
  revalidatePath("/app/finn-review");
}
