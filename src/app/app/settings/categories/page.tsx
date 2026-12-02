import type { Metadata } from "next";
import { addCategoryAction, renameCategoryAction, setCategoryHiddenAction } from "@/app/app/category-actions";
import { PROTECTED_CATEGORIES } from "@/config/categories";
import { Notice } from "@/components/app/ui";
import { atLeast, requireSpace } from "@/server/context";
import type { Category } from "@/server/types";

export const metadata: Metadata = { title: "Categories" };

const input = "min-h-11 rounded-md border border-line-strong bg-surface px-3 text-sm";

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const ctx = await requireSpace();
  const canEdit = atLeast(ctx.role, "editor");
  const { data } = await ctx.supabase.from("categories").select("*").eq("space_id", ctx.space.id).order("name");
  const all = ((data ?? []) as Category[]).filter((c) => c.kind === "expense" || c.kind === "income");

  return (
    <section aria-labelledby="cats">
      <h2 id="cats" className="text-lg font-semibold">Categories</h2>
      <p className="mb-5 mt-1 max-w-[62ch] text-sm text-muted">
        The groups your income and spending are sorted into, in transactions, budgets and Analytics. Hiding a category keeps everything already recorded under it.
      </p>
      {sp.added ? <Notice kind="success">Added {sp.added}.</Notice> : null}
      {sp.renamed ? <Notice kind="success">Renamed to {sp.renamed}.</Notice> : null}
      {sp.hidden ? <Notice kind="success">{sp.hidden} is hidden. Past transactions keep it, and you can restore it below.</Notice> : null}
      {sp.restored ? <Notice kind="success">{sp.restored} is back.</Notice> : null}
      {sp.error ? <Notice kind="error">{sp.error}</Notice> : null}

      {canEdit ? (
        <form action={addCategoryAction} className="mb-8 flex flex-wrap items-end gap-3 rounded-xl border border-line bg-surface p-4">
          <div>
            <label htmlFor="new-cat" className="mb-1 block text-xs text-muted">New category</label>
            <input id="new-cat" name="name" maxLength={60} required autoComplete="off" placeholder="For example, Pets" className={`${input} w-56 max-w-full`} />
          </div>
          <div>
            <label htmlFor="new-kind" className="mb-1 block text-xs text-muted">Type</label>
            <select id="new-kind" name="kind" defaultValue="expense" className={input}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </div>
          <button type="submit" className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover">Add category</button>
        </form>
      ) : null}

      {(["expense", "income"] as const).map((kind) => {
        const rows = all.filter((c) => c.kind === kind);
        const visible = rows.filter((c) => !c.archived_at);
        const hidden = rows.filter((c) => c.archived_at);
        return (
          <div key={kind} className="mb-8">
            <h3 className="mb-2 font-semibold">{kind === "expense" ? "Spending categories" : "Income categories"}</h3>
            <ul className="divide-y divide-line border-y border-line">
              {visible.map((c) => {
                const locked = (PROTECTED_CATEGORIES as readonly string[]).includes(c.name);
                return (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                    {canEdit && !locked ? (
                      <form action={renameCategoryAction} className="flex min-w-0 flex-1 items-center gap-2">
                        <input type="hidden" name="id" value={c.id} />
                        <input name="name" defaultValue={c.name} maxLength={60} required autoComplete="off" aria-label={`Name of ${c.name}`} className={`${input} min-w-0 flex-1 sm:max-w-xs`} />
                        <button type="submit" className="min-h-11 text-xs text-primary underline" aria-label={`Save name for ${c.name}`}>Save name</button>
                      </form>
                    ) : (
                      <span>{c.name}{locked ? <span className="ml-2 text-xs text-muted">used when none is chosen</span> : null}</span>
                    )}
                    {canEdit && !locked ? (
                      <form action={setCategoryHiddenAction}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="hide" value="yes" />
                        <button type="submit" className="min-h-11 text-xs text-muted underline hover:text-fg" aria-label={`Hide ${c.name}`}>Hide</button>
                      </form>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {hidden.length ? (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-muted">Hidden ({hidden.length})</summary>
                <ul className="mt-2 divide-y divide-line border-y border-line">
                  {hidden.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-muted">
                      <span>{c.name}</span>
                      {canEdit ? (
                        <form action={setCategoryHiddenAction}>
                          <input type="hidden" name="id" value={c.id} />
                          <input type="hidden" name="hide" value="no" />
                          <button type="submit" className="min-h-11 text-xs text-primary underline" aria-label={`Restore ${c.name}`}>Restore</button>
                        </form>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
