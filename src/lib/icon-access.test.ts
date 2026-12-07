import { describe, expect, it } from "vitest";
import { iconExportAllowed } from "../../supabase/functions/_shared/icon-access";
import type { SubRow } from "../../supabase/functions/_shared/access";

const now = Date.UTC(2026, 11, 7);
const sub = (tier: SubRow["tier"], end = now + 86400000): SubRow => ({ tier, status: "active", current_period_end: new Date(end).toISOString(), stripe_subscription_id: "sub_test" });
describe("server icon-export access", () => {
  it("denies guests and Free all exports", () => {
    expect(iconExportAllowed(null, "single", 512, now)).toBe(false);
    expect(iconExportAllowed(sub("free"), "pack", 512, now)).toBe(false);
  });
  it("Starter can export one 512 icon but cannot create packs", () => {
    expect(iconExportAllowed(sub("starter"), "single", 512, now)).toBe(true);
    expect(iconExportAllowed(sub("starter"), "pack", 512, now)).toBe(false);
    expect(iconExportAllowed(sub("starter"), "single", 1024, now)).toBe(false);
  });
  it.each(["premium", "enterprise"] as const)("%s can create 1024 countdown packs", (tier) => {
    expect(iconExportAllowed(sub(tier), "pack", 1024, now)).toBe(true);
  });
  it("expired Premium cannot create packs", () => {
    expect(iconExportAllowed(sub("premium", now - 1), "pack", 1024, now)).toBe(false);
  });
});