import { afterEach, describe, expect, it, vi } from "vitest";
import { logWebhook } from "./webhook-log";

afterEach(() => vi.restoreAllMocks());

describe("webhook log line", () => {
  it("is one JSON line with the provider, the outcome, the status and the event type and id", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    logWebhook("razorpay", "applied", 200, { type: "subscription.activated", eventId: "evt_1" });
    expect(info).toHaveBeenCalledTimes(1);
    expect(JSON.parse(info.mock.calls[0][0] as string)).toEqual({ event: "billing.webhook", provider: "razorpay", result: "applied", status: 200, type: "subscription.activated", eventId: "evt_1" });
  });
  it("makes a signature failure and a server failure stand out as warnings", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    logWebhook("paypal", "invalid_signature", 400);
    logWebhook("paypal", "failed", 500);
    expect(warn).toHaveBeenCalledTimes(2);
  });
  it("never writes anything but short identifier-shaped values, so a hostile body cannot put text or personal data in the log", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    logWebhook("paypal", "ignored", 200, { type: "person@example.com wants 500 rupees", eventId: { email: "a@b.c" } });
    const line = JSON.parse(info.mock.calls[0][0] as string);
    expect(line.type).toBeUndefined();
    expect(line.eventId).toBeUndefined();
    expect(JSON.stringify(line)).not.toMatch(/@|rupees/);
  });
});
