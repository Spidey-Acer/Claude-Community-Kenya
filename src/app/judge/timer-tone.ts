const WARN_AT_SECONDS = 60;
const URGENT_AT_SECONDS = 10;

/**
 * How the pitch clock is painted. The last minute is a filled block, because
 * clay and the error red are too close to tell apart as text.
 */
export function timerTone(remainingSeconds: number | null): string {
  if (remainingSeconds === null) return "text-ink-muted";
  if (remainingSeconds <= URGENT_AT_SECONDS) return "text-error";
  if (remainingSeconds <= WARN_AT_SECONDS) return "rounded-ctl bg-band-bg px-2 text-on-band";
  return "text-ink";
}
