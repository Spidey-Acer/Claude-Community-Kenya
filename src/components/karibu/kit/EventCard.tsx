/**
 * EventCard (UI redesign): one event as a toned card. The city sets the tone
 * (Nairobi oat, Mombasa sage, Kisumu lavender), so a city reads the same
 * everywhere. Date column, city and type pills, the title, one line of the
 * real description and the next step; the poster, when the event has one,
 * sits square at the right, and an event without one shows its city code.
 * The whole card is one link. Only fields the event record carries are shown.
 */

import Image from "next/image";
import Link from "next/link";
import type { Event } from "@/lib/types";
import { eventCover } from "@/components/karibu/photos";
import { cityTone, toneClass } from "@/lib/tones";
import { eventDayMonth, splitEventTitle } from "./event-title";
import { TYPE_LABEL, formatDate, parseEventDate } from "./event-format";

const CITY_CODE: Record<string, string> = { Nairobi: "NBO", Mombasa: "MBA", Kisumu: "KSM" };

export function cityCode(city: string): string {
  return CITY_CODE[city] ?? city.slice(0, 3).toUpperCase();
}

interface EventCardProps {
  event: Event;
  href: string;
  /** The next-step label, e.g. "Register for free" or "See details". */
  actionLabel: string;
  /** Upcoming events get the filled action; past ones the quiet outline. */
  upcoming?: boolean;
  /** For a half-width column: no poster panel, so the title keeps its room. */
  compact?: boolean;
}

export function EventCard({ event, href, actionLabel, upcoming = false, compact = false }: EventCardProps) {
  const { day, month } = eventDayMonth(event.date);
  const parsed = parseEventDate(event.date);
  const weekday = parsed ? formatDate(parsed, { weekday: "short" }) : "";
  const cover = eventCover(event.posterUrl);
  const attended = !upcoming && event.attendeeCount ? `${event.attendeeCount} attended · ` : "";
  return (
    <Link
      href={href}
      className={`cck-card cck-card-dense cck-card-hover !grid grid-cols-[56px_minmax(0,1fr)] !gap-4 ${
        compact ? "sm:grid-cols-[76px_minmax(0,1fr)]" : "sm:grid-cols-[76px_minmax(0,1fr)_160px]"
      } sm:!gap-6 ${toneClass(cityTone(event.city))}`}
    >
      <div className="text-center">
        <p className="cck-card-label">{weekday}</p>
        <p className="font-display text-[2.75rem] leading-none text-ink tabular-nums sm:text-[3.5rem]">{day}</p>
        <p className="mt-1 font-inter text-caption font-medium text-ink-muted">{month}</p>
      </div>
      <div className="min-w-0 self-center">
        <div className="flex flex-wrap items-center gap-2">
          <span className="cck-pill">{event.city}</span>
          <span className="cck-pill">{TYPE_LABEL[event.type]}</span>
          {event.time ? <span className="font-inter text-caption text-ink-muted">{event.time}</span> : null}
        </div>
        <h3 className="cck-card-title mt-2 sm:text-[1.65rem]">{splitEventTitle(event.title, event.city)}</h3>
        {event.description ? <p className="cck-card-body mt-1 line-clamp-2">{event.description}</p> : null}
        <div className="mt-3">
          {upcoming ? (
            <span className="inline-flex h-9 items-center rounded-full bg-ink px-4 font-inter text-small font-medium text-[var(--t-bg)]">
              {actionLabel}
            </span>
          ) : (
            <span className="inline-flex h-9 items-center rounded-full border border-sand-2 px-4 font-inter text-small font-medium text-ink-soft">
              {attended}
              {actionLabel}
            </span>
          )}
        </div>
      </div>
      <div className={`cck-card-media hidden aspect-square ${compact ? "" : "sm:block"}`}>
        {cover ? (
          <Image src={cover} alt="" fill sizes="160px" className="object-cover" />
        ) : (
          <div aria-hidden="true" className="flex h-full flex-col justify-between p-3">
            <span className="font-inter text-caption text-ink-muted">{TYPE_LABEL[event.type]}</span>
            <span className="font-display text-[2.6rem] leading-none text-ink">{cityCode(event.city)}</span>
          </div>
        )}
      </div>
    </Link>
  );
}
