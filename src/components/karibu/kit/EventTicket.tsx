/**
 * EventTicket: an event as a paper ticket. A date stub, a row of holes, then
 * the event.
 *
 * With `actionLabel` it is the large ticket for the next event, and its button
 * is the only link. Without one it is a small ticket and the whole of it links.
 */

import Link from "next/link";
import type { Event } from "@/lib/types";
import { eventCover, eventImageProps } from "../photos";
import styles from "../objects/Objects.module.css";
import { SiteImage } from "./SiteImage";
import { Button } from "./Button";
import { Slab } from "./Slab";
import { eventDayMonth, splitEventTitle } from "./event-title";
import { formatDate, parseEventDate, TYPE_LABEL } from "./event-format";

interface EventTicketProps {
  event: Event;
  href: string;
  actionLabel?: string;
  /** On a small ticket, show the uploaded poster beside the words. */
  thumbnail?: boolean;
}

export function DateStub({ date }: { date: string }) {
  const { day, month } = eventDayMonth(date);
  const parsed = parseEventDate(date);
  return (
    <time dateTime={date} className={styles.stub}>
      <b>{day}</b> <span>{month}</span>{" "}
      {parsed && <span>{formatDate(parsed, { weekday: "short" })}</span>}
    </time>
  );
}

export function EventTicket({ event, href, actionLabel, thumbnail = false }: EventTicketProps) {
  const title = splitEventTitle(event.title, event.city);
  if (!actionLabel) {
    const poster = thumbnail && eventCover(event.posterUrl);
    return (
      <Link href={href} className={styles.ticketLink}>
        <Slab form="ticket" flat>
          <div className={styles.face} data-thumb={poster ? "" : undefined}>
            <DateStub date={event.date} />
            <div className={styles.ticketText}>
              <p className={styles.name}>{title}</p>
              <p>{event.city} · {TYPE_LABEL[event.type]}</p>
            </div>
            {poster && (
              <div className={styles.thumb}>
                <SiteImage {...eventImageProps(event)} alt="" fill sizes="56px" />
              </div>
            )}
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
            <p className={styles.kicker}>{event.city} · {TYPE_LABEL[event.type]}</p>
            <h3 className={styles.name}>{title}</h3>
            {event.time && <p>{event.time}</p>}
            {event.venue && <p>{event.venue}</p>}
            <div className={styles.action}><Button href={href}>{actionLabel}</Button></div>
          </div>
        </div>
      </Slab>
    </article>
  );
}
