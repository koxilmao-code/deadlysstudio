import { QUEUE_WINDOW_MS, responseDelay } from "./api-speed.ts";

export class LaneError extends Error {
  constructor(public code: "queue_timeout" | "queue_full" | "suspended" | "cancelled") { super(code); }
}

export async function withApiLane<T>(options: {
  plan: string; delay: number; signal: AbortSignal;
  enter: () => Promise<string>; release: () => Promise<void>;
  sleep: (ms: number) => Promise<void>; now?: () => number;
}, work: () => Promise<T>): Promise<T> {
  const now = options.now ?? Date.now;
  const deadline = now() + QUEUE_WINDOW_MS;
  try {
    if (options.plan === "free") {
      for (;;) {
        if (options.signal.aborted) throw new LaneError("cancelled");
        if (now() >= deadline) throw new LaneError("queue_timeout");
        const state = await options.enter();
        if (state === "ready") break;
        if (state === "blocked") throw new LaneError("suspended");
        if (state === "full") throw new LaneError("queue_full");
        await options.sleep(Math.min(3000, deadline - now()));
      }
    }
    const delay = responseDelay(options.plan, options.delay);
    if (delay) await options.sleep(delay);
    if (options.signal.aborted) throw new LaneError("cancelled");
    return await work();
  } finally {
    if (options.plan === "free") await options.release();
  }
}