/**
 * EventTicket: an event as a paper ticket. A date stub, a row of holes, then
 * the event.
 *
 * With `actionLabel` it is the large ticket for the next event, and its button
 * is the only link. Without one it is a small ticket and the whole of it links.
 */

import Link from "next/link";
import type { Event } from "@/lib/types";
import styles from "../objects/Objects.module.css";
import { Button } from "./Button";
import { Slab } from "./Slab";
import { eventDayMonth, splitEventTitle } from "./event-title";
import { formatDay, tieTime } from "@/lib/dates";
import { isOnNow } from "@/lib/events/event-list";
import { parseEventDate, TYPE_LABEL } from "./event-format";

interface EventTicketProps {
  event: Event;
  href: string;
  actionLabel?: string;
}

export function DateStub({ date }: { date: string }) {
  const { day, month } = eventDayMonth(date);
  return (
    <time dateTime={date} className={styles.stub}>
      <b>{day}</b> <span>{month}</span>{" "}
      {parseEventDate(date) && <span>{formatDay(date, "weekday-short").slice(0, 3)}</span>}
    </time>
  );
}

export function EventTicket({ event, href, actionLabel }: EventTicketProps) {
  const title = splitEventTitle(event.title, event.city);
  // The large ticket says "Sold out" on its button.
  const meta = [isOnNow(event) && "On now", !actionLabel && event.status === "sold-out" && "Sold out", event.city, TYPE_LABEL[event.type]].filter(Boolean).join(" · ");
  if (!actionLabel) {
    return (
      <Link href={href} className={styles.ticketLink}>
        <Slab form="ticket" flat>
          <div className={styles.face}>
            <DateStub date={event.date} />
            <div className={styles.ticketText}>
              <p className={styles.name}>{title}</p>
              <p>{meta}</p>
            </div>
          </div>
        </Slab>
      </Link>
    );
  }
  return (
    <article>
      <Slab form="ticket" flat className={styles.lead}>
        <div className={styles.face}>
          <DateStub date={event.date} />
          <div className={styles.ticketText}>
            <p className={styles.kicker}>{meta}</p>
            <h3 className={styles.name}>{title}</h3>
            {event.time && <p>{tieTime(event.time)}</p>}
            {event.venue && <p>{event.venue}</p>}
            <div className={styles.action}><Button href={href}>{actionLabel}</Button></div>
          </div>
        </div>
      </Slab>
    </article>
  );
}
