"use client";

import { LARGE_TRANSACTION_AMOUNT } from "@/domain/money";

import { DateField } from "@/components/ui/DateField";
import { Select } from "@/components/ui/Select";
import Link from "next/link";
import { useActionState, useState, useSyncExternalStore } from "react";
import {
  createAccountAction,
  createBudgetAction,
  createFirstAccountAction,
  createTransactionAction,
  saveProfileStep,
  type ActionState,
} from "@/app/app/actions";
import { renameAccountAction, updateBudgetAction } from "@/app/app/manage-actions";
import { Field, FormMessage, SubmitButton } from "@/components/auth/fields";
import { CURRENCIES, COMMON_TIMEZONES, currencyForCountry, suggestedTimezone, TIMEZONE_COUNTRY } from "@/config/categories";
import { COUNTRIES } from "@/config/profile-options";
import { ACCOUNT_TYPE_LABEL, LIABILITY_TYPES, type AccountType } from "@/server/types";
import { ChoiceGroup, SelectField } from "./controls";

type Act = (prev: ActionState | undefined, form: FormData) => Promise<ActionState>;
const useAct = (a: Act) => useActionState<ActionState | undefined, FormData>(a, undefined);

const subscribeToBrowserDefaults = () => () => {};
const browserLocale = () => navigator.language;
const browserTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const noBrowserDefault = () => "";

export function ProfileStepForm({ defaults }: { defaults: { currency: string; timezone: string; country?: string | null } }) {
  const [s, action] = useAct(saveProfileStep);
  const locale = useSyncExternalStore(subscribeToBrowserDefaults, browserLocale, noBrowserDefault);
  const timezone = useSyncExternalStore(subscribeToBrowserDefaults, browserTimezone, noBrowserDefault);
  const browserCountry = locale.split("-").slice(1).find((part) => /^[A-Z]{2}$/.test(part));
  const detectedTimezone = suggestedTimezone(timezone);
  // The browser's own region wins, then the country its time zone points to; India only when neither says anything.
  const country =
    defaults.country ??
    (detectedTimezone === "Asia/Kolkata"
      ? "IN"
      : COUNTRIES.find((entry) => entry.code === browserCountry)?.code ?? (detectedTimezone ? TIMEZONE_COUNTRY[detectedTimezone] : undefined) ?? "IN");
  const suggestedCurrency = currencyForCountry(country) ?? defaults.currency;
  const fe = s?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-6" noValidate>
      <FormMessage error={s?.error} />
      <ChoiceGroup
        legend="Which describes you best?"
        name="persona"
        defaultValue={s?.values?.persona}
        error={fe.persona}
        options={[
          { value: "student", label: "Student", description: "An allowance or stipend, food, transport and college costs." },
          { value: "professional", label: "Working professional", description: "Salary, rent, loan payments, cards and subscriptions." },
          { value: "household", label: "Couple or family", description: "Shared bills and goals for a household." },
          { value: "other", label: "Something else", description: "Start with general categories." },
        ]}
      />
      <p className="-mt-3 text-xs text-muted">This only picks your starting categories. You can change them any time and nothing is locked.</p>
      <SelectField label="Country" name="country" defaultValue={s?.values?.country ?? country} options={COUNTRIES.map((entry) => ({ value: entry.code, label: entry.name }))} error={fe.country} />
      <SelectField label="Currency" name="currency" defaultValue={s?.values?.currency ?? (defaults.country ? defaults.currency : suggestedCurrency)} options={CURRENCIES.map((c) => ({ value: c.code, label: c.label }))} error={fe.currency} />
      <SelectField label="Timezone" name="timezone" defaultValue={s?.values?.timezone ?? detectedTimezone ?? defaults.timezone} options={COMMON_TIMEZONES.map((z) => ({ value: z, label: z.replaceAll("_", " ") }))} error={fe.timezone} />
      <SubmitButton pendingLabel="Saving">Continue</SubmitButton>
    </form>
  );
}

const ASSET_TYPES: AccountType[] = ["savings", "current", "cash", "wallet", "investment", "other_asset"];

export function AccountForm({ mode, currency, cancelHref }: { mode: "onboarding" | "page"; currency: string; cancelHref?: string }) {
  const [s, action] = useAct(mode === "onboarding" ? createFirstAccountAction : createAccountAction);
  const [type, setType] = useState<string>("");
  const fe = s?.fieldErrors ?? {};
  const owed = LIABILITY_TYPES.includes(type as AccountType);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage error={s?.error} />
      <Field label="Account name" name="name" defaultValue={s?.values?.name} error={fe.name} hint="For example, Everyday checking or Emergency savings." />
      {mode === "page" ? <div>
        <label className="mb-1.5 block text-sm font-medium" htmlFor="acct-type">
          Account type
        </label>
        <Select
          id="acct-type"
          name="type"
          label="Account type"
          value={type}
          onChange={setType}
          invalid={Boolean(fe.type)}
          placeholder="Choose a type"
          options={[
            ...ASSET_TYPES.map((t) => ({ value: t, label: ACCOUNT_TYPE_LABEL[t], group: "Money you hold" })),
            ...LIABILITY_TYPES.map((t) => ({ value: t, label: ACCOUNT_TYPE_LABEL[t], group: "Money you owe" })),
          ]}
        />
        {fe.type ? <p className="mt-1.5 text-sm text-neg-text">{fe.type}</p> : null}
      </div> : null}
      <Field
        label={owed ? `Amount you owe now (${currency})` : `Current balance (${currency})`}
        name="opening"
        defaultValue={s?.values?.opening}
        error={fe.opening}
        hint="Enter today’s amount, including zero, or leave it blank to start from transaction history."
      />
      <p className="rounded-xl border border-line bg-sunken px-4 py-3 text-xs leading-relaxed text-muted">Your account name and balance are stored in Supabase, where the database is encrypted at rest.</p>
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <SubmitButton pendingLabel="Saving">Add account</SubmitButton>
        </div>
        {cancelHref ? (
          <Link href={cancelHref} className="text-sm text-muted hover:text-fg">
            Cancel
          </Link>
        ) : null}
      </div>
    </form>
  );
}

export function TransactionForm({
  accounts,
  expenseCategories,
  incomeCategories,
  today,
  correction,
}: {
  accounts: { id: string; name: string }[];
  expenseCategories: { id: string; name: string }[];
  incomeCategories: { id: string; name: string }[];
  today: string;
  correction?: { id: string; type: "expense" | "income" | "transfer"; values: Record<string, string> };
}) {
  const [s, action] = useAct(createTransactionAction);
  const [type, setType] = useState<"expense" | "income" | "transfer">(correction?.type ?? "expense");
  // One key per opened form: submitting twice (double click, retry) saves the transaction once.
  const [clientKey] = useState(() => crypto.randomUUID());
  const fe = s?.fieldErrors ?? {};
  const cats = type === "income" ? incomeCategories : expenseCategories;
  const value = (key: string) => s?.values?.[key] ?? correction?.values[key];
  const [enteredAmount, setEnteredAmount] = useState(correction?.values.amount ?? "");
  const largeAmount = Number(enteredAmount.replace(/,/g, "")) >= LARGE_TRANSACTION_AMOUNT;
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="clientKey" value={clientKey} suppressHydrationWarning readOnly />
      {correction && <input type="hidden" name="replaceId" value={correction.id} />}
      <FormMessage error={s?.error} />
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Type</legend>
        <div className="inline-flex rounded-md border border-line-strong bg-surface p-0.5">
          {(correction ? [correction.type] : (["expense", "income", "transfer"] as const)).map((t) => (
            <label key={t} className={`cursor-pointer rounded-[5px] px-4 py-1.5 text-sm capitalize has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)] ${type === t ? "bg-sage font-semibold" : "text-muted"}`}>
              <input type="radio" name="type" value={t} checked={type === t} onChange={() => setType(t)} className="sr-only" />
              {t}
            </label>
          ))}
        </div>
        {fe.type ? <p className="mt-1.5 text-sm text-neg-text">{fe.type}</p> : null}
      </fieldset>
      <Field label="Amount" name="amount" defaultValue={value("amount")} error={fe.amount} autoComplete="off" onChange={(event) => setEnteredAmount(event.target.value)} />
      {largeAmount && <p role="status" className="text-sm text-warn-text">This is a large amount. Check the digits, currency and decimal point before saving.</p>}
      <SelectField label={type === "transfer" ? "From account" : "Account"} name="accountId" defaultValue={value("accountId")} placeholder="Choose an account" options={accounts.map((a) => ({ value: a.id, label: a.name }))} error={fe.accountId} />
      {type === "transfer" ? (
        <SelectField label="To account" name="toAccountId" defaultValue={value("toAccountId")} placeholder="Choose an account" options={accounts.map((a) => ({ value: a.id, label: a.name }))} error={fe.toAccountId} />
      ) : (
        <div>
          <SelectField key={type} label={type === "income" ? "Income source" : "Category"} name="categoryId" defaultValue={value("categoryId")} placeholder="Choose one" options={cats.map((c) => ({ value: c.id, label: c.name }))} error={fe.categoryId} />
          <p className="mt-1.5 text-xs text-muted">Not listed? <Link href="/app/settings/categories" target="_blank" className="text-primary underline">Add a category</Link> in a new tab, then reload this page.</p>
        </div>
      )}
      {type !== "transfer" ? <Field label="Merchant or payer (optional)" name="merchant" defaultValue={value("merchant")} error={fe.merchant} /> : null}
      <div>
        <label htmlFor="txn-date" className="mb-1.5 block text-sm font-medium">
          Date
        </label>
        <DateField id="txn-date" name="date" label="Date" defaultValue={value("date") ?? today} max={today} invalid={Boolean(fe.date)} />
        {fe.date ? <p className="mt-1.5 text-sm text-neg-text">{fe.date}</p> : null}
      </div>
      <Field label="Note (optional)" name="description" defaultValue={value("description")} error={fe.description} />
      {type === "transfer" ? <p className="text-xs text-muted">A transfer between your own accounts is not income or spending.</p> : null}
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <SubmitButton pendingLabel="Saving">{correction ? "Reverse and replace" : "Save transaction"}</SubmitButton>
        </div>
        <Link href="/app/transactions" className="text-sm text-muted hover:text-fg">
          Cancel
        </Link>
      </div>
    </form>
  );
}

export interface BudgetInitial {
  id: string;
  name: string;
  warnAt: string;
  rollover: boolean;
  allocations: Record<string, string>;
}

export function BudgetForm({ categories, currency, initial }: { categories: { id: string; name: string }[]; currency: string; initial?: BudgetInitial }) {
  const [s, action] = useActionState<ActionState | undefined, FormData>(initial ? (updateBudgetAction as unknown as Act) : createBudgetAction, undefined);
  const fe = s?.fieldErrors ?? {};
  const val = (k: string, fallback?: string) => s?.values?.[k] ?? fallback;
  return (
    <form action={action} className="space-y-6" noValidate>
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <FormMessage error={s?.error} />
      <Field label="Budget name" name="name" error={fe.name} defaultValue={val("name", initial?.name ?? "Monthly budget")} />
      <fieldset>
        <legend className="text-sm font-medium">Monthly limit per category ({currency})</legend>
        <p className="mb-3 mt-1 text-xs text-muted">Leave a category blank to not budget it.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {categories.map((c) => (
            <Field key={c.id} label={c.name} name={`alloc_${c.id}`} defaultValue={val(`alloc_${c.id}`, initial?.allocations[c.id])} error={fe[`alloc_${c.id}`]} autoComplete="off" />
          ))}
        </div>
      </fieldset>
      <Field label="Warn me when spending reaches (% of a limit)" name="warnAt" defaultValue={val("warnAt", initial?.warnAt ?? "80")} error={fe.warnAt} />
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="rollover" defaultChecked={s ? s.values?.rollover === "on" : (initial?.rollover ?? false)} className="mt-1 accent-[var(--primary)]" />
        <span>
          Carry unspent amounts into next month
          <span className="block text-xs text-muted">Only what you did not spend carries over. Overspending does not reduce next month.</span>
        </span>
      </label>
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <SubmitButton pendingLabel="Saving">{initial ? "Save changes" : "Create budget"}</SubmitButton>
        </div>
        <Link href="/app/budgets" className="text-sm text-muted hover:text-fg">
          Cancel
        </Link>
      </div>
    </form>
  );
}

export function RenameAccountForm({ id, name }: { id: string; name: string }) {
  const [s, action] = useActionState<ActionState | undefined, FormData>(renameAccountAction as unknown as Act, undefined);
  const fe = s?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="id" value={id} />
      <FormMessage error={s?.error} />
      <Field label="Account name" name="name" defaultValue={s?.values?.name ?? name} error={fe.name} />
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <SubmitButton pendingLabel="Saving">Save name</SubmitButton>
        </div>
        <Link href="/app/accounts" className="text-sm text-muted hover:text-fg">
          Cancel
        </Link>
      </div>
    </form>
  );
}
