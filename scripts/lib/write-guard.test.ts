import { describe, expect, it } from "vitest";
import { assertSafeWriteTarget, classifyTarget, PRODUCTION_PROJECT_REFS } from "./write-guard.mjs";

const PROD = `https://${PRODUCTION_PROJECT_REFS[0]}.supabase.co`;
const STAGING = "https://abcdefghijklmnopqrst.supabase.co";

describe("write guard", () => {
  it("allows a database on this machine", () => {
    for (const u of ["http://127.0.0.1:54321", "http://localhost:54321", "http://[::1]:54321", "http://host.docker.internal:54321", "http://db.localhost"]) expect(() => assertSafeWriteTarget(u, { env: {} })).not.toThrow();
  });

  it("refuses production, with or without an allow-list entry", () => {
    expect(() => assertSafeWriteTarget(PROD, { env: {} })).toThrow(/PRODUCTION/);
    expect(() => assertSafeWriteTarget(PROD, { env: { FINTRACK_WRITE_ALLOWLIST: PRODUCTION_PROJECT_REFS[0] } })).toThrow(/PRODUCTION/);
    expect(() => assertSafeWriteTarget(PROD.toUpperCase(), { env: { FINTRACK_WRITE_ALLOWLIST: PRODUCTION_PROJECT_REFS[0].toUpperCase() } })).toThrow(/PRODUCTION/);
  });

  it("refuses a hosted project that is not allow-listed, and allows one that is", () => {
    expect(() => assertSafeWriteTarget(STAGING, { env: {} })).toThrow(/not in FINTRACK_WRITE_ALLOWLIST/);
    expect(() => assertSafeWriteTarget(STAGING, { env: { FINTRACK_WRITE_ALLOWLIST: "someother,abcdefghijklmnopqrst" } })).not.toThrow();
    expect(() => assertSafeWriteTarget(STAGING, { env: { FINTRACK_WRITE_ALLOWLIST: " ABCDEFGHIJKLMNOPQRST " } })).not.toThrow();
  });

  it("fails closed on a missing, malformed or unknown URL", () => {
    expect(() => assertSafeWriteTarget(undefined, { env: {} })).toThrow(/no database URL/);
    expect(() => assertSafeWriteTarget("", { env: {} })).toThrow(/no database URL/);
    expect(() => assertSafeWriteTarget("not a url", { env: {} })).toThrow();
    expect(() => assertSafeWriteTarget("https://example.com", { env: { FINTRACK_WRITE_ALLOWLIST: "example.com" } })).toThrow(/neither a local database/);
  });

  it("cannot be fooled by a look-alike host", () => {
    expect(classifyTarget(`https://${PRODUCTION_PROJECT_REFS[0]}.supabase.co.evil.test`).kind).toBe("unknown");
    expect(classifyTarget("https://localhost.evil.test").kind).toBe("unknown");
    expect(classifyTarget(`https://evil.test/${PRODUCTION_PROJECT_REFS[0]}`).kind).toBe("unknown");
  });
});
