import { parseEventDate } from "../kit/event-format";

/** "28 November 2026"; the stored text when it is not a date. */
export function formatDay(date: string): string {
  return parseEventDate(date)?.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) ?? date;
}
