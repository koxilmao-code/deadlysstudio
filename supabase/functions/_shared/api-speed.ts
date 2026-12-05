export const FREE_DELAY_MS = 15_000;
export const QUEUE_WINDOW_MS = 90_000;
export const MAX_KEY_DELAY_MS = 5_000;

export function validKeyDelay(value: number) {
  return Number.isInteger(value) && value >= 0 && value <= MAX_KEY_DELAY_MS;
}

export function responseDelay(plan: string, keyDelay: number) {
  const delay = validKeyDelay(keyDelay) ? keyDelay : 0;
  return plan === "free" ? Math.max(FREE_DELAY_MS, delay) : delay;
}

export function monthlyQuota(plan: string) {
  return ({ free: 500, "api-starter": 50_000, "api-studio": 250_000, "api-enterprise": 1_000_000 } as Record<string, number>)[plan] ?? 500;
}