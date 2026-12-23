/** Longer than any market closure, so a quiet weekend is not flagged. */
const STALE_AFTER_DAYS = 6;

/** Calendar days between the last bar and today, in UTC. */
export function barAgeDays(lastDate: string, today = new Date()): number {
  const last = Date.parse(`${lastDate}T00:00:00Z`);
  const now = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.floor((now - last) / 86_400_000);
}

export function isStale(lastDate: string, today?: Date): boolean {
  return barAgeDays(lastDate, today) > STALE_AFTER_DAYS;
}

/** "2026-09-02 · 1 day old": makes a stalled refresh obvious at a glance. */
export function describeCoverage(lastDate: string, today?: Date): string {
  const days = barAgeDays(lastDate, today);
  if (!Number.isFinite(days)) return lastDate;
  if (days <= 0) return `${lastDate} · today`;
  if (days === 1) return `${lastDate} · 1 day old`;
  if (days < 90) return `${lastDate} · ${days} days old`;
  return `${lastDate} · ${Math.floor(days / 30)} months old`;
}
