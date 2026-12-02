"use client";

import { Check, CircleAlert, Loader2, Pencil, Undo2 } from "lucide-react";
import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  confirmFinnAction,
  finnEditOptionsAction,
  undoFinnAction,
} from "@/app/app/assistant-actions";
import type { FinnAction } from "@/server/ai/visuals";

type Options = Awaited<ReturnType<typeof finnEditOptionsAction>>;
type State =
  | { kind: "idle" }
  | { kind: "editing" }
  | {
      kind: "done";
      message: string;
      transactionId?: string;
      /** A repeat confirm of an entry that was already saved: the only case that says "already saved". */
      duplicate?: boolean;
    }
  | { kind: "undone"; message: string }
  | { kind: "error"; message: string }
  | { kind: "cancelled" };

/**
 * When Finn drafts several entries at once, one button confirms them all. Each card still checks and saves on its own, so
 * a card that fails says why and the others are not affected. The count goes up on each press and every card still waiting
 * for its own Confirm saves when it changes.
 */
const ConfirmAllContext = createContext(0);

export function ConfirmAllGroup({
  count,
  children,
}: {
  count: number;
  children: ReactNode;
}) {
  const [pressed, setPressed] = useState(0);
  return (
    <ConfirmAllContext.Provider value={pressed}>
      {children}
      {count > 1 ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={pressed > 0}
            onClick={() => setPressed((n) => n + 1)}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg transition-all hover:-translate-y-px hover:bg-primary-hover disabled:opacity-60"
          >
            <Check size={14} aria-hidden />
            {pressed > 0 ? "Saving all\u2026" : `Confirm all ${count}`}
          </button>
          <span className="text-xs text-muted">
            Saves every entry above. You can still Undo each one.
          </span>
        </div>
      ) : null}
    </ConfirmAllContext.Provider>
  );
}

const dateLabel = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * What Finn proposes to do. Nothing is saved until Confirm is tapped, unless the person chose to have quick records saved
 * at once; then it is saved straight away and Undo is offered. Before saving, the amount, category, account and date can
 * be changed; the server checks every field again either way.
 */
export function ActionCard({ action: initial }: { action: FinnAction }) {
  const fieldId = useId();
  const [action, setAction] = useState<FinnAction>(initial);
  const [pending, start] = useTransition();
  // A card that was already saved (the chat was reopened or the page redrew) shows Saved, not a Confirm that would say "already saved".
  const [state, setState] = useState<State>(
    (initial.kind === "add_transaction" || initial.kind === "transfer") && initial.savedId
      ? {
          kind: "done",
          message: "Saved. It is now in your transactions.",
          transactionId: initial.savedId,
        }
      : { kind: "idle" },
  );
  const [options, setOptions] = useState<Options | null>(null);
  const autoStarted = useRef(false);
  const confirmAll = useContext(ConfirmAllContext);

  const save = (a: FinnAction) =>
    start(async () => {
      const r = await confirmFinnAction(a);
      setState(
        r.ok
          ? {
              kind: "done",
              message: r.message,
              transactionId: r.transactionId,
              duplicate: r.duplicate,
            }
          : { kind: "error", message: r.message },
      );
    });

  // "Confirm all" was pressed and this card is still waiting for its own Confirm.
  useEffect(() => {
    if (confirmAll > 0 && state.kind === "idle" && !pending) save(action);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmAll]);

  // Opted in to saving quick records at once: save on arrival, once.
  useEffect(() => {
    if (
      initial.kind === "add_transaction" &&
      initial.auto &&
      !autoStarted.current
    ) {
      autoStarted.current = true;
      save(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows: [string, string][] =
    action.kind === "add_transaction"
      ? [
          ["Amount", action.amountDisplay],
          ["Account", action.accountName],
          ["What", action.type === "expense" ? "Expense" : "Income"],
          ...(action.note
            ? ([["Note", action.note]] as [string, string][])
            : []),
          ["Category", action.categoryName],
          ["Date", dateLabel(action.date)],
          ...(action.merchant
            ? ([["Payee", action.merchant]] as [string, string][])
            : []),
        ]
      : action.kind === "transfer" ? [
          ["What", "Transfer"], ["Amount", action.amountDisplay], ["From", action.fromAccountName], ["To", action.toAccountName], ["Date", dateLabel(action.date)],
        ] : [
          ["What", "Budget limit"],
          ["Budget", action.budgetName],
          ["Category", action.categoryName],
          ["New limit", action.amountDisplay],
          ...(action.previousDisplay
            ? ([["Was", action.previousDisplay]] as [string, string][])
            : []),
        ];

  const startEditing = () => {
    if (action.kind === "set_budget_limit") return;
    setState({ kind: "editing" });
    if (!options)
      start(async () => setOptions(await finnEditOptionsAction(action.kind === "transfer" ? "expense" : action.type)));
  };

  const applyEdits = (form: FormData) => {
    if (action.kind === "set_budget_limit" || !options) return;
    const amount = Number(String(form.get("amount") ?? "").replace(/,/g, ""));
    const date = String(form.get("date") ?? action.date);
    if (action.kind === "transfer") {
      const from = options.accounts.find((a) => a.id === form.get("from"));
      const to = options.accounts.find((a) => a.id === form.get("to"));
      if (!Number.isFinite(amount) || amount <= 0 || !from || !to || from.id === to.id) { setState({ kind: "error", message: "Choose two different accounts and a valid amount." }); return; }
      setAction({ ...action, amount, amountDisplay: new Intl.NumberFormat(options.currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency: options.currency, maximumFractionDigits: 2 }).format(amount), date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : action.date, fromAccountId: from.id, fromAccountName: from.name, toAccountId: to.id, toAccountName: to.name });
      setState({ kind: "idle" });
      return;
    }
    const acct = options.accounts.find((a) => a.id === form.get("account"));
    const cat = options.categories.find((c) => c.id === form.get("category"));
    if (!Number.isFinite(amount) || amount <= 0) return;
    setAction({
      ...action,
      amount: Math.round(amount * 100) / 100,
      amountDisplay: new Intl.NumberFormat(options.currency === "INR" ? "en-IN" : "en-US", {
        style: "currency",
        currency: options.currency,
        maximumFractionDigits: 2,
      }).format(amount),
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : action.date,
      accountId: acct?.id ?? action.accountId,
      accountName: acct?.name ?? action.accountName,
      categoryId: cat?.id ?? action.categoryId,
      categoryName: cat?.name ?? action.categoryName,
      merchant: String(form.get("merchant") ?? "").trim() || null,
      note: String(form.get("note") ?? "").trim() || null,
    });
    setState({ kind: "idle" });
  };

  const field =
    "min-h-11 min-w-0 w-full rounded-lg border border-line bg-bg px-2.5 py-1.5 text-sm focus-visible:border-primary";

  return (
    <div className="finn-rise rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <p className="mb-3 text-sm font-semibold">
        {action.kind === "add_transaction"
          ? state.kind === "done" || (action.auto && state.kind === "idle")
            ? state.kind === "done" && state.duplicate
              ? "Already recorded"
              : "Recorded"
            : "Add this transaction?"
          : action.kind === "transfer" ? "Record this transfer?" : "Change this budget?"}
      </p>

      {state.kind === "editing" && action.kind === "transfer" ? (
        options ? <form action={applyEdits} className="grid grid-cols-[5rem_minmax(0,1fr)] sm:grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm">
          <label htmlFor={`${fieldId}-transfer-amount`}>Amount</label><input id={`${fieldId}-transfer-amount`} name="amount" inputMode="decimal" defaultValue={action.amount} className={field} required />
          <label htmlFor={`${fieldId}-transfer-from`}>From</label><select id={`${fieldId}-transfer-from`} name="from" defaultValue={action.fromAccountId} className={field}>{options.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <label htmlFor={`${fieldId}-transfer-to`}>To</label><select id={`${fieldId}-transfer-to`} name="to" defaultValue={action.toAccountId} className={field}>{options.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <label htmlFor={`${fieldId}-transfer-date`}>Date</label><input id={`${fieldId}-transfer-date`} name="date" type="date" max={todayIso()} defaultValue={action.date} className={field} />
          <div className="col-span-2 mt-2 flex gap-2"><button type="submit" className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg">Done</button><button type="button" onClick={() => setState({ kind: "idle" })} className="rounded-full border border-line-strong px-5 py-2 text-sm">Back</button></div>
        </form> : <p className="text-sm text-muted">Loading your accounts.</p>
      ) : state.kind === "editing" && action.kind === "add_transaction" ? (
        options ? (
          <form
            action={applyEdits}
            className="grid grid-cols-[5rem_minmax(0,1fr)] sm:grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm"
          >
            <label htmlFor={`${fieldId}-finn-amount`} className="text-muted">
              Amount
            </label>
            <input
              id={`${fieldId}-finn-amount`}
              name="amount"
              inputMode="decimal"
              defaultValue={String(action.amount)}
              className={`num ${field}`}
              required
            />
            <label htmlFor={`${fieldId}-finn-category`} className="text-muted">
              Category
            </label>
            <select
              id={`${fieldId}-finn-category`}
              name="category"
              defaultValue={action.categoryId}
              className={field}
            >
              {options.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <label htmlFor={`${fieldId}-finn-account`} className="text-muted">
              Account
            </label>
            <select
              id={`${fieldId}-finn-account`}
              name="account"
              defaultValue={action.accountId}
              className={field}
            >
              {options.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <label htmlFor={`${fieldId}-finn-date`} className="text-muted">
              Date
            </label>
            <input
              id={`${fieldId}-finn-date`}
              name="date"
              type="date"
              max={todayIso()}
              defaultValue={action.date}
              className={field}
            />
            <label htmlFor={`${fieldId}-finn-merchant`} className="text-muted">Payee</label>
            <input id={`${fieldId}-finn-merchant`} name="merchant" maxLength={80} defaultValue={action.merchant ?? ""} className={field} />
            <label htmlFor={`${fieldId}-finn-note`} className="text-muted">Note</label>
            <input id={`${fieldId}-finn-note`} name="note" maxLength={120} defaultValue={action.note ?? ""} className={field} />
            <div className="col-span-2 mt-2 flex flex-wrap gap-2">
              <button
                type="submit"
                className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg transition-all hover:-translate-y-px hover:bg-primary-hover"
              >
                Done
              </button>
              <button
                type="button"
                onClick={() => setState({ kind: "idle" })}
                className="rounded-full border border-line-strong px-5 py-2 text-sm font-medium hover:border-primary"
              >
                Back
              </button>
            </div>
          </form>
        ) : (
          <p className="inline-flex items-center gap-2 text-sm text-muted">
            <Loader2 size={14} className="animate-spin" aria-hidden />
            Loading your accounts and categories…
          </p>
        )
      ) : (
        <dl className="grid grid-cols-[5rem_minmax(0,1fr)] sm:grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="num font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {state.kind === "idle" &&
      !(action.kind === "add_transaction" && action.auto) ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => save(action)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg transition-all hover:-translate-y-px hover:bg-primary-hover disabled:opacity-60"
          >
            {pending ? (
              <Loader2 size={14} className="animate-spin" aria-hidden />
            ) : null}
            {pending ? "Saving…" : "Confirm"}
          </button>
          {action.kind === "add_transaction" || action.kind === "transfer" ? (
            <button
              type="button"
              disabled={pending}
              onClick={startEditing}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-strong px-4 py-2 text-sm font-medium hover:border-primary disabled:opacity-60"
            >
              <Pencil size={13} aria-hidden /> Edit account or details
            </button>
          ) : null}
          <button
            type="button"
            disabled={pending}
            onClick={() => setState({ kind: "cancelled" })}
            className="rounded-full border border-line-strong px-5 py-2 text-sm font-medium hover:border-primary disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      ) : state.kind === "idle" ? (
        <p className="mt-4 inline-flex items-center gap-2 text-sm text-muted">
          <Loader2 size={14} className="animate-spin" aria-hidden />
          Saving…
        </p>
      ) : state.kind === "done" ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p
            role="status"
            className="inline-flex items-center gap-2 text-sm font-medium text-pos-text"
          >
            <Check size={15} aria-hidden />
            {state.message}
          </p>
          {state.transactionId ? (
            <Link
              href={`/app/transactions/${state.transactionId}/edit`}
              className="text-xs font-medium text-primary underline-offset-2 hover:underline"
            >
              View entry
            </Link>
          ) : null}
          {state.transactionId && action.kind === "add_transaction" && action.type === "expense" ? (
            <Link href={`/app/analytics?range=custom&from=${action.date}&to=${action.date}`} className="text-xs font-medium text-primary underline-offset-2 hover:underline">
              See spending breakdown
            </Link>
          ) : null}
          {state.transactionId ? (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await undoFinnAction(state.transactionId!);
                  setState(
                    r.ok
                      ? { kind: "undone", message: r.message }
                      : { kind: "error", message: r.message },
                  );
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-3.5 py-1.5 text-xs font-medium hover:border-primary disabled:opacity-60"
            >
              {pending ? (
                <Loader2 size={12} className="animate-spin" aria-hidden />
              ) : (
                <Undo2 size={12} aria-hidden />
              )}
              Undo
            </button>
          ) : null}
        </div>
      ) : state.kind === "undone" ? (
        <p role="status" className="mt-4 text-sm text-muted">
          {state.message}
        </p>
      ) : state.kind === "error" ? (
        <div className="mt-4"><p
          role="alert"
          className="inline-flex items-center gap-2 text-sm font-medium text-neg-text"
        >
          <CircleAlert size={15} aria-hidden />
          {state.message}
        </p>{action.kind === "transfer" ? <button type="button" onClick={() => setState({ kind: "editing" })} className="ml-3 rounded-full border border-line-strong px-3 py-1 text-sm">Edit transfer</button> : null}</div>
      ) : state.kind === "cancelled" ? (
        <p className="mt-4 text-sm text-muted">Cancelled. Nothing was saved.</p>
      ) : null}
    </div>
  );
}
