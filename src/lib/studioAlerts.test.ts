import { describe, expect, it } from "vitest";
import { ALERT_COOLDOWN_MS, ccuSwing, shouldAlertCcu, shouldDisableDestination } from "./studioAlerts";

describe("Studio Discord alert rules", () => {
  it("fires beyond a 20% spike or drop, but not at exactly 20%", () => {
    expect(shouldAlertCcu(100, 121, null, Date.now())).toBe(true);
    expect(shouldAlertCcu(100, 79, null, Date.now())).toBe(true);
    expect(shouldAlertCcu(100, 120, null, Date.now())).toBe(false);
    expect(shouldAlertCcu(100, 80, null, Date.now())).toBe(false);
  });

  it("debounces each CCU alert for 60 minutes", () => {
    const now = Date.now();
    expect(shouldAlertCcu(100, 150, now - ALERT_COOLDOWN_MS + 1, now)).toBe(false);
    expect(shouldAlertCcu(100, 150, now - ALERT_COOLDOWN_MS, now)).toBe(true);
  });

  it("handles a zero-player baseline without dividing by zero", () => {
    expect(ccuSwing(0, 10)).toBe(10);
    expect(shouldAlertCcu(0, 0, null, Date.now())).toBe(false);
  });

  it("disables only deleted or unauthorized Discord destinations", () => {
    expect([401, 404, 410].every(shouldDisableDestination)).toBe(true);
    expect([400, 429, 500].some(shouldDisableDestination)).toBe(false);
  });
});
