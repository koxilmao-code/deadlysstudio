import { meetsTier, type SubRow } from "./access.ts";
import { avgCcu, momentum, monthlyRevenue, periods, playerHours, robuxFor, unitFor, visitsPerDay, DEVEX_USD_PER_ROBUX, type Point, type Range } from "./report-metrics.ts";

export function protectedMetrics(history: Point[], range: Range, signedIn: boolean, subscription: SubRow | null, now = Date.now()) {
  return {
    engagement: signedIn ? { hours: playerHours(history), momentum: momentum(history), visitsPerDay: visitsPerDay(history) } : null,
    revenue: signedIn && meetsTier(subscription, "starter", now) ? {
      monthly: monthlyRevenue(avgCcu(history)),
      bars: periods(history, unitFor(range), now).map((p) => ({ t: p.start, v: robuxFor(p.hours) * DEVEX_USD_PER_ROBUX, partial: p.partial })),
    } : null,
  };
}

export function parseGameId(value: string | undefined): number | null {
  if (!value || !/^[1-9]\d{0,14}$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}