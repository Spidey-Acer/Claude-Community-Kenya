/**
 * The site's clock, read from a phone. Phones in the room can be minutes out,
 * and midnight has to land on all of them together, so the countdown runs on the
 * server's time and never on `Date.now()`.
 */

export interface ClockReading {
  /** The server's time, in ms, at `heardAt`. */
  serverAt: number;
  /** `performance.now()` at that moment: it does not move when the phone's clock is changed. */
  heardAt: number;
}

interface Sample {
  serverAt: number;
  sentAt: number;
  heardAt: number;
}

const SAMPLES = 3;
const TIMEOUT_MS = 4000;

/**
 * The quickest answer is the most exact, because less of its journey is
 * unknown. The reply is taken to have spent half the round trip on the way back.
 */
export function bestReading(samples: readonly Sample[]): ClockReading | null {
  const trip = (s: Sample) => s.heardAt - s.sentAt;
  const usable = samples.filter((s) => Number.isFinite(s.serverAt) && trip(s) >= 0);
  if (usable.length === 0) return null;
  const best = usable.reduce((a, b) => (trip(b) < trip(a) ? b : a));
  return { serverAt: best.serverAt + trip(best) / 2, heardAt: best.heardAt };
}

export function timeOn(reading: ClockReading): number {
  return reading.serverAt + (performance.now() - reading.heardAt);
}

async function ask(): Promise<Sample | null> {
  const giveUp = new AbortController();
  const timer = setTimeout(() => giveUp.abort(), TIMEOUT_MS);
  try {
    const sentAt = performance.now();
    const response = await fetch("/api/time", { cache: "no-store", signal: giveUp.signal });
    const heardAt = performance.now();
    if (!response.ok) return null;
    const { now } = (await response.json()) as { now?: unknown };
    return typeof now === "number" ? { serverAt: now, sentAt, heardAt } : null;
  } catch {
    // Offline or slow. The clock already running stays in charge.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Asks the server for the time. Null when it could not be reached. */
export async function readServerClock(): Promise<ClockReading | null> {
  const samples: Sample[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    const sample = await ask();
    if (sample) samples.push(sample);
    // One failure on a venue's network is usually followed by more.
    else if (i === 0) return null;
  }
  return bestReading(samples);
}
