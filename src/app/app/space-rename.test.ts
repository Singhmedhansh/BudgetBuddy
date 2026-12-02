import { beforeEach, describe, expect, it, vi } from "vitest";

const { state } = vi.hoisted(() => ({
  state: { role: "owner", update: vi.fn(), rows: [{ id: "space" }] as { id: string }[], error: null as null | { message: string } },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: vi.fn() }) }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(decodeURIComponent(url)); } }));
vi.mock("@/server/ledger-write", () => ({ friendlyDbError: (m: string) => m }));
vi.mock("@/server/context", () => ({
  ACTIVE_SPACE_COOKIE: "bb-space",
  getContext: async () => ({}),
  atLeast: (r: string, min: string) => ["viewer", "editor", "admin", "owner"].indexOf(r) >= ["viewer", "editor", "admin", "owner"].indexOf(min),
  requireSpace: async () => ({
    role: state.role,
    space: { id: "space", name: "Old" },
    supabase: {
      from: () => ({
        update: (v: unknown) => {
          state.update(v);
          return { eq: () => ({ select: async () => ({ data: state.rows, error: state.error }) }) };
        },
      }),
    },
  }),
}));

import { renameSpaceAction } from "./space-actions";

const form = (name: string) => { const f = new FormData(); f.set("name", name); return f; };
const run = async (name: string) => { try { await renameSpaceAction(form(name)); return ""; } catch (e) { return (e as Error).message; } };

beforeEach(() => { state.role = "owner"; state.update.mockReset(); state.rows = [{ id: "space" }]; state.error = null; });

describe("rename the space", () => {
  it("lets an owner or admin rename it, trimming the name", async () => {
    expect(await run("  Our home  ")).toBe("/app/members?renamed=1");
    expect(state.update).toHaveBeenCalledWith({ name: "Our home" });
    state.role = "admin";
    expect(await run("Flat 4")).toBe("/app/members?renamed=1");
  });

  it("refuses editors and viewers without touching the database", async () => {
    for (const role of ["editor", "viewer"]) {
      state.role = role;
      expect(await run("X")).toMatch(/Only an admin or the owner/);
    }
    expect(state.update).not.toHaveBeenCalled();
  });

  it("refuses a blank or too long name", async () => {
    expect(await run("   ")).toMatch(/Name the space/);
    expect(await run("x".repeat(81))).toMatch(/80 characters/);
    expect(state.update).not.toHaveBeenCalled();
  });

  it("reports a refusal instead of success when nothing was updated", async () => {
    state.rows = [];
    expect(await run("New")).toMatch(/could not be renamed/);
    state.error = { message: "denied" };
    expect(await run("New")).toMatch(/denied/);
  });
});
