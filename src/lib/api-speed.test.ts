import { describe, expect, it } from "vitest";
import { FREE_DELAY_MS, QUEUE_WINDOW_MS, responseDelay, validKeyDelay, monthlyQuota } from "../../supabase/functions/_shared/api-speed";

describe("API speed policy", () => {
  it("free has a hard 500 monthly allowance", () => expect(monthlyQuota("free")).toBe(500));
  it("free always waits at least 15 seconds even at full speed", () => {
    expect(responseDelay("free", 0)).toBe(15_000);
    expect(responseDelay("free", 5_000)).toBe(FREE_DELAY_MS);
  });
  it("paid keys support full speed, throttled and crawl", () => {
    expect(responseDelay("api-starter", 0)).toBe(0);
    expect(responseDelay("api-studio", 1_500)).toBe(1_500);
    expect(responseDelay("api-enterprise", 5_000)).toBe(5_000);
  });
  it("rejects invalid administrator delays", () => {
    for (const value of [-1, 5_001, 1.5, NaN, Infinity]) expect(validKeyDelay(value)).toBe(false);
    expect(validKeyDelay(1_500)).toBe(true);
  });
  it("bounds free waiting to 90 seconds", () => expect(QUEUE_WINDOW_MS).toBe(90_000));
});