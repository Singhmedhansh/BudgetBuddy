import { describe, expect, it } from "vitest";
import { renderReminderEmail, undeliverable } from "./reminders";

const r = (over: Partial<Parameters<typeof renderReminderEmail>[2][number]> = {}) => ({
  itemId: "a",
  kind: "bill" as const,
  name: "Rent",
  amount: 2_800_000,
  currency: "INR",
  due: "2027-01-05",
  daysLeft: 3,
  space: "Home",
  multiSpace: false,
  ...over,
});

describe("renderReminderEmail", () => {
  it("names one payment in the subject and lists the amount and date", () => {
    const m = renderReminderEmail("https://getfintrack.online", "Asha", [r()]);
    expect(m.subject).toBe("Rent is due in 3 days");
    expect(m.text).toContain("Hi Asha");
    expect(m.text).toContain("Rent: ₹28,000.00 is due in 3 days (5 Jan 2027).");
    expect(m.text).toContain("https://getfintrack.online/app/settings/notifications");
  });

  it("counts several payments and says when one is due today", () => {
    const m = renderReminderEmail("https://getfintrack.online", null, [
      r({ name: "StreamBox", kind: "subscription", amount: 64_900, daysLeft: 0, due: "2027-01-02" }),
      r(),
    ]);
    expect(m.subject).toBe("2 payments coming up, one due today");
    expect(m.text).toContain("StreamBox: ₹649.00 renews today");
    expect(m.text).not.toContain("Hi ");
  });

  it("escapes item names in the HTML", () => {
    const m = renderReminderEmail("https://getfintrack.online", null, [r({ name: "<b>Gym</b>" })]);
    expect(m.html).not.toContain("<b>Gym</b>");
  });
});

describe("undeliverable", () => {
  it("skips reserved test domains and keeps real ones", () => {
    expect(["a@example.com", "b@x.example.test", "c@example.org", "d@foo.invalid", "e@nodomain"].map(undeliverable)).toEqual([true, true, true, true, true]);
    expect(["a@gmail.com", "b@getfintrack.online", "c@yahoo.co.in"].map(undeliverable)).toEqual([false, false, false]);
  });
});
