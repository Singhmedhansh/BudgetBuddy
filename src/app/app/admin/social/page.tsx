import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/ui";
import { siteOrigin } from "@/config/site-origin";
import { requirePlatformOwner } from "@/server/admin-context";
import { saveSocialPost } from "./actions";

export const metadata: Metadata = { title: "Social content" };

type Post = {
  id: string;
  channel: "instagram" | "x";
  title: string;
  caption: string;
  status: "draft" | "approved" | "published";
  published_url: string | null;
  impressions: number | null;
  engagements: number | null;
  link_clicks: number | null;
};

const input = "mt-1 min-h-11 w-full rounded-md border border-line-strong bg-bg px-3 py-2";
const channelLabel = { instagram: "Instagram", x: "X" } as const;
const fields = [["impressions", "Impressions"], ["engagements", "Engagements"], ["link_clicks", "Link clicks"]] as const;
const pageSize = 25;

function PostForm({ post }: { post?: Post }) {
  return (
    <form action={saveSocialPost} className="grid gap-3 text-sm sm:grid-cols-2">
      {post ? <input type="hidden" name="id" value={post.id} /> : null}
      <label>Title<input name="title" className={input} defaultValue={post?.title} maxLength={100} required /></label>
      <label>Channel<select name="channel" className={input} defaultValue={post?.channel ?? "instagram"}><option value="instagram">Instagram</option><option value="x">X</option></select></label>
      <label className="sm:col-span-2">Caption or script<textarea name="caption" className={input} rows={4} maxLength={3000} defaultValue={post?.caption} /></label>
      <label>Status<select name="status" className={input} defaultValue={post?.status ?? "draft"}><option value="draft">Draft</option><option value="approved">Approved</option><option value="published">Published</option></select></label>
      <label>Published post URL<input name="published_url" type="url" className={input} defaultValue={post?.published_url ?? ""} maxLength={500} /></label>
      <div className="grid grid-cols-3 gap-2 sm:col-span-2">
        {fields.map(([name, label]) => <label key={name}>{label}<input name={name} type="number" min={0} max={2_147_483_647} step={1} className={input} defaultValue={post?.[name] ?? ""} /></label>)}
      </div>
      <div><button className="min-h-11 rounded-full bg-primary px-5 font-semibold text-primary-fg">{post ? "Save changes" : "Add to queue"}</button></div>
    </form>
  );
}

export default async function SocialPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; page?: string }> }) {
  const { supabase } = await requirePlatformOwner();
  const params = await searchParams;
  const page = /^\d{1,5}$/.test(params.page ?? "") ? Math.max(Number(params.page), 1) : 1;
  const start = (page - 1) * pageSize;
  const { data, count, error } = await supabase.from("social_posts")
    .select("id,channel,title,caption,status,published_url,impressions,engagements,link_clicks", { count: "exact" })
    .order("created_at", { ascending: false }).order("id").range(start, start + pageSize - 1);
  const posts = (data ?? []) as Post[];
  const { data: attribution } = posts.length ? await supabase.rpc("admin_campaign_counts", {
    p_post_ids: posts.map((post) => post.id),
  }) : { data: [] };
  const campaignCounts = new Map(((attribution ?? []) as { post_id: string; signups: number; activated: number }[]).map((row) => [row.post_id, row]));
  return (
    <>
      <PageHeader title="Social content" description="Plan Instagram and X posts, review drafts, and record results after publishing." />
      {params.saved ? <p role="status" className="mb-4 text-pos-text">Post saved.</p> : null}
      {params.error ? <p role="alert" className="mb-4 text-neg-text">{params.error === "url" ? "Enter a post URL for the selected channel before marking it published." : "Could not save the post. Check the fields and try again."}</p> : null}
      {error ? <p role="alert" className="text-neg-text">The content queue is unavailable.</p> : (
        <>
          <details className="mb-6 rounded-xl border border-line bg-surface p-4">
            <summary className="cursor-pointer font-semibold">Add a draft</summary>
            <div className="mt-4"><PostForm /></div>
          </details>
          <p className="mb-4 text-sm text-muted">Enter results from the platform dashboards and leave unknown figures blank. Campaign links attribute verified email signups and onboarding. Google and phone signups are untracked.</p>
          <div className="space-y-4">
            {posts.map((post) => {
              const campaign = new URL("/signup", siteOrigin());
              campaign.search = new URLSearchParams({ utm_source: post.channel, utm_medium: "social", utm_campaign: "fintrack_launch", utm_content: post.id }).toString();
              const counts = campaignCounts.get(post.id);
              return (
                <article key={post.id} id={`post-${post.id}`} className="rounded-xl border border-line bg-surface p-4">
                  <h2 className="break-words font-semibold">{post.title}</h2>
                  <p className="mt-1 text-sm text-muted">{channelLabel[post.channel]} · {post.status}</p>
                  <dl className="mt-2 flex flex-wrap gap-4 text-sm">
                    {[...fields.map(([key, label]) => [label, post[key]] as const), ["Verified signups", counts?.signups], ["Finished onboarding", counts?.activated]].map(([label, value]) => (
                      <div key={label}><dt className="text-muted">{label}</dt><dd>{value ?? "Unavailable"}</dd></div>
                    ))}
                  </dl>
                  {post.published_url ? <a href={post.published_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-primary underline">View published post</a> : null}
                  <label className="mt-3 block text-sm">Campaign link<input className={input} value={campaign.toString()} readOnly /></label>
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-medium">Edit post and metrics</summary>
                    <div className="mt-3"><PostForm post={post} /></div>
                  </details>
                </article>
              );
            })}
            {posts.length === 0 ? <p className="text-sm text-muted">No posts on this page.</p> : null}
          </div>
          {page > 1 || (count ?? 0) > start + pageSize ? (
            <nav aria-label="Content queue pages" className="mt-5 flex gap-4 text-sm">
              {page > 1 ? <Link href={`?page=${page - 1}`} className="text-primary underline">Previous</Link> : null}
              {(count ?? 0) > start + pageSize ? <Link href={`?page=${page + 1}`} className="text-primary underline">Next</Link> : null}
            </nav>
          ) : null}
        </>
      )}
    </>
  );
}
