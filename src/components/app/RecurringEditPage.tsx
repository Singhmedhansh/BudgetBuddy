import { notFound } from "next/navigation";
import { z } from "zod";
import { RecurringForm } from "@/components/app/planning-forms";
import { EmptyState, PageHeader } from "@/components/app/ui";
import { toDecimalString } from "@/domain/money";
import { atLeast, requireSpace } from "@/server/context";
import { todayFor } from "@/server/planning";
import { listAccounts, listCategories } from "@/server/queries";

const WORDS = {
  bill: { title: "Edit bill", back: "/app/bills", categoryKind: "expense" },
  subscription: { title: "Edit subscription", back: "/app/subscriptions", categoryKind: "expense" },
  income: { title: "Edit expected income", back: "/app/income", categoryKind: "income" },
} as const;

/** One edit screen for a bill, a subscription or expected income. The three route files only say which. */
export async function RecurringEditPage({ kind, id }: { kind: keyof typeof WORDS; id: string }) {
  if (!z.string().uuid().safeParse(id).success) notFound();
  const w = WORDS[kind];
  const ctx = await requireSpace();
  const { data: item } = await ctx.supabase.from("recurring_items").select("*").eq("id", id).eq("space_id", ctx.space.id).eq("kind", kind).maybeSingle();
  if (!item) notFound();
  if (!atLeast(ctx.role, "editor")) {
    return (
      <>
        <PageHeader back={{ href: w.back }} title={w.title} />
        <EmptyState title="View-only access" body="Ask an admin for editor access to change this." />
      </>
    );
  }
  const [accounts, categories, { count: paid }] = await Promise.all([
    listAccounts(ctx),
    listCategories(ctx, w.categoryKind),
    ctx.supabase.from("recurring_payments").select("id", { count: "exact", head: true }).eq("item_id", id),
  ]);
  const values: Record<string, string> = {
    name: String(item.name),
    amount: toDecimalString(Number(item.amount), ctx.space.currency),
    frequency: String(item.frequency),
    firstDue: String(item.first_due),
    endsOn: item.ends_on ? String(item.ends_on) : "",
    accountId: item.account_id ? String(item.account_id) : "",
    categoryId: item.category_id ? String(item.category_id) : "",
    remindDays: String(item.remind_days ?? 3),
    notes: item.notes ? String(item.notes) : "",
    ...(item.auto_renews ? { autoRenews: "on" } : {}),
  };
  return (
    <div className="max-w-lg">
      <PageHeader back={{ href: w.back }} title={w.title} description="Changes apply from now on. Payments you already recorded stay as they are." />
      <RecurringForm
        kind={kind}
        currency={ctx.space.currency}
        accounts={accounts}
        categories={categories}
        today={todayFor(ctx)}
        edit={{ id, values, scheduleLocked: (paid ?? 0) > 0 }}
      />
    </div>
  );
}
