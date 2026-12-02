import { describe, expect, it } from "vitest";
import { generalPrompt, regionGuidance } from "./grounding";

describe("regionGuidance: each country gets its own terms and the honest limit on advice", () => {
  it("India gets Indian terms and the SEBI limit", () => {
    for (const region of [{ country: "IN", currency: "INR" }, { country: null, currency: "INR" }]) {
      const text = regionGuidance(region);
      expect(text).toMatch(/UPI/);
      expect(text).toMatch(/80C/);
      expect(text).toMatch(/SEBI-registered/);
      expect(text).toMatch(/never recommend a specific stock/);
    }
  });

  it("the United States gets US terms and no SEBI wording", () => {
    for (const region of [{ country: "US", currency: "USD" }, { country: null, currency: "USD" }]) {
      const text = regionGuidance(region);
      expect(text).toMatch(/401\(k\)/);
      expect(text).toMatch(/Roth IRA/);
      expect(text).not.toMatch(/SEBI|UPI|80C/);
      expect(text).toMatch(/never recommend a specific stock/);
    }
  });

  it("any other country, or none, gets only the general limit", () => {
    for (const region of [{ country: "GB", currency: "GBP" }, undefined]) {
      const text = regionGuidance(region);
      expect(text).not.toMatch(/SEBI|UPI|401\(k\)/);
      expect(text).toMatch(/never recommend a specific stock/);
    }
  });

  it("a country is not guessed from the currency when the country is known", () => {
    expect(regionGuidance({ country: "US", currency: "INR" })).not.toMatch(/SEBI/);
  });

  it("the prompt carries the guidance for the person's region", () => {
    const facts = { region: { country: "US", currency: "USD" } } as Parameters<typeof generalPrompt>[0];
    expect(generalPrompt(facts)).toMatch(/401\(k\)/);
    const india = { region: { country: "IN", currency: "INR" } } as Parameters<typeof generalPrompt>[0];
    expect(generalPrompt(india)).toMatch(/SEBI-registered/);
  });
});
