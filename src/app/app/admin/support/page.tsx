import type { Metadata } from "next";
import Link from "next/link";
import { formatDate, PageHeader } from "@/components/app/ui";
import { requirePlatformOwner } from "@/server/admin-context";
import { updateTicketStatus } from "./actions";

export const metadata: Metadata = { title: "Support tickets" };

const states = { open: "Open", in_progress: "In progress", resolved: "Resolved", all: "All" } as const;
const statuses = ["open", "in_progress", "resolved"] as const;
const pageSize = 20;

export default async function SupportQueue({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; saved?: string; error?: string; reference?: string }> }) {
  const { supabase, profile } = await requirePlatformOwner();
  const params = await searchParams;
  const reference = typeof params.reference === "string" ? params.reference.trim().toUpperCase().slice(0, 32) : "";
  const status = (["all", ...statuses] as const).find((value) => value === params.status) ?? (reference ? "all" : "open");
  const page = /^\d{1,5}$/.test(params.page ?? "") ? Math.max(1, Number(params.page)) : 1;
  const start = (page - 1) * pageSize;
  const href = (state: keyof typeof states, n = 1) => {
    const query = new URLSearchParams({ status: state });
    if (reference) query.set("reference", reference);
    if (n > 1) query.set("page", String(n));
    return `?${query}`;
  };
  let query = supabase.from("support_requests")
    .select("id,reference,email,topic,subject,message,attachment_path,status,created_at", { count: "exact" });
  if (status !== "all") query = query.eq("status", status);
  if (reference) query = query.eq("reference", reference);
  const { data: tickets, count, error } = await query.order("created_at", { ascending: false }).order("id").range(start, start + pageSize - 1);
  return (
    <>
      <PageHeader title="Support tickets" description="Review requests submitted through FinTrack’s contact form." />
      <form className="mb-4 flex flex-wrap items-end gap-3" role="search">
        <label className="grid gap-1 text-sm">Ticket reference
          <input name="reference" className="min-h-11 rounded-md border border-line-strong bg-surface px-3" defaultValue={reference} maxLength={32} />
        </label>
        <button className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-fg">Find ticket</button>
        {reference ? <Link href="/app/admin/support" className="py-3 text-sm text-primary">Clear search</Link> : null}
      </form>
      <nav aria-label="Ticket status" className="mb-5 flex flex-wrap gap-2">
        {([...statuses, "all"] as const).map((state) => (
          <Link key={state} href={href(state)} aria-current={state === status ? "page" : undefined} className={`rounded-full border px-4 py-2 text-sm ${state === status ? "border-primary bg-sage" : "border-line-strong"}`}>
            {states[state]}
          </Link>
        ))}
      </nav>
      {params.saved ? <p role="status" className="mb-4 text-pos-text">Ticket status saved.</p> : null}
      {params.error ? <p role="alert" className="mb-4 text-neg-text">Could not save the ticket status.</p> : null}
      {error ? <p role="alert" className="text-neg-text">Support tickets are unavailable.</p> : (
        <ul className="space-y-3">
          {tickets?.length ? tickets.map((ticket) => (
            <li key={ticket.id} id={`ticket-${ticket.id}`} className="rounded-xl border border-line bg-surface px-4">
              <details>
                <summary className="min-h-11 cursor-pointer break-words py-3">
                  <span className="font-semibold">{ticket.subject}</span>
                  <span className="ml-2 text-xs text-muted">{ticket.reference} · {ticket.topic} · {states[ticket.status as keyof typeof states]}</span>
                </summary>
                <div className="space-y-4 border-t border-line py-4 text-sm">
                  <p className="break-words text-muted">{ticket.email} · {formatDate(ticket.created_at, profile.timezone)}</p>
                  <p className="whitespace-pre-wrap break-words">{ticket.message}</p>
                  {ticket.attachment_path ? <a href={`/api/admin/support/${ticket.id}/attachment`} className="inline-block text-primary underline">Download attachment</a> : null}
                  <form action={updateTicketStatus} className="flex flex-wrap items-end gap-3">
                    <input type="hidden" name="id" value={ticket.id} />
                    <label className="grid gap-1">Status
                      <select name="status" defaultValue={ticket.status} className="min-h-11 rounded-md border border-line-strong bg-bg px-3">
                        {statuses.map((state) => <option key={state} value={state}>{states[state]}</option>)}
                      </select>
                    </label>
                    <button className="min-h-11 rounded-full bg-primary px-4 font-semibold text-primary-fg">Save status</button>
                  </form>
                </div>
              </details>
            </li>
          )) : <li className="text-sm text-muted">No {status === "all" ? "" : `${states[status].toLowerCase()} `}tickets on this page.</li>}
        </ul>
      )}
      {!error && (page > 1 || (count ?? 0) > start + pageSize) ? (
        <nav aria-label="Support ticket pages" className="mt-5 flex gap-4 text-sm">
          {page > 1 ? <Link href={href(status, page - 1)} className="text-primary underline">Previous</Link> : null}
          {(count ?? 0) > start + pageSize ? <Link href={href(status, page + 1)} className="text-primary underline">Next</Link> : null}
        </nav>
      ) : null}
    </>
  );
}
