import { describe, expect, it } from "vitest";
import { LaneError, withApiLane } from "../../supabase/functions/_shared/api-queue";

function lane(states: string[], plan = "free") {
  let time = 0, releases = 0;
  const sleeps: number[] = [];
  return { sleeps, releases: () => releases, options: {
    plan, delay: 1500, signal: new AbortController().signal, now: () => time,
    enter: async () => states.shift() ?? "waiting",
    release: async () => { releases++; },
    sleep: async (ms: number) => { sleeps.push(ms); time += ms; },
  } };
}
describe("API lane enforcement", () => {
  it("waits its turn then applies the free 15-second floor and releases", async () => {
    const l = lane(["waiting", "ready"]);
    expect(await withApiLane(l.options, async () => 42)).toBe(42);
    expect(l.sleeps).toEqual([3000, 15000]);
    expect(l.releases()).toBe(1);
  });
  it("times out after 90 seconds and releases waiting tickets", async () => {
    const l = lane([]);
    await expect(withApiLane(l.options, async () => 42)).rejects.toMatchObject({ code: "queue_timeout" });
    expect(l.sleeps.reduce((a,b) => a+b,0)).toBe(90000);
    expect(l.releases()).toBe(1);
  });
  it("rejects full queues and blocked keys without running work", async () => {
    for (const [state, code] of [["full","queue_full"],["blocked","suspended"]]) {
      const l = lane([state]); let ran = false;
      await expect(withApiLane(l.options, async () => { ran=true; })).rejects.toEqual(new LaneError(code as "queue_full" | "suspended"));
      expect(ran).toBe(false); expect(l.releases()).toBe(1);
    }
  });
  it("releases after upstream failure", async () => {
    const l = lane(["ready"]);
    await expect(withApiLane(l.options, async () => { throw new Error("upstream"); })).rejects.toThrow("upstream");
    expect(l.releases()).toBe(1);
  });
  it("paid work uses only its administrator delay without entering the queue", async () => {
    const l = lane([], "api-studio");
    expect(await withApiLane(l.options, async () => "ok")).toBe("ok");
    expect(l.sleeps).toEqual([1500]); expect(l.releases()).toBe(0);
  });
});