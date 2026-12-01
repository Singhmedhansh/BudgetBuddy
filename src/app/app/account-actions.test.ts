import { expect, it, vi } from "vitest";

const { insert, persistPosting } = vi.hoisted(() => ({
  insert: vi.fn(),
  persistPosting: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(url); },
}));
vi.mock("@/server/context", () => ({
  getContext: async () => ({
    space: { id: "space", currency: "INR" },
    profile: { timezone: "Asia/Kolkata" },
    supabase: { from: () => ({ insert }) },
  }),
}));
vi.mock("@/server/ledger-write", () => ({ persistPosting, friendlyDbError: (message: string) => message }));

import { createAccountAction } from "./actions";

it("anchors an explicitly entered zero balance at the start of the user's local day", async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-11-30T20:00:00Z"));
    insert.mockReturnValue({ select: () => ({ single: async () => ({ data: { id: "account" }, error: null }) }) });
    const form = new FormData();
    form.set("name", "Synthetic savings");
    form.set("type", "savings");
    form.set("opening", "0");

    await expect(createAccountAction(undefined, form)).rejects.toThrow("/app/accounts");
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ balance_from: "2026-11-30T18:30:00.000Z" }));
    expect(persistPosting).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
