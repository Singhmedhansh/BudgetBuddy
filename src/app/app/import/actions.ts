"use server";

import { captureProductEvent } from "@/server/posthog";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { parseCsv, CsvError } from "@/domain/csv";
import { localDate, startOfLocalDay } from "@/domain/period";
import { detectMapping, fingerprints, parseStatementRows, type DateOrder, type ParsedRow, type RowProblem } from "@/domain/statement";
import { closingBalanceFromText } from "@/domain/statement-balance";
import { positionHdfcRows, readHdfcStatement } from "@/domain/hdfc-statement";
import { readIndianBankStatement } from "@/domain/indian-bank-statement";
import { PDF_MESSAGES, pdfText } from "@/server/pdf-text";
import { AI_STATEMENT_MESSAGES, categoriseWithAi, readStatementWithAi, type CategoryChoice } from "@/server/ai/statement";
import { usageStoreFor } from "@/server/ai/usage-store";
import { aiStatus } from "@/server/ai/config";
import { atLeast, requireSpace } from "@/server/context";
import { friendlyDbError, persistPosting } from "@/server/ledger-write";
import { adjustmentPosting } from "@/domain/ledger";
import { balanceAsOf, BANK_LIKE, comparableOn } from "@/server/statement-match";
import { sniffType } from "@/lib/upload";
import { emailConfigured } from "@/server/email";
import { sendImportConfirmation } from "@/server/import-email";

export interface ImportState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

export interface JobRow {
  line: number;
  occurred_at: string;
  date: string;
  alternateDate?: string;
  description: string;
  amount: number;
  fingerprint: string;
  category_id: string;
  include: boolean;
  flag: "new" | "already_imported" | "possible_duplicate";
  suggested: boolean;
  /** True when the AI, not the person's history, suggested the category. Shown on the review screen. */
  ai?: boolean;
  rule?: boolean;
}

const narrationKey = (value: string) => value.trim().slice(0, 120).toLowerCase();
const rowKind = (amount: number) => amount > 0 ? "income" : "expense";
const ruleKey = (narration: string, kind: string) => `${kind}:${narration}`;

const MAX_BYTES = 4 * 1024 * 1024;
const MAX_ROWS = 5000;

async function ensureCategory(ctx: Awaited<ReturnType<typeof requireSpace>>, name: string, kind: "expense" | "income"): Promise<string> {
  const { data } = await ctx.supabase.from("categories").select("id").eq("space_id", ctx.space.id).eq("kind", kind).eq("name", name).maybeSingle();
  if (data) return data.id as string;
  const { data: made, error } = await ctx.supabase.from("categories").insert({ space_id: ctx.space.id, name, kind }).select("id").single();
  if (error || !made) throw new Error("Could not prepare categories for the import.");
  return made.id as string;
}

export async function uploadStatementAction(_: ImportState | undefined, form: FormData): Promise<ImportState> {
  const ctx = await requireSpace();
  const parsed = z
    .object({ accountId: z.string().uuid("Choose the account this statement is for."), dateOrder: z.enum(["dmy", "mdy"]), positiveIs: z.enum(["in", "out"]) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: { accountId: parsed.error.issues[0].message } };

  const { data: account, error: accountError } = await ctx.supabase.from("accounts")
    .select("id").eq("space_id", ctx.space.id).eq("id", parsed.data.accountId).maybeSingle();
  if (accountError) return { error: "Could not verify the destination account. Please try again." };
  if (!account) return { fieldErrors: { accountId: "Choose an account in this space." } };

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { fieldErrors: { file: "Choose a CSV or PDF statement." } };
  if (file.size > MAX_BYTES) return { fieldErrors: { file: "The file is larger than 4 MB. Split it by date and import in parts." } };
  const isPdf = /\.pdf$/i.test(file.name);
  if (!isPdf && !/\.csv$/i.test(file.name)) return { fieldErrors: { file: "Only .csv and .pdf statements are supported. In Excel, use Save as, CSV." } };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffType(bytes);
  const useAi = form.get("useAi") === "on";
  const aiDeps = { usage: usageStoreFor(ctx.user.id) };

  let rows: ParsedRow[];
  let problems: RowProblem[];
  // The closing balance the statement prints, read by code. Null when it prints none or it is ambiguous.
  let closing: number | null = null;
  if (isPdf) {
    if (kind !== "application/pdf") return { fieldErrors: { file: "That does not look like a PDF file." } };
    // The statement password opens the file in memory for this read only. It is never stored, echoed back or logged.
    const rawPassword = form.get("pdfPassword");
    const password = typeof rawPassword === "string" && rawPassword.length > 0 && rawPassword.length <= 128 ? rawPassword : undefined;
    const pdf = await pdfText(bytes, password, true);
    if (!pdf.ok) {
      if (pdf.reason === "encrypted" || pdf.reason === "wrong_password") return { fieldErrors: { pdfPassword: PDF_MESSAGES[pdf.reason] } };
      const msg = pdf.reason === "no_text" ? "This PDF has no selectable transaction text. Download the original statement PDF from your bank or ask for a text-based copy." : "That PDF could not be read, or it has more than 30 pages. Split it by month.";
      return { fieldErrors: { file: msg } };
    }
    const positioned = positionHdfcRows(pdf.positioned ?? []);
    const local = (/\bHDFC\s+Bank\b/i.test(pdf.text) && readHdfcStatement(`HDFC Bank\n${positioned}`, ctx.space.currency))
      || readHdfcStatement(pdf.text, ctx.space.currency)
      || readIndianBankStatement(pdf.text, ctx.space.currency);
    if (local) {
      rows = local.rows;
      problems = [];
      closing = local.closing;
    } else {
      if (!aiStatus().available) return { fieldErrors: { file: "This PDF layout could not be read directly and the AI reader is unavailable. Try downloading a text-based statement from your bank, or try again when the reader is available." } };
      if (!useAi) return { fieldErrors: { useAi: "This PDF layout could not be read directly. Turn on AI-assisted import and upload again, then review the extracted rows before confirming." } };
      const read = await readStatementWithAi(pdf.text, aiDeps, { currency: ctx.space.currency, dateOrder: parsed.data.dateOrder as DateOrder });
      if (!read.ok) return { fieldErrors: { file: AI_STATEMENT_MESSAGES[read.reason] } };
      rows = read.rows;
      problems = read.problems;
      closing = closingBalanceFromText(pdf.text, ctx.space.currency);
    }
  } else {
    if (kind !== "text/plain") return { fieldErrors: { file: "That does not look like a text CSV file." } };
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return { fieldErrors: { file: "The file is not UTF-8 text. Re-save it as CSV UTF-8." } };
    }
    let table: string[][];
    try {
      table = parseCsv(text);
    } catch (e) {
      return { fieldErrors: { file: e instanceof CsvError ? e.message : "The file could not be read." } };
    }
    const detected = detectMapping(table);
    if (!detected) return { fieldErrors: { file: "We could not find the columns. The file needs a header row with Date, Description and Amount (or Debit and Credit)." } };
    const { year, month, day } = localDate(new Date(), ctx.profile.timezone);
    const latestDate = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    ({ rows, problems } = parseStatementRows(table, detected.headerRow, { ...detected.mapping, positiveIs: parsed.data.positiveIs }, { currency: ctx.space.currency, dateOrder: parsed.data.dateOrder, latestDate }));
  }
  if (rows.length > MAX_ROWS) return { fieldErrors: { file: `The file has more than ${MAX_ROWS} usable rows. Split it and import in parts.` } };
  if (rows.length === 0) return { fieldErrors: { file: problems.length ? "No row could be read. See the date and amount formats in Help." : "The file has no transactions." } };

  const fps = fingerprints(parsed.data.accountId, rows);
  const alreadySet = new Set<string>();
  // PostgREST encodes the filter in the URL. Bound each request even for long narrations.
  const batchSize = 10;
  for (let start = 0; start < fps.length; start += batchSize * 5) {
    const batches = Array.from({ length: Math.min(5, Math.ceil((fps.length - start) / batchSize)) }, (_, i) =>
      fps.slice(start + i * batchSize, start + (i + 1) * batchSize));
    const results = await Promise.all(batches.map((batch) =>
      ctx.supabase.from("transactions").select("external_id").eq("space_id", ctx.space.id).eq("source", "import").in("external_id", batch)));
    if (results.some(({ error }) => error)) return { error: "Could not check for previously imported transactions. Please try again." };
    for (const { data } of results) {
      for (const row of data ?? []) if (typeof row.external_id === "string") alreadySet.add(row.external_id);
    }
  }
  const [history, expenseCat, incomeCat, ruleResult, categoryResult] = await Promise.all([
    ctx.supabase.from("transactions").select("merchant, occurred_at, amount, ledger_entries(account_id, category_id, amount)").eq("space_id", ctx.space.id).order("occurred_at", { ascending: false }).limit(2000),
    ensureCategory(ctx, "Uncategorised", "expense"),
    ensureCategory(ctx, "Other income", "income"),
    ctx.supabase.from("import_category_rules").select("narration,kind,category_id").eq("space_id", ctx.space.id),
    ctx.supabase.from("categories").select("id,kind").eq("space_id", ctx.space.id).is("archived_at", null),
  ]);

  // Suggest a category from how the same merchant was categorised before.
  const activeCategories = new Map((categoryResult.data ?? []).map((category) => [category.id as string, category.kind as string]));
  const savedRules = new Map((ruleResult.data ?? []).filter((rule) => activeCategories.get(rule.category_id as string) === rule.kind)
    .map((rule) => [ruleKey(rule.narration as string, rule.kind as string), rule.category_id as string]));
  const savedRule = (row: ParsedRow) => savedRules.get(ruleKey(narrationKey(row.description), rowKind(row.amount)));
  const byMerchant = new Map<string, Map<string, number>>();
  const existing: { account: string; amount: number; date: string }[] = [];
  const tz = ctx.profile.timezone;
  for (const t of history.data ?? []) {
    const entries = (t.ledger_entries ?? []) as { account_id: string | null; category_id: string | null; amount: number }[];
    const cat = entries.find((e) => e.category_id)?.category_id;
    const kind = cat && activeCategories.get(cat);
    const m = t.merchant && kind ? ruleKey(narrationKey(t.merchant as string), kind) : null;
    if (m && cat) {
      const counts = byMerchant.get(m) ?? new Map<string, number>();
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
      byMerchant.set(m, counts);
    }
    const acct = entries.find((e) => e.account_id === parsed.data.accountId);
    if (acct) existing.push({ account: acct.account_id!, amount: Number(acct.amount), date: new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(t.occurred_at as string)) });
  }

  // Descriptions the person's history does not cover are offered to the AI, which can only choose among their own categories.
  const historyBest = (row: ParsedRow) => {
    const counts = byMerchant.get(ruleKey(narrationKey(row.description), rowKind(row.amount)));
    return counts ? [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0] : null;
  };
  let aiPicks = new Map<string, string>();
  if (useAi && aiStatus().available) {
    const { data: cats } = await ctx.supabase.from("categories").select("id,name,kind").eq("space_id", ctx.space.id).order("name");
    const choices = ((cats ?? []) as CategoryChoice[]).filter((c) => c.name !== "Uncategorised" && c.name !== "Other income");
    const unmatched = rows.filter((r) => !savedRule(r) && !historyBest(r)).map((r) => ({ description: r.description, direction: (r.amount > 0 ? "in" : "out") as "in" | "out" }));
    aiPicks = await categoriseWithAi(unmatched, choices, aiDeps);
  }

  const jobRows: JobRow[] = rows.map((r, i) => {
    const [y, m, d] = r.date.split("-").map(Number);
    const occurred = new Date(startOfLocalDay(y, m, d, tz).getTime() + 12 * 3600 * 1000);
    const fromRule = savedRule(r);
    const fromHistory = fromRule ?? historyBest(r);
    const fromAi = fromHistory ? undefined : aiPicks.get(`${r.amount > 0 ? "in" : "out"}|${r.description}`);
    const best = fromHistory ?? fromAi ?? null;
    const fallback = r.amount > 0 ? incomeCat : expenseCat;
    const isDup = !alreadySet.has(fps[i]) && existing.some((e) => e.date === r.date && e.amount === r.amount);
    const flag: JobRow["flag"] = alreadySet.has(fps[i]) ? "already_imported" : isDup ? "possible_duplicate" : "new";
    return {
      line: r.line,
      occurred_at: occurred.toISOString(),
      date: r.date,
      ...(r.alternateDate ? { alternateDate: r.alternateDate } : {}),
      description: r.description,
      amount: r.amount,
      fingerprint: fps[i],
      category_id: best ?? fallback,
      include: flag === "new",
      flag,
      suggested: Boolean(best),
      ...(fromAi ? { ai: true } : {}),
      ...(fromRule ? { rule: true } : {}),
    };
  });

  const base = { space_id: ctx.space.id, account_id: parsed.data.accountId, filename: file.name.slice(0, 200), rows: jobRows, problems, created_by: ctx.user.id };
  const lastDate = rows.reduce((m, r) => (r.date > m ? r.date : m), rows[0].date);
  const withBalance = closing !== null ? { ...base, statement_closing_minor: closing, statement_closing_date: lastDate } : base;
  let { data: job, error } = await ctx.supabase.from("import_jobs").insert(withBalance).select("id").single();
  // Before migration 20 the balance columns do not exist: import without the balance check rather than fail.
  if (error && closing !== null && /statement_closing/.test(error.message)) ({ data: job, error } = await ctx.supabase.from("import_jobs").insert(base).select("id").single());
  if (error || !job) return { error: friendlyDbError(error?.message ?? "") };
  redirect(`/app/import/${job.id}`);
}

/**
 * After an import, makes the account match the closing balance the bank printed: one adjustment for the difference,
 * dated at the end of the statement, labelled so it is easy to find and reverse. Posts at most once per import.
 */
export async function matchStatementBalanceAction(form: FormData) {
  const ctx = await requireSpace();
  const id = z.string().uuid().safeParse(form.get("job"));
  if (!id.success) redirect("/app/import");
  const back = (q: string) => redirect(`/app/import/${id.data}?${q}`);
  const { data: job } = await ctx.supabase.from("import_jobs").select("account_id, status, statement_closing_minor, statement_closing_date").eq("id", id.data).maybeSingle();
  if (!job || job.status !== "committed" || job.statement_closing_minor === null || !job.statement_closing_date) back("error=" + encodeURIComponent("This import has no statement balance to match."));
  const { data: acct } = await ctx.supabase.from("accounts").select("*").eq("id", job!.account_id).maybeSingle();
  if (!acct || !BANK_LIKE.has(acct.type as string)) back("error=" + encodeURIComponent("Only bank, cash and wallet accounts can be matched to a statement."));
  if (!comparableOn(job!.statement_closing_date as string, acct!.balance_from as string | null, ctx.profile.timezone))
    back("error=" + encodeURIComponent("This statement ends before the day you entered this account's balance, so there is nothing to match."));
  const asOf = await balanceAsOf(ctx, acct!.id as string, job!.statement_closing_date as string);
  if (asOf === null) back("error=" + encodeURIComponent("The account balance could not be read. Try again."));
  const diff = Number(job!.statement_closing_minor) - asOf!;
  if (diff === 0) back("matched=1");
  const { data: eq } = await ctx.supabase.from("categories").select("id").eq("space_id", ctx.space.id).eq("kind", "equity").eq("name", "Opening balance").maybeSingle();
  if (!eq) back("error=" + encodeURIComponent("The balance category is missing. Add the difference as an adjustment from the account page."));
  const [y, m, d] = (job!.statement_closing_date as string).split("-").map(Number);
  const occurredAt = new Date(startOfLocalDay(y, m, d, ctx.profile.timezone).getTime() + 23 * 3600 * 1000);
  const posting = adjustmentPosting({ id: "statement-match", occurredAt, amount: diff, accountId: acct!.id as string, equityId: eq!.id as string });
  const res = await persistPosting(ctx.supabase, { spaceId: ctx.space.id, posting, currency: ctx.space.currency, accountIds: new Set([acct!.id as string]), description: "Balance matched to bank statement", clientKey: `statement-match:${id.data}` });
  revalidatePath("/app", "layout");
  back(res.error ? "error=" + encodeURIComponent(res.error) : "matched=1");
}

export async function commitImportAction(form: FormData) {
  const ctx = await requireSpace();
  const id = z.string().uuid().safeParse(form.get("job"));
  if (!id.success) redirect("/app/import");
  const { data: job } = await ctx.supabase.from("import_jobs").select("id, rows, status").eq("id", id.data).single();
  if (!job || job.status !== "preview") redirect(`/app/import/${id.data}`);

  // Apply the user's choices from the review screen, validating each one.
  const uuid = z.string().uuid();
  const rows = (job.rows as JobRow[]).map((r, i) => {
    const cat = form.get(`cat_${i}`);
    const category = typeof cat === "string" && uuid.safeParse(cat).success ? cat : r.category_id;
    return { ...r, category_id: category, include: form.get(`include_${i}`) === "on" };
  });
  const { error: upErr } = await ctx.supabase.from("import_jobs").update({ rows }).eq("id", id.data);
  if (upErr) redirect(`/app/import/${id.data}?error=${encodeURIComponent(friendlyDbError(upErr.message))}`);
  const { data, error } = await ctx.supabase.rpc("commit_import", { p_job: id.data });
  let rulesFailed = false;
  if (!error && data?.imported > 0 && atLeast(ctx.role, "editor")) {
    const chosen = new Map<string, { narration: string; kind: string; category_id: string }>();
    const conflicts = new Set<string>();
    rows.forEach((row, index) => {
      if (!row.include || row.flag === "already_imported" || form.get(`rule_${index}`) !== "on") return;
      const narration = narrationKey(row.description);
      if (!narration) return;
      const kind = rowKind(row.amount);
      const key = ruleKey(narration, kind);
      const prior = chosen.get(key);
      if (prior && prior.category_id !== row.category_id) conflicts.add(key);
      chosen.set(key, { narration, kind, category_id: row.category_id });
    });
    conflicts.forEach((key) => chosen.delete(key));
    rulesFailed = conflicts.size > 0;
    if (chosen.size > 0) {
      const { error: ruleError } = await ctx.supabase.from("import_category_rules").upsert(
        [...chosen.values()].map((rule) => ({ ...rule, space_id: ctx.space.id })),
        { onConflict: "space_id,narration,kind" },
      );
      rulesFailed ||= Boolean(ruleError);
    }
  }
  if (!error && data?.imported > 0) captureProductEvent("statement imported", ctx.user.id, ctx.space.is_sample);
  const { email, email_confirmed_at: confirmedEmailAt } = ctx.user;
  if (!error && data?.imported > 0 && email && confirmedEmailAt && emailConfigured()) {
    after(async () => {
      await sendImportConfirmation(email, id.data);
    });
  }
  revalidatePath("/app", "layout");
  redirect(`/app/import/${id.data}${error ? `?error=${encodeURIComponent(friendlyDbError(error.message))}` : rulesFailed ? "?rulesFailed=1" : ""}`);
}


export async function removeImportCategoryRuleAction(form: FormData) {
  const ctx = await requireSpace();
  if (!atLeast(ctx.role, "editor")) return;
  const parsed = z.object({ narration: z.string().min(1).max(120), kind: z.enum(["income", "expense"]) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  const { error } = await ctx.supabase.from("import_category_rules").delete()
    .eq("space_id", ctx.space.id).eq("narration", parsed.data.narration).eq("kind", parsed.data.kind);
  if (error) redirect("/app/import?ruleError=1");
  revalidatePath("/app/import");
  redirect("/app/import");
}
