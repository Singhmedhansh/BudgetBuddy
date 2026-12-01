import { expect, it, vi } from "vitest";

const { insert, persistPosting, profileContext } = vi.hoisted(() => ({
  insert: vi.fn(),
  persistPosting: vi.fn(),
  profileContext: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(url); },
}));
vi.mock("@/server/context", () => ({
  getContext: async () => profileContext() ?? ({
    space: { id: "space", currency: "INR" },
    profile: { timezone: "Asia/Kolkata" },
    supabase: { from: () => ({ insert }) },
  }),
}));
vi.mock("@/server/ledger-write", () => ({ persistPosting, friendlyDbError: (message: string) => message }));

import { createAccountAction, saveProfileStep } from "./actions";

it("creates a fresh US financial space and persists US profile defaults", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: { id: "us-space" }, error: null });
  const update = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
  profileContext.mockReturnValueOnce({
    user: { id: "user", email: "qa@example.com" },
    profile: { country: null, date_format: null, number_format: "en-IN" },
    space: null,
    supabase: { rpc, from: () => ({ insert: vi.fn().mockResolvedValue({ error: null }), update }) },
  });
  const form = new FormData();
  for (const [key, value] of Object.entries({ country: "US", currency: "USD", timezone: "America/Phoenix", persona: "professional" })) {
    form.set(key, value);
  }
  await expect(saveProfileStep(undefined, form)).rejects.toThrow("/app/onboarding");
  expect(rpc).toHaveBeenCalledWith("create_space", expect.objectContaining({ p_currency: "USD" }));
  expect(update).toHaveBeenCalledWith(expect.objectContaining({
    country: "US", currency: "USD", timezone: "America/Phoenix", date_format: "mdy", number_format: "en-US",
  }));
});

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
