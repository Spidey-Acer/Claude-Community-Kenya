/**
 * The New Year countdown's sums: when midnight is, what the clock reads, and
 * which days the site points at it. Pure, so midnight itself can be tested.
 */

/** Friday 1 January 2027, 00:00 in Nairobi (UTC+3, no daylight saving). */
export const NEW_YEAR_AT = Date.parse("2027-01-01T00:00:00+03:00");
export const NEW_YEAR = 2027;

const HOUR_MS = 60 * 60 * 1000;

/** From this many seconds the clock gives way to one large number. */
export const LAST_SECONDS = 10;

export interface Countdown {
  hours: number;
  minutes: number;
  seconds: number;
  /** Whole seconds still to run. Zero means the year has turned. */
  left: number;
}

/**
 * Rounds up, so "1" stays on screen for its whole second and zero falls on
 * midnight itself. Rounding down would show zero a second early.
 */
export function countdownAt(now: number): Countdown {
  const left = Math.max(0, Math.ceil((NEW_YEAR_AT - now) / 1000));
  return {
    hours: Math.floor(left / 3600),
    minutes: Math.floor((left % 3600) / 60),
    seconds: left % 60,
    left,
  };
}

/** How long until the reading changes, or null once the year has turned. */
export function untilNextChange(now: number): number | null {
  const ms = NEW_YEAR_AT - now;
  if (ms <= 0) return null;
  return ms % 1000 || 1000;
}

/** The home page points at the countdown for New Year's Eve and New Year's Day, Nairobi time. */
export function isNewYearSeason(now: number): boolean {
  return now >= NEW_YEAR_AT - 24 * HOUR_MS && now < NEW_YEAR_AT + 24 * HOUR_MS;
}

/** The time of this request when the home page should point at the countdown, else null. */
export function newYearVisit(): number | null {
  const now = Date.now();
  return isNewYearSeason(now) ? now : null;
}

/** The longest rehearsal: long enough to walk from the laptop to the back of the room. */
const MAX_REHEARSAL_SECONDS = 600;

/**
 * `?rehearse=15` runs the real page from fifteen seconds before midnight, so the
 * projector can be tried before the night. Anything else is the real clock.
 */
export function rehearsalSeconds(value: string | string[] | undefined): number | null {
  if (typeof value !== "string" || !/^\d{1,3}$/.test(value)) return null;
  const seconds = Number(value);
  return seconds >= 1 && seconds <= MAX_REHEARSAL_SECONDS ? seconds : null;
}

/** Midnight in Nairobi on the visitor's own clock, or null when theirs reads the same. */
export function visitorsMidnight(timeZone?: string): string | null {
  const read = (zone?: string) =>
    new Intl.DateTimeFormat("en-US", {
      weekday: "long", hour: "numeric", minute: "2-digit", hour12: true, timeZone: zone,
    }).format(NEW_YEAR_AT);
  const theirs = read(timeZone);
  return theirs === read("Africa/Nairobi") ? null : theirs;
}
