import type { Metadata } from "next";
import Link from "next/link";
import { formatDate, PageHeader } from "@/components/app/ui";
import { requirePlatformOwner } from "@/server/admin-context";

export const metadata: Metadata = { title: "Audit log" };
const pageSize = 25;
const labels: Record<string, string> = {
  "support.status_changed": "Support status changed",
  "social.created": "Social post created",
  "social.updated": "Social post updated",
  "finn.reviewed": "Finn answer marked reviewed",
};

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { supabase, profile, user } = await requirePlatformOwner();
  const params = await searchParams;
  const page = /^\d{1,5}$/.test(params.page ?? "") ? Math.max(1, Number(params.page)) : 1;
  const start = (page - 1) * pageSize;
  const { data: events, count, error } = await supabase.from("admin_audit_events")
    .select("id,actor_id,action,resource_id,previous_status,new_status,created_at", { count: "exact" })
    .order("id", { ascending: false }).range(start, start + pageSize - 1);
  return (
    <>
      <PageHeader title="Audit log" description="Recorded changes to support tickets, social posts and Finn reviews." />
      {error ? <p role="alert" className="text-neg-text">Audit events are unavailable.</p> : events?.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {events.map((event) => (
            <li key={event.id} className="grid gap-1 break-words p-4 text-sm sm:grid-cols-[1fr_auto]">
              <div>
                <p className="font-semibold">{labels[event.action] ?? event.action}</p>
                <p className="text-muted">{event.resource_id}{event.previous_status && event.new_status ? ` · ${event.previous_status} → ${event.new_status}` : event.new_status ? ` · ${event.new_status}` : ""}</p>
              </div>
              <p className="text-muted">{event.actor_id === user.id ? "Owner" : event.actor_id ? "Account" : "System or deleted account"} · {formatDate(event.created_at, profile.timezone)}</p>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No audit events on this page.</p>}
      {!error && (page > 1 || (count ?? 0) > start + pageSize) ? (
        <nav aria-label="Audit log pages" className="mt-4 flex gap-4 text-sm">
          {page > 1 ? <Link href={`?page=${page - 1}`} className="text-primary underline">Previous</Link> : null}
          {(count ?? 0) > start + pageSize ? <Link href={`?page=${page + 1}`} className="text-primary underline">Next</Link> : null}
        </nav>
      ) : null}
    </>
  );
}
