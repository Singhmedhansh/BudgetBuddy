"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { balanceUpdates } from "@/domain/balance-update";
import { adjustmentPosting } from "@/domain/ledger";
import { requireSpace } from "@/server/context";
import { persistPosting } from "@/server/ledger-write";
import { listAccounts } from "@/server/queries";
import { isLiability } from "@/server/types";

export interface BalanceState {
  error?: string;
  notice?: string;
  fieldErrors?: Record<string, string>;
  /** What was typed, echoed back when something was refused. */
  values?: Record<string, string>;
}

/**
 * "My accounts really hold this much now." For each account the person typed a figure for, the difference from what
 * FinTrack shows is recorded as an adjustment. Accounts left empty are not touched.
 */
export async function updateBalancesAction(_: BalanceState | undefined, form: FormData): Promise<BalanceState> {
  const ctx = await requireSpace();
  const accounts = await listAccounts(ctx);
  const values: Record<string, string> = {};
  for (const a of accounts) values[a.id] = String(form.get(`balance_${a.id}`) ?? "").slice(0, 30);

  // Read the balances here and check for an error: a failed read must never look like a balance of zero.
  const { data: balances, error: readError } = await ctx.supabase
    .from("account_balances")
    .select("account_id,ledger_balance")
    .eq("space_id", ctx.space.id);
  if (readError) return { error: "Your balances could not be read, so nothing was changed. Please try again.", values };
  const now = new Map((balances ?? []).map((b) => [b.account_id as string, Number(b.ledger_balance)]));

  const { changes, errors, entered } = balanceUpdates(
    accounts.map((a) => ({ id: a.id, liability: isLiability(a.type), ledgerBalance: now.get(a.id) ?? 0, currency: a.currency })),
    values,
  );
  if (Object.keys(errors).length) return { fieldErrors: errors, values };
  if (!entered) return { error: "Enter a new balance for at least one account." };
  if (!changes.length) return { notice: "Those balances already match, so nothing was changed." };

  const { data: equity } = await ctx.supabase
    .from("categories")
    .select("id")
    .eq("space_id", ctx.space.id)
    .eq("kind", "equity")
    .eq("name", "Opening balance")
    .maybeSingle();
  if (!equity) return { error: "The balance category is missing, so nothing was changed.", values };

  // One key per set of typed figures, so a double submit cannot record the same correction twice.
  const key = z.string().uuid().safeParse(form.get("key"));
  const done: string[] = [];
  for (const change of changes) {
    const account = accounts.find((a) => a.id === change.accountId)!;
    const res = await persistPosting(ctx.supabase, {
      spaceId: ctx.space.id,
      posting: adjustmentPosting({
        id: "balance-update",
        occurredAt: new Date(),
        amount: change.amount,
        accountId: account.id,
        equityId: equity.id as string,
      }),
      currency: ctx.space.currency,
      accountIds: new Set([account.id]),
      description: "Balance update",
      clientKey: key.success ? `balance:${key.data}:${account.id}` : undefined,
    });
    if (res.error) {
      revalidatePath("/app", "layout");
      const before = done.length ? ` Updated before that: ${done.join(", ")}.` : "";
      return { error: `${account.name} was not updated: ${res.error}${before}`, values };
    }
    done.push(account.name);
  }
  revalidatePath("/app", "layout");
  return { notice: `Updated ${done.join(", ")}.` };
}
