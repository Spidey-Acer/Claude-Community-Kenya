/**
 * EventRow: one event as a quiet dated row. Day over month at the left, title
 * and "City · Type" in the middle, a 56px cover at the right when the event has
 * one (no cover means no placeholder). The whole row is one link at least 64px
 * tall. A long title breaks inside the row instead of widening the page.
 *
 * As a tile (lg grid) the cover goes square on top, because event posters are
 * square artwork with text near the edges that a wide crop would cut. A tile
 * with no cover shows a plain square naming the city instead, so a row of
 * tiles keeps one rhythm. Phones never see that panel.
 */

import Image from "next/image";
import Link from "next/link";
import type { Event } from "@/lib/types";
import { eventCover } from "@/components/karibu/photos";
import { eventDayMonth, splitEventTitle } from "./event-title";
import { TYPE_LABEL } from "./event-format";

/** lg-only card look for the events grid: stacked, bordered, lifts on hover (mirrors CARD in tokens). */
const TILE =
  "lg:flex lg:h-full lg:flex-col lg:items-stretch lg:gap-2 lg:rounded-card lg:border lg:border-sand lg:bg-paper-card lg:p-4 lg:transition-[transform,border-color] lg:duration-150 lg:ease-[var(--ease-reversible)] lg:hover:-translate-y-1 lg:hover:border-clay lg:motion-reduce:transform-none lg:motion-reduce:transition-colors";

interface EventRowProps {
  event: Event;
  href: string;
  /** At lg and up, draw the row as a stacked card for a 3-up grid. Below lg it is unchanged. */
  tile?: boolean;
}

export function EventRow({ event, href, tile = false }: EventRowProps) {
  const { day, month } = eventDayMonth(event.date);
  const cover = eventCover(event.posterUrl);
  const columns = cover ? "grid-cols-[44px_minmax(0,1fr)_56px]" : "grid-cols-[44px_minmax(0,1fr)]";
  return (
    <Link
      href={href}
      className={`grid ${columns} items-center gap-3 py-3.5 min-h-16 transition-colors active:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay ${tile ? TILE : ""}`}
    >
      <div className={`text-center leading-tight ${tile ? "lg:flex lg:items-baseline lg:gap-1.5 lg:text-left" : ""}`}>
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
        <div
          className={`relative size-14 overflow-hidden rounded-ctl bg-paper-alt ${tile ? "lg:order-first lg:aspect-square lg:h-auto lg:w-full" : ""}`}
        >
          <Image src={cover} alt="" fill sizes={tile ? "(min-width: 1024px) 380px, 56px" : "56px"} className="object-cover" />
        </div>
      ) : tile ? (
        <div
          aria-hidden="true"
          className="hidden lg:order-first lg:flex lg:aspect-square lg:w-full lg:items-center lg:justify-center lg:rounded-ctl lg:bg-paper-alt"
        >
          <span className="font-display text-title font-medium text-ink-muted">{event.city}</span>
        </div>
      ) : null}
    </Link>
  );
}
