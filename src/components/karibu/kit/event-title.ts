/**
 * Event title and date helpers for the kit's EventRow and EventTicket.
 *
 * Why: event titles in the data carry the city ("Nairobi | Claude Meetup"),
 * which the row already shows in its meta line, and the row's date stub needs
 * a day and a short month read straight from `YYYY-MM-DD` (no `Date`, so no
 * timezone can shift the day).
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})/;
const CITY_SEPARATOR = " | ";

/**
 * Removes a leading "<city> | " or trailing " | <city>" (case-insensitive).
 * Returns the title unchanged when nothing matches or stripping would leave it empty.
 */
export function splitEventTitle(title: string, city: string): string {
  const cityKey = city.trim().toLowerCase();
  if (!title || !cityKey) return title;
  const lower = title.toLowerCase();
  let stripped = title;
  if (lower.startsWith(cityKey + CITY_SEPARATOR)) {
    stripped = title.slice(cityKey.length + CITY_SEPARATOR.length);
  } else if (lower.endsWith(CITY_SEPARATOR + cityKey)) {
    stripped = title.slice(0, title.length - cityKey.length - CITY_SEPARATOR.length);
  }
  stripped = stripped.trim();
  return stripped ? stripped : title;
}

/** Day of month ("24") and short month ("Oct") of a `YYYY-MM-DD` date; empty strings when it is not a real date. */
export function eventDayMonth(date: string): { day: string; month: string } {
  const match = DATE_PATTERN.exec(date);
  if (!match) return { day: "", month: "" };
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  const isReal = check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
  return isReal ? { day: String(day), month: MONTHS[month - 1] } : { day: "", month: "" };
}

/** The cities CCK runs events in; the em dash form only counts a trailing word from this set. */
const EVENT_CITIES = new Set(["Nairobi", "Mombasa", "Kisumu"]);

/**
 * Splits a title that carries a one-word place on either side of " | ", or
 * after an em dash ("Nairobi | Fable 5.1 Build Day", "Claude For Everyone | Mombasa",
 * "Claude Conversations — Nairobi") into the
 * title and the place, for surfaces that do not know the city (report cards).
 * A title without that shape comes back whole with `city: null`.
 */
export function splitTitleCity(raw: string): { title: string; city: string | null } {
  const leading = /^([A-Za-z]+) \| (.+)$/.exec(raw);
  if (leading) return { title: leading[2].trim(), city: leading[1] };
  const trailing = /^(.+) \| ([A-Za-z]+)$/.exec(raw);
  if (trailing) return { title: trailing[1].trim(), city: trailing[2] };
  const dashed = /^(.+) — ([A-Za-z]+)$/.exec(raw);
  if (dashed && EVENT_CITIES.has(dashed[2])) return { title: dashed[1].trim(), city: dashed[2] };
  return { title: raw, city: null };
}
