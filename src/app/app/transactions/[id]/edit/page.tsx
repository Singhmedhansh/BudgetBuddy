import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EmptyState, PageHeader } from "@/components/app/ui";
import { EditDetailsForm } from "@/components/app/txn-forms";
import { atLeast, requireSpace } from "@/server/context";
import { TransactionForm } from "@/components/app/forms";
import { toDecimalString } from "@/domain/money";
import { localDate } from "@/domain/period";
import { listAccounts, listCategories } from "@/server/queries";

export const metadata: Metadata = { title: "Edit transaction details" };

export default async function EditTransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const ctx = await requireSpace();
  const back = { href: "/app/transactions" };
  const { data: t } = await ctx.supabase.from("transactions").select("id,merchant,description,notes,type,status,amount,currency,occurred_at,reversal_of,refund_of,ledger_entries(account_id,category_id,amount)").eq("space_id", ctx.space.id).eq("id", id).maybeSingle();
  if (!t) notFound();
  if (!atLeast(ctx.role, "editor")) {
    return (
      <>
        <PageHeader back={back} title="Edit details" />
        <EmptyState title="View-only access" body="Ask an admin for editor access to change transaction details." />
      </>
    );
  }
  const type = t.type;
  if ((type === "expense" || type === "income" || type === "transfer") && t.status === "posted" && !t.reversal_of && !t.refund_of && t.currency === ctx.space.currency) {
    const [accounts, expenseCategories, incomeCategories, reversal] = await Promise.all([
      listAccounts(ctx),
      listCategories(ctx, "expense"),
      listCategories(ctx, "income"),
      ctx.supabase.from("transactions").select("id").eq("space_id", ctx.space.id).eq("reversal_of", id).maybeSingle(),
    ]);
    const entries = (t.ledger_entries ?? []) as { account_id: string | null; category_id: string | null; amount: number }[];
    const day = (date: Date) => {
      const { year, month, day } = localDate(date, ctx.profile.timezone);
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    };
    if (!reversal.error && !reversal.data && entries.length === 2) return (
      <div className="max-w-lg space-y-6">
        <PageHeader back={back} title="Edit transaction" description="Change the ledger fields below. Saving adds a reversal and a corrected entry together, preserving the original in your history." />
        <TransactionForm accounts={accounts} expenseCategories={expenseCategories} incomeCategories={incomeCategories}
          today={day(new Date())} correction={{ id, type, values: {
            amount: toDecimalString(Number(t.amount), ctx.space.currency),
            date: day(new Date(String(t.occurred_at))),
            accountId: entries.find((e) => e.account_id && (type !== "transfer" || e.amount < 0))?.account_id ?? "",
            toAccountId: entries.find((e) => e.account_id && e.amount > 0)?.account_id ?? "",
            categoryId: entries.find((e) => e.category_id)?.category_id ?? "",
            merchant: String(t.merchant ?? ""),
            description: String(t.description ?? ""),
          } }} />
        <details>
          <summary className="mb-3 cursor-pointer text-sm font-medium">Edit merchant, description or notes only</summary>
          <EditDetailsForm id={id} merchant={String(t.merchant ?? "")} description={String(t.description ?? "")} notes={String(t.notes ?? "")} />
        </details>
      </div>
    );
  }
  return (
    <div className="max-w-lg">
      <PageHeader back={back} title="Edit details" description="You can correct the merchant, description and notes. The amount, date, account and category are part of the ledger and are never edited: reverse the transaction and enter it again instead." />
      <EditDetailsForm id={id} merchant={(t.merchant as string | null) ?? ""} description={(t.description as string | null) ?? ""} notes={(t.notes as string | null) ?? ""} />
    </div>
  );
}
