/** Dates as people say them, always in Nairobi time so server and phone agree. */
const ZONE = "Africa/Nairobi";

/** "Thursday 31 December" */
export function dayLabel(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: ZONE }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")}`;
}

/** "Thursday" */
export const weekdayLabel = (date: Date) => new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: ZONE }).format(date);

/** "5 PM", "8:30 PM": minutes only when there are some. */
export const clockLabel = (date: Date) =>
  new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: ZONE })
    .format(date)
    .replace(":00", "")
    .replace(/\s/g, " ");

/** "Thursday 31 December, 5 PM" */
export const deadlineLabel = (date: Date) => `${dayLabel(date)}, ${clockLabel(date)}`;

/** An event's stored `YYYY-MM-DD`; anything else is shown as it is. */
export function eventDateLabel(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T12:00:00+03:00`);
  return Number.isNaN(date.getTime()) ? value : dayLabel(date);
}
