/**
 * EventRow: one event as a quiet dated row. Day over month at the left, title
 * and "City · Type" in the middle, a 56px cover at the right when the event has
 * one (no cover means no placeholder). The whole row is one link at least 64px
 * tall. A long title breaks inside the row instead of widening the page.
 */

import Image from "next/image";
import Link from "next/link";
import type { Event } from "@/lib/types";
import { eventCover } from "@/components/karibu/photos";
import { eventDayMonth, splitEventTitle } from "./event-title";
import { TYPE_LABEL } from "./event-format";

interface EventRowProps {
  event: Event;
  href: string;
}

export function EventRow({ event, href }: EventRowProps) {
  const { day, month } = eventDayMonth(event.date);
  const cover = eventCover(event.posterUrl);
  const columns = cover ? "grid-cols-[44px_minmax(0,1fr)_56px]" : "grid-cols-[44px_minmax(0,1fr)]";
  return (
    <Link
      href={href}
      className={`grid ${columns} items-center gap-3 py-3.5 min-h-16 transition-colors active:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay`}
    >
      <div className="text-center leading-tight">
        <span className="block font-display text-subtitle font-medium text-ink">{day}</span>
        <span className="block font-inter text-caption text-ink-muted">{month}</span>
      </div>
      <div className="min-w-0">
        <p className="break-words font-inter text-subtitle font-semibold text-ink">
          {splitEventTitle(event.title, event.city)}
        </p>
        <p className="font-inter text-small text-ink-soft">
          {event.city} · {TYPE_LABEL[event.type]}
        </p>
      </div>
      {cover ? (
        <div className="relative size-14 overflow-hidden rounded-ctl bg-paper-alt">
          <Image src={cover} alt="" fill sizes="56px" className="object-cover" />
        </div>
      ) : null}
    </Link>
  );
}
