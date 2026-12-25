/** "in 6 days", then hours, then minutes. Pure, so the server and the ticking client agree. */
const ZONE_OFFSET = 3 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const nairobiDay = (ms: number) => Math.floor((ms + ZONE_OFFSET) / DAY);
const plural = (n: number, word: string) => `in ${n} ${word}${n === 1 ? "" : "s"}`;

export function countdownLabel(target: Date, now: Date): string {
  const left = target.getTime() - now.getTime();
  if (left <= 0) return "now";
  if (left >= DAY) return plural(Math.max(1, nairobiDay(target.getTime()) - nairobiDay(now.getTime())), "day");
  if (left >= HOUR) return plural(Math.floor(left / HOUR), "hour");
  return plural(Math.max(1, Math.ceil(left / 60000)), "minute");
}

/** When an event starts in Nairobi: the first clock time in its time text, else 00:00 on its day. */
export function eventStart(date: string, time?: string | null): Date {
  const match = time?.match(/(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?\s?m\b/i) ?? null;
  const day24 = match ? null : (time?.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/) ?? null);
  let hour = 0;
  let minute = 0;
  if (match) {
    hour = (Number(match[1]) % 12) + (match[3].toLowerCase() === "p" ? 12 : 0);
    minute = Number(match[2] ?? 0);
  } else if (day24) {
    hour = Number(day24[1]);
    minute = Number(day24[2]);
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return new Date(`${date}T${pad(hour)}:${pad(minute)}:00+03:00`);
}
