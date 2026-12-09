/**
 * EventTicket: the next event as a ticket, a toned card since the UI redesign
 * (the city sets the tone). A date stub at the left with a
 * dashed divider, then title, "Day, time · Venue, City" and the one primary
 * action. The button is the only link, so the ticket never nests anchors.
 */

import type { Event } from "@/lib/types";
import { cityTone, toneClass } from "@/lib/tones";
import { Button } from "./Button";
import { eventDayMonth, splitEventTitle } from "./event-title";
import { formatDate, parseEventDate } from "./event-format";

interface EventTicketProps {
  event: Event;
  href: string;
  actionLabel: string;
}

/** "Saturday, 9:00 AM · Venue, City"; parts that are missing are left out. */
function whenAndWhere(event: Event, weekday: string): string {
  const when = [weekday, event.time].filter(Boolean).join(", ");
  const where = [event.venue, event.city].filter(Boolean).join(", ");
  return [when, where].filter(Boolean).join(" · ");
}

export function EventTicket({ event, href, actionLabel }: EventTicketProps) {
  const { day, month } = eventDayMonth(event.date);
  const parsed = parseEventDate(event.date);
  const weekday = parsed ? formatDate(parsed, { weekday: "long" }) : "";
  const shortWeekday = parsed ? formatDate(parsed, { weekday: "short" }) : "";
  return (
    <article className={`cck-card cck-card-flush !grid min-h-[84px] grid-cols-[72px_minmax(0,1fr)] !gap-0 ${toneClass(cityTone(event.city))}`}>
      <div className="flex flex-col items-center justify-center border-r-2 border-dashed border-sand-2 py-3 leading-none">
        <span className="font-inter text-caption font-medium text-clay">{month}</span>
        <span className="my-1 font-display text-title font-medium tabular-nums text-ink">{day}</span>
        <span className="font-inter text-caption text-ink-muted">{shortWeekday}</span>
      </div>
      <div className="flex min-w-0 flex-col gap-1 p-3.5">
        <h3 className="cck-card-title break-words !text-subtitle">
          {splitEventTitle(event.title, event.city)}
        </h3>
        <p className="break-words font-inter text-small text-ink-soft">{whenAndWhere(event, weekday)}</p>
        <Button href={href} className="mt-3 w-full !bg-ink !text-[var(--t-bg)] hover:opacity-90">
          {actionLabel}
        </Button>
      </div>
    </article>
  );
}
