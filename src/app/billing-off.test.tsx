import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/landing/PublicPage", () => ({ PublicPage: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const pricing = async () => renderToStaticMarkup(((await import("./pricing/page")).default)());

describe("pricing page and BILLING_ENABLED", () => {
  it("with billing on it shows both plans, the trial and the questions about it", async () => {
    const html = await pricing();
    expect(html).toContain("FinTrack One");
    expect(html).toContain("free trial");
    expect(html).toContain("Start your 5-day free trial");
  });
  it("with billing off it shows FinTrack Free only: no One plan, no trial button, no price, no trial questions", async () => {
    vi.stubEnv("BILLING_ENABLED", "false");
    const html = await pricing();
    expect(html).toContain("FinTrack Free");
    expect(html).toContain("Paid plans are not available yet.");
    expect(html).toContain("Start free");
    expect(html).not.toMatch(/FinTrack One|free trial|Start your|authorisation/i);
    expect(html).not.toContain("149");
  });
});

describe("Finn's allowance cards and BILLING_ENABLED", () => {
  it("the limit card offers FinTrack One and the trial only while billing is on", async () => {
    const { LimitCard } = await import("@/components/app/FinnUsage");
    const on = renderToStaticMarkup(<LimitCard plan="free" kind="window" perDay={40} perWindow={20} windowHours={5} />);
    expect(on).toContain("/app/checkout");
    const off = renderToStaticMarkup(<LimitCard plan="free" kind="window" perDay={40} perWindow={20} windowHours={5} billingOff />);
    expect(off).not.toMatch(/checkout|FinTrack One|trial/i);
    expect(off).toContain("You can still record what you spent");
  });
  it("the meter has no upgrade link when billing is off", async () => {
    const { UsageMeter } = await import("@/components/app/FinnUsage");
    const quota = { plan: "free" as const, questionsPerDay: 40, questionsToday: 38, tokensPerMonth: 1, tokensMonth: 0, window: { per: 20, hours: 5, used: 19, freesAt: null } };
    expect(renderToStaticMarkup(<UsageMeter quota={quota} used={38} windowUsed={19} />)).toContain("/app/checkout");
    expect(renderToStaticMarkup(<UsageMeter quota={{ ...quota, billingOff: true }} used={38} windowUsed={19} />)).not.toContain("/app/checkout");
  });
  it("the upgrade prompt on a locked feature says it is not available yet and sends no one to billing", async () => {
    const { UpgradePrompt } = await import("@/components/app/ui");
    const off = renderToStaticMarkup(<UpgradePrompt feature="forecast" billingOff />);
    expect(off).toContain("is not available yet");
    expect(off).not.toMatch(/href="\/app\/billing"|free\b/i);
  });
});

describe("home page and BILLING_ENABLED", () => {
  const home = async () => renderToStaticMarkup(await (await import("./page")).default());
  it("with billing off the pricing section shows Free only and the trial question is gone", async () => {
    vi.stubEnv("BILLING_ENABLED", "false");
    const html = await home();
    expect(html).toContain("Paid plans are not available yet.");
    expect(html).not.toMatch(/free trial|Start your|FinTrack One/i);
  });
  it("with billing on it still shows the trial", async () => {
    expect(await home()).toContain("free trial");
  });
});
