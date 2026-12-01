"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePlatformOwner } from "@/server/admin-context";

const metric = z.string().trim().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().max(2_147_483_647)).or(z.literal("").transform(() => null));
const post = z.object({
  id: z.string().uuid().optional(),
  channel: z.enum(["instagram", "x"]),
  title: z.string().trim().min(1).max(100),
  caption: z.string().trim().max(3000),
  status: z.enum(["draft", "approved", "published"]),
  published_url: z.string().trim().max(500),
  impressions: metric,
  engagements: metric,
  link_clicks: metric,
});
const path = "/app/admin/social";

export async function saveSocialPost(form: FormData) {
  const { supabase } = await requirePlatformOwner();
  const parsed = post.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect(`${path}?error=fields`);
  const { id, published_url, ...fields } = parsed.data;
  const urlPattern = fields.channel === "instagram"
    ? /^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel)\/[A-Za-z0-9_-]+\/?$/
    : /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]+\/status\/[0-9]+\/?$/;
  if ((published_url && !urlPattern.test(published_url)) || (!published_url && fields.status === "published")) redirect(`${path}?error=url`);
  const values = { ...fields, published_url: published_url || null };
  const table = supabase.from("social_posts");
  const { data, error } = await (id ? table.update(values).eq("id", id) : table.insert(values)).select("id").single();
  if (error || !data) redirect(`${path}?error=save`);
  revalidatePath(path);
  redirect(`${path}?saved=1#post-${data.id}`);
}
