/** The same square poster travels from the 56px row to the desktop grid. */
import { EventCoverPlaceholder } from "../EventCoverPlaceholder";
import { BrandPattern } from "./BrandPattern";
import { SiteImage } from "./SiteImage";
import Link from "next/link";
import type { Event } from "@/lib/types";
import { eventImageProps } from "@/components/karibu/photos";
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
  return (
    <Link
      href={href}
      className={`grid grid-cols-[44px_minmax(0,1fr)_56px] items-center gap-3 py-3.5 min-h-16 transition-colors active:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay ${tile ? TILE : ""}`}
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
      <div
        className={`relative size-14 overflow-hidden rounded-ctl bg-paper-alt ${tile ? "lg:order-first lg:aspect-square lg:h-auto lg:w-full" : ""}`}
      >
        <SiteImage
          {...eventImageProps(event)}
          fill
          sizes={tile ? "(min-width: 1024px) 380px, 56px" : "56px"}
          fallback={
            <>
              <div className={tile ? "lg:hidden" : ""}>
                <BrandPattern seed={event.slug} />
              </div>
              {tile && <EventCoverPlaceholder event={event} className="hidden lg:flex" />}
            </>
          }
        />
      </div>
    </Link>
  );
}
