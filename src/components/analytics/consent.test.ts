import { describe, expect, it } from "vitest";
import { bareUrl } from "./consent";

describe("bareUrl", () => {
  it("drops the query string and fragment so typed amounts and tokens never leave the browser", () => {
    expect(bareUrl("https://getfintrack.online/tools/budget-calculator?c=INR&pay=80000#x")).toBe("https://getfintrack.online/tools/budget-calculator");
    expect(bareUrl("/auth/confirm?token=abc")).toBe("/auth/confirm");
    expect(bareUrl(undefined)).toBeUndefined();
  });
});
