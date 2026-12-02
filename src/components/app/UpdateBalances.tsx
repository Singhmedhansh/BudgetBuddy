"use client";

import { useActionState, useState } from "react";
import { updateBalancesAction, type BalanceState } from "@/app/app/balance-actions";
import { Field, FormMessage, SubmitButton } from "@/components/auth/fields";

export interface BalanceRow {
  id: string;
  name: string;
  /** The balance FinTrack shows now, already formatted. */
  current: string;
  /** A card or loan: the box takes the amount owed. */
  owed: boolean;
}

/** The dashboard's place to set what every account really holds. Closed until asked for. */
export function UpdateBalances({ accounts, defaultOpen = false }: { accounts: BalanceRow[]; defaultOpen?: boolean }) {
  const [s, action] = useActionState<BalanceState | undefined, FormData>(updateBalancesAction, undefined);
  const [key, setKey] = useState("");

  return (
    <details className="mt-4 rounded-2xl border border-line bg-surface p-5 sm:p-6" id="update-balances" open={s || defaultOpen ? true : undefined}>
      <summary className="cursor-pointer font-semibold">Update account balances</summary>
      <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-muted">
        Type what each account holds right now. The difference is recorded as a balance correction, not as spending or
        income. Leave a box empty to keep that account as it is.
      </p>
      <form action={action} className="mt-4 space-y-4" noValidate onChange={() => setKey(crypto.randomUUID())}>
        <FormMessage error={s?.error} notice={s?.notice} />
        <input type="hidden" name="key" value={key} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((a) => (
            <Field
              key={a.id}
              label={a.owed ? `${a.name} (amount you owe)` : a.name}
              name={`balance_${a.id}`}
              defaultValue={s?.values?.[a.id]}
              error={s?.fieldErrors?.[a.id]}
              hint={`Shown now: ${a.current}`}
              autoComplete="off"
            />
          ))}
        </div>
        <SubmitButton compact pendingLabel="Saving">
          Save balances
        </SubmitButton>
      </form>
    </details>
  );
}
