import { describe, expect, it } from "vitest";
import { parseGameId, protectedMetrics } from "../../supabase/functions/_shared/report-access";
import type { SubRow } from "../../supabase/functions/_shared/access";

const now = Date.UTC(2026, 11, 7);
const history = [0, 1].map((hour) => ({ captured_at: new Date(now + hour * 3600000).toISOString(), playing: 100, visits: hour * 10, favorites: 0, up_votes: 0, down_votes: 0 }));
const subscription = (tier: SubRow["tier"], end = now + 86400000): SubRow => ({ tier, status: "active", current_period_end: new Date(end).toISOString(), stripe_subscription_id: "sub_test" });

describe("report entitlements", () => {
  it("withholds engagement and earnings from guests", () => {
    expect(protectedMetrics(history, "24h", false, subscription("premium"), now)).toEqual({ engagement: null, revenue: null });
  });
  it("gives Free engagement but no earnings", () => {
    const result = protectedMetrics(history, "24h", true, subscription("free"), now);
    expect(result.engagement?.hours).toBe(100);
    expect(result.revenue).toBeNull();
  });
  it.each(["starter", "premium", "enterprise"] as const)("gives active %s earnings", (tier) => {
    expect(protectedMetrics(history, "24h", true, subscription(tier), now).revenue?.monthly.robux).toBe(86400);
  });
  it("withholds earnings from expired Starter", () => {
    expect(protectedMetrics(history, "24h", true, subscription("starter", now - 1), now).revenue).toBeNull();
  });
});

describe("game identifiers", () => {
  it("accepts positive numeric universe IDs", () => expect(parseGameId("123456789")).toBe(123456789));
  it.each([undefined, "0", "-1", "1.5", "01", "9999999999999999", "https://example.com", "123&universeIds=456"])("rejects %s", (value) => expect(parseGameId(value)).toBeNull());
});