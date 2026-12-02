import { describe, expect, it } from "vitest";
import { usagePct } from "./devapi";
import { API_PLANS } from "@/data/plans";

describe("developer api", () => {
  it("free plan is 500 requests with 1 key", () => {
    const f = API_PLANS.find((p) => p.id === "free")!;
    expect(f.requests).toMatch(/^500 /);
    expect(f.keys).toBe("1 key");
  });
  it("usage percent clamps and handles zero quota", () => {
    expect(usagePct(250, 500)).toBe(50);
    expect(usagePct(900, 500)).toBe(100);
    expect(usagePct(5, 0)).toBe(0);
  });
});
