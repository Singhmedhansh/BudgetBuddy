import { describe, expect, it } from "vitest";
import { COMMON_TIMEZONES, COUNTRY_CURRENCY, CURRENCIES, currencyForCountry, suggestedTimezone, TIMEZONE_COUNTRY } from "@/config/categories";
import { COUNTRIES } from "@/config/profile-options";
import { isSupportedCurrency, minorUnitExponent } from "@/domain/money";
import { regionGuidance } from "@/server/ai/grounding";

describe("FinTrack for every listed country", () => {
  it("suggests a supported currency for every country in the list", () => {
    for (const c of COUNTRIES) {
      const cur = currencyForCountry(c.code);
      expect(cur, c.code).toBeTruthy();
      expect(CURRENCIES.some((x) => x.code === cur), `${c.code} -> ${cur}`).toBe(true);
    }
  });

  it("every offered currency has a known number of decimals", () => {
    for (const c of CURRENCIES) expect(isSupportedCurrency(c.code), c.code).toBe(true);
    expect(minorUnitExponent("JPY")).toBe(0);
    expect(minorUnitExponent("OMR")).toBe(3);
  });

  it("every offered time zone is real, unique and points at a listed country or UTC", () => {
    expect(new Set(COMMON_TIMEZONES).size).toBe(COMMON_TIMEZONES.length);
    for (const tz of COMMON_TIMEZONES) {
      expect(() => new Intl.DateTimeFormat("en", { timeZone: tz }), tz).not.toThrow();
      if (tz !== "UTC") expect(COUNTRIES.some((c) => c.code === TIMEZONE_COUNTRY[tz]), tz).toBe(true);
    }
  });

  it("keeps the original 15 time zones first, in order", () => {
    expect(COMMON_TIMEZONES.slice(0, 3)).toEqual(["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore"]);
    expect(COMMON_TIMEZONES[14]).toBe("UTC");
  });

  it("maps old time zone names to current ones", () => {
    expect(suggestedTimezone("Asia/Saigon")).toBe("Asia/Ho_Chi_Minh");
    expect(suggestedTimezone("Europe/Paris")).toBe("Europe/Paris");
    expect(suggestedTimezone("Mars/Olympus")).toBeUndefined();
  });

  it("knows a country's usual currency", () => {
    expect(currencyForCountry("de")).toBe("EUR");
    expect(currencyForCountry("GB")).toBe("GBP");
    expect(currencyForCountry(null)).toBeNull();
    expect(Object.keys(COUNTRY_CURRENCY).length).toBe(COUNTRIES.length);
  });

  it("Finn gets local terms for the UK, Canada and Australia", () => {
    expect(regionGuidance({ country: "GB", currency: "GBP" })).toContain("ISAs");
    expect(regionGuidance({ country: "CA", currency: "CAD" })).toContain("TFSA");
    expect(regionGuidance({ country: "AU", currency: "AUD" })).toContain("superannuation");
    expect(regionGuidance({ country: "FR", currency: "EUR" })).toContain("own currency");
  });
});
