import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("/api/health", () => {
  it("names the build, carries no secrets and is never cached", async () => {
    const res = GET();
    const body = await res.json();
    expect(body).toMatchObject({ ok: true });
    expect(typeof body.sha).toBe("string");
    expect(typeof body.builtAt).toBe("string");
    expect(Object.keys(body).sort()).toEqual(["builtAt", "env", "ok", "sha"]);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});
