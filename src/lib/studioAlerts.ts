export const ALERT_COOLDOWN_MS = 60 * 60 * 1000;

export function ccuSwing(previous: number, current: number) {
  if (previous === current) return 0;
  return (current - previous) / Math.max(Math.abs(previous), 1);
}

/** Discord alerts fire only beyond 20%, never at exactly 20%. */
export function shouldAlertCcu(previous: number, current: number, lastAlertAt: number | null, now: number) {
  return Math.abs(ccuSwing(previous, current)) > 0.2 &&
    (lastAlertAt === null || now - lastAlertAt >= ALERT_COOLDOWN_MS);
}

export function shouldDisableDestination(status: number) {
  return status === 401 || status === 404 || status === 410;
}
