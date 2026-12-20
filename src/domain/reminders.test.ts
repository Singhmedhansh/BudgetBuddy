import { describe, expect, it } from "vitest";
import { remindersDue, whenLabel, type ReminderItem } from "./reminders";

const base: ReminderItem = {
  id: "rent",
  kind: "bill",
  name: "Rent",
  amount: 2_800_000,
  currency: "INR",
  frequency: "monthly",
  firstDue: "2026-10-05",
  endsOn: null,
  remindDays: 3,
  status: "active",
};

describe("remindersDue", () => {
  it("reminds remind_days before the due date and on the day itself", () => {
    expect(remindersDue([base], new Set(), "2027-01-02").map((r) => [r.due, r.daysLeft])).toEqual([["2027-01-05", 3]]);
    expect(remindersDue([base], new Set(), "2027-01-05").map((r) => [r.due, r.daysLeft])).toEqual([["2027-01-05", 0]]);
  });

  it("stays quiet on the days in between", () => {
    expect(remindersDue([base], new Set(), "2027-01-03")).toEqual([]);
    expect(remindersDue([base], new Set(), "2027-01-04")).toEqual([]);
  });

  it("skips a due date already paid", () => {
    expect(remindersDue([base], new Set(["rent:2027-01-05"]), "2027-01-02")).toEqual([]);
    expect(remindersDue([base], new Set(["rent:2027-01-05"]), "2027-01-05")).toEqual([]);
  });

  it("skips paused, cancelled and income items", () => {
    const items: ReminderItem[] = [
      { ...base, id: "a", status: "paused" },
      { ...base, id: "b", status: "cancelled" },
      { ...base, id: "c", kind: "income" },
    ];
    expect(remindersDue(items, new Set(), "2027-01-05")).toEqual([]);
  });

  it("sends only the same-day reminder when the lead is 0", () => {
    const item = { ...base, remindDays: 0 };
    expect(remindersDue([item], new Set(), "2027-01-05")).toHaveLength(1);
    expect(remindersDue([item], new Set(), "2027-01-02")).toEqual([]);
  });

  it("respects the end date and one-off items", () => {
    expect(remindersDue([{ ...base, endsOn: "2026-12-31" }], new Set(), "2027-01-05")).toEqual([]);
    const once = { ...base, frequency: "once" as const, firstDue: "2027-01-10" };
    expect(remindersDue([once], new Set(), "2027-01-07")[0]?.daysLeft).toBe(3);
    expect(remindersDue([once], new Set(), "2027-01-11")).toEqual([]);
  });

  it("puts the most urgent first", () => {
    const sub: ReminderItem = { ...base, id: "s", kind: "subscription", name: "StreamBox", firstDue: "2027-01-02" };
    expect(remindersDue([base, sub], new Set(), "2027-01-02").map((r) => r.name)).toEqual(["StreamBox", "Rent"]);
  });
});

describe("whenLabel", () => {
  it("reads naturally", () => {
    expect([whenLabel(0), whenLabel(1), whenLabel(3)]).toEqual(["today", "tomorrow", "in 3 days"]);
  });
});
