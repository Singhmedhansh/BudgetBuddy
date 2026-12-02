"use client";

import { useState } from "react";
import type { JobRow } from "@/app/app/import/actions";
import { Select } from "@/components/ui/Select";

const FLAG = {
  new: { label: "New", tone: "text-muted" },
  already_imported: { label: "Already imported", tone: "text-info-text" },
  possible_duplicate: { label: "Possible duplicate of a recorded transaction", tone: "text-warn-text" },
} as const;

type Category = { id: string; name: string };

function needsReview(row: JobRow) {
  return row.flag === "possible_duplicate" || (row.flag === "new" && (!row.suggested || row.ai || row.alternateDate));
}

export function ImportRows({ rows, amounts, expense, income, rulesAvailable }: {
  rows: JobRow[];
  amounts: string[];
  rulesAvailable: boolean;
  expense: Category[];
  income: Category[];
}) {
  const [reviewOnly, setReviewOnly] = useState(false);
  const [included, setIncluded] = useState(() => rows.map((row) => row.include));
  const [categories, setCategories] = useState(() => rows.map((row) => row.category_id));
  const [bulk, setBulk] = useState("");
  const reviewCount = rows.filter(needsReview).length;
  const selectedCount = included.filter(Boolean).length;
  const bulkKind = expense.some((category) => category.id === bulk) ? "expense" : "income";
  const appliesTo = (row: JobRow, index: number) =>
    included[index] && (!reviewOnly || needsReview(row)) && (row.amount < 0 ? "expense" : "income") === bulkKind;
  const canApply = Boolean(bulk && rows.some(appliesTo));

  function applyCategory() {
    setCategories((previous) => previous.map((category, index) => appliesTo(rows[index], index) ? bulk : category));
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-3 text-sm">
        <button type="button" aria-pressed={reviewOnly} onClick={() => setReviewOnly(!reviewOnly)} className="rounded-full border border-line-strong px-3 py-2 aria-pressed:bg-sage">
          Needs review ({reviewCount})
        </button>
        <Select name="bulk_category" label="Bulk category" placeholder="Choose category" value={bulk} onChange={setBulk} size="sm" className="min-w-40"
          options={[...expense.map((category) => ({ value: category.id, label: category.name, group: "Expenses" })), ...income.map((category) => ({ value: category.id, label: category.name, group: "Income" }))]} />
        <button type="button" disabled={!canApply} onClick={applyCategory} className="rounded-full border border-line-strong px-3 py-2 disabled:opacity-50">
          Apply to included rows in view
        </button>
        <p className="basis-full text-xs text-muted" aria-live="polite">
          {selectedCount} selected for import across all rows. Bulk changes apply only to rows of the matching income or expense type.
        </p>
      </div>
      {reviewOnly && reviewCount === 0 ? <p className="mb-4 text-sm text-muted">No rows need review.</p> : null}
      <p className="mb-2 text-sm text-muted sm:hidden">Scroll the table sideways to view amounts and change categories.</p>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Statement transactions">
        <table className="w-full min-w-[40rem] text-sm">
          <caption className="sr-only">Rows to import</caption>
          <thead>
            <tr className="border-b border-line-strong text-left text-xs text-muted">
              <th scope="col" className="w-10 py-2 pr-2 font-medium">Import</th>
              <th scope="col" className="py-2 pr-3 font-medium">Date</th>
              <th scope="col" className="py-2 pr-3 font-medium">Description</th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">Amount</th>
              <th scope="col" className="py-2 font-medium">Category</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r, i) => {
              const cats = r.amount > 0 ? income : expense;
              const f = FLAG[r.flag];
              return (
                <tr key={r.fingerprint} hidden={reviewOnly && !needsReview(r)} className="align-top">
                  <td className="py-3 pr-2">
                    <input type="checkbox" name={`include_${i}`} checked={included[i]} onChange={(event) => {
                      const checked = event.currentTarget.checked;
                      setIncluded((previous) => previous.map((value, index) => index === i ? checked : value));
                    }} disabled={r.flag === "already_imported"} aria-label={`Import row ${r.line}: ${r.description}`} className="accent-[var(--primary)]" />
                  </td>
                  <td className="num whitespace-nowrap py-3 pr-3">
                    {r.date}
                    {r.alternateDate ? <span className="block text-xs text-warn-text">Other date order: {r.alternateDate}</span> : null}
                  </td>
                  <td className="py-3 pr-3">
                    {r.description}
                    {r.flag !== "new" ? <span className={`block text-xs ${f.tone}`}>{f.label}</span> : null}
                  </td>
                  <td className="py-3 pr-3 text-right"><span className={r.amount > 0 ? "num text-pos-text" : "num"}>{amounts[i]}</span></td>
                  <td className="py-3">
                    <Select name={`cat_${i}`} value={categories[i]} onChange={(value) => setCategories((previous) => previous.map((category, index) => index === i ? value : category))} label={`Category for row ${r.line}`} size="sm" className="min-w-40 max-w-[14rem]" options={cats.map((cat) => ({ value: cat.id, label: cat.name }))} />
                    {needsReview(r) && r.flag === "new" ? <span className="block text-xs text-warn-text">Needs review</span> : null}
                    {r.suggested ? <span className="block text-xs text-muted">{r.rule ? "From your saved rule" : r.ai ? "Suggested by AI, please check" : "Suggested from earlier transactions"}</span> : null}
                    {rulesAvailable && r.flag !== "already_imported" ? (
                      <label className="mt-2 flex items-center gap-2 text-xs text-muted">
                        <input type="checkbox" name={`rule_${i}`} disabled={!included[i]} />
                        Remember for matching statement descriptions
                      </label>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

    </>
  );
}
