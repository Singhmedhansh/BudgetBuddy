import { beforeEach, describe, expect, it, vi } from "vitest";

const { state } = vi.hoisted(() => ({
  state: {
    role: "editor",
    rows: [] as { id: string; name: string; kind: string }[],
    insert: vi.fn(),
    update: vi.fn(),
    insertError: null as { message: string } | null,
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(decodeURIComponent(url)); } }));
vi.mock("@/server/ledger-write", () => ({ friendlyDbError: (m: string) => m }));
vi.mock("@/server/context", () => ({
  atLeast: (r: string, min: string) => ["viewer", "editor", "admin", "owner"].indexOf(r) >= ["viewer", "editor", "admin", "owner"].indexOf(min),
  requireSpace: async () => ({
    role: state.role,
    space: { id: "space" },
    supabase: {
      from: () => {
        let kind: string | undefined;
        let id: string | undefined;
        const chain: Record<string, unknown> = {
          select: () => chain,
          eq: (col: string, v: string) => { if (col === "kind") kind = v; if (col === "id") id = v; return chain; },
          maybeSingle: async () => ({ data: state.rows.find((r) => r.id === id) ?? null }),
          insert: async (v: unknown) => { state.insert(v); return { error: state.insertError }; },
          update: (v: unknown) => { state.update(v); return { eq: () => ({ eq: async () => ({ error: null }) }) }; },
          then: (resolve: (v: unknown) => void) => resolve({ data: state.rows.filter((r) => !kind || r.kind === kind) }),
        };
        return chain;
      },
    },
  }),
}));

import { addCategoryAction, renameCategoryAction, setCategoryHiddenAction } from "./category-actions";

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const ID = "11111111-1111-4111-8111-111111111111";
const UNCAT = "22222222-2222-4222-8222-222222222222";
const OTHER_INCOME = "33333333-3333-4333-8333-333333333333";
const run = async (fn: () => Promise<void>) => { try { await fn(); } catch (e) { return (e as Error).message; } return ""; };

beforeEach(() => {
  state.role = "editor";
  state.insert.mockReset();
  state.update.mockReset();
  state.insertError = null;
  state.rows = [
    { id: ID, name: "Groceries", kind: "expense" },
    { id: UNCAT, name: "Uncategorised", kind: "expense" },
    { id: OTHER_INCOME, name: "Other income", kind: "income" },
  ];
});

describe("categories: add, rename and hide", () => {
  it("adds a category of the chosen kind", async () => {
    expect(await run(() => addCategoryAction(form({ name: "  Pets ", kind: "expense" })))).toBe("/app/settings/categories?added=Pets");
    expect(state.insert).toHaveBeenCalledWith({ space_id: "space", name: "Pets", kind: "expense" });
  });

  it("refuses a blank name, a missing kind and a duplicate in any letter case", async () => {
    expect(await run(() => addCategoryAction(form({ name: "   ", kind: "expense" })))).toMatch(/error=Give the category a name/);
    expect(await run(() => addCategoryAction(form({ name: "Pets", kind: "equity" })))).toMatch(/error=Choose expense or income/);
    expect(await run(() => addCategoryAction(form({ name: "GROCERIES", kind: "expense" })))).toMatch(/already have a expense category called GROCERIES/);
    expect(state.insert).not.toHaveBeenCalled();
  });

  it("allows the same name in the other kind", async () => {
    expect(await run(() => addCategoryAction(form({ name: "Groceries", kind: "income" })))).toMatch(/added=Groceries/);
  });

  it("renames, but not to a name already in use, and not the two system categories", async () => {
    expect(await run(() => renameCategoryAction(form({ id: ID, name: "Food at home" })))).toMatch(/renamed=Food at home/);
    expect(state.update).toHaveBeenCalledWith({ name: "Food at home" });
    state.update.mockReset();
    state.rows.push({ id: "44444444-4444-4444-8444-444444444444", name: "Transport", kind: "expense" });
    expect(await run(() => renameCategoryAction(form({ id: ID, name: "transport" })))).toMatch(/already have/);
    expect(await run(() => renameCategoryAction(form({ id: UNCAT, name: "Misc" })))).toMatch(/cannot be renamed/);
    expect(state.update).not.toHaveBeenCalled();
  });

  it("hides and restores, and refuses to hide the system categories", async () => {
    expect(await run(() => setCategoryHiddenAction(form({ id: ID, hide: "yes" })))).toMatch(/hidden=Groceries/);
    expect(state.update.mock.calls[0][0].archived_at).toEqual(expect.any(String));
    expect(await run(() => setCategoryHiddenAction(form({ id: ID, hide: "no" })))).toMatch(/restored=Groceries/);
    expect(state.update.mock.calls[1][0]).toEqual({ archived_at: null });
    state.update.mockReset();
    expect(await run(() => setCategoryHiddenAction(form({ id: OTHER_INCOME, hide: "yes" })))).toMatch(/cannot be hidden/);
    expect(state.update).not.toHaveBeenCalled();
  });

  it("a view-only person can change nothing", async () => {
    state.role = "viewer";
    expect(await run(() => addCategoryAction(form({ name: "Pets", kind: "expense" })))).toMatch(/view-only/);
    expect(await run(() => renameCategoryAction(form({ id: ID, name: "X" })))).toMatch(/view-only/);
    expect(await run(() => setCategoryHiddenAction(form({ id: ID, hide: "yes" })))).toMatch(/view-only/);
    expect(state.insert).not.toHaveBeenCalled();
    expect(state.update).not.toHaveBeenCalled();
  });

  it("surfaces a database refusal instead of reporting success", async () => {
    state.insertError = { message: "Could not save" };
    expect(await run(() => addCategoryAction(form({ name: "Pets", kind: "expense" })))).toMatch(/error=Could not save/);
  });
});
