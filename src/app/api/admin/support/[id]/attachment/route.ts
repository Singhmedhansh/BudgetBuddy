import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isPlatformOwner } from "@/server/platform-owner";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = { "Cache-Control": "private, no-store" };
  const missing = () => new Response(null, { status: 404, headers });
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return missing();
  const supabase = await createClient();
  if (!supabase) return missing();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !isPlatformOwner(user)) return missing();
  const { data: ticket } = await supabase.from("support_requests").select("attachment_path").eq("id", id.data).maybeSingle();
  if (!ticket?.attachment_path) return missing();
  const { data: file } = await supabase.storage.from("budgetbuddy-support").download(ticket.attachment_path);
  if (!file) return missing();
  const filename = ticket.attachment_path.split("/").at(-1)?.replace(/[^a-zA-Z0-9._-]/g, "_") || "attachment";
  return new Response(file.stream(), { headers: {
    ...headers,
    "Content-Type": "application/octet-stream",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "X-Content-Type-Options": "nosniff",
  } });
}
