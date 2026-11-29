"use client";

import { useRef, type ReactNode } from "react";
import { reverseTransactionAction } from "@/app/app/actions";
import { SubmitButton } from "@/components/auth/fields";

/** "Reverse" on a transaction row. Nothing is posted until it is confirmed: a reversal cannot itself be reversed. */
export function ReverseButton({ id, name, date, opening, children }: { id: string; name: string; date: string; opening: boolean; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = `reverse-${id}`;
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="min-h-11 text-muted underline hover:text-fg sm:min-h-0" aria-haspopup="dialog" aria-label={`Reverse transaction ${name}`}>
        Reverse
      </button>
      <dialog ref={dialog} aria-labelledby={titleId} className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-6 text-left text-fg shadow-card backdrop:bg-black/50">
        <h2 id={titleId} className="text-base font-semibold">Reverse this transaction?</h2>
        <p className="mt-3 text-sm font-medium">{name} · {children} · {date}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          This adds an opposite entry with the same date that cancels it. Both stay in your history. A reversal can&rsquo;t be undone.
          {opening ? " This is the account's opening balance, so reversing it removes that amount from the account." : ""}
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button type="button" autoFocus onClick={() => dialog.current?.close()} className="min-h-11 rounded-full border border-line-strong px-5 text-sm font-medium hover:border-primary">
            Keep it
          </button>
          <form action={reverseTransactionAction}>
            <input type="hidden" name="id" value={id} />
            <SubmitButton compact pendingLabel="Reversing">Reverse transaction</SubmitButton>
          </form>
        </div>
      </dialog>
    </>
  );
}
