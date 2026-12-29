/**
 * Whether entries are open, judged by the server's clock as it was last heard
 * from, so a phone with the wrong time still opens and closes on the minute.
 * The server remains the judge of every save.
 */

export type Phase = "not_open" | "open" | "closed";

export interface EntryClock {
  state: Phase;
  openAt: string | null;
  closeAt: string | null;
  /** The server's time in its last answer. */
  serverAt: number;
  /** `performance.now()` when that answer arrived: it does not move when the phone's clock is changed. */
  heardAt: number;
}

export function serverNow(clock: EntryClock | null): number {
  return clock ? clock.serverAt + (performance.now() - clock.heardAt) : Date.now();
}

/** Only an opening that was still to come when the server answered opens the form here: a draft event stays shut. */
function opensAt(clock: EntryClock): number | null {
  const openAt = clock.openAt ? Date.parse(clock.openAt) : NaN;
  return clock.state === "not_open" && openAt > clock.serverAt ? openAt : null;
}

export function phaseAt(clock: EntryClock, now: number): Phase {
  if (clock.state === "closed") return "closed";
  if (clock.closeAt && now >= Date.parse(clock.closeAt)) return "closed";
  const openAt = opensAt(clock);
  if (openAt !== null) return now >= openAt ? "open" : "not_open";
  return clock.state;
}

/** The next moment the phase changes, or null when none is coming. */
export function nextChange(clock: EntryClock, now: number): number | null {
  const moments = [opensAt(clock), clock.closeAt && clock.state !== "closed" ? Date.parse(clock.closeAt) : null];
  const coming = moments.filter((moment): moment is number => moment !== null && moment > now);
  return coming.length > 0 ? Math.min(...coming) : null;
}
