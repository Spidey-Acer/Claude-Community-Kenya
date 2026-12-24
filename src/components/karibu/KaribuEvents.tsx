"use client";

/**
 * KaribuEvents: the /events page, built for a phone. Order: title and lead, a
 * sticky filter bar (city chips plus a type select), the next event as one
 * large ticket (or the empty state), then past events grouped by month: a
 * print for an event with a public photo, a small ticket for one without.
 *
 * Filter state lives in the URL (`?city=`, `?type=`) so a filtered view can be
 * shared. The choice is held in React state for an instant response and
 * mirrored to the address bar with `history.replaceState`; a router push
 * would re-fetch this dynamic route on every tap. There is no animation: the
 * list simply re-renders. All list logic is in `lib/events/event-list.ts`.
 */

import { useMemo, useState } from "react";
import type { StaticPhoto } from "./photos";
import { useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";
import type { Event } from "@/lib/types";
import { useSocialLinks } from "@/contexts/SocialLinksContext";
import {
  filterQuery,
  orderCities,
  resolveChosenFilters,
  type ChosenFilters,
  type EventFilter,
} from "@/components/karibu/event-filter";
import { eventAction, filterEvents, groupByMonth, splitEvents, type EventAction } from "@/lib/events/event-list";
import { CtaBand } from "@/components/karibu/CtaBand";
import {
  Button,
  Clawd,
  EventTicket,
  LEAD,
  SectionHeading,
  SlabMotion,
  TYPE_PLURAL,
  WRAP,
} from "@/components/karibu/kit";
import { EventPrint } from "@/components/karibu/objects/EventPrint";
import { PrintGallery } from "@/components/karibu/objects/PrintGallery";
import objects from "@/components/karibu/objects/Objects.module.css";
import styles from "./KaribuEvents.module.css";

/** Past events shown before "Show earlier events". */
const PAST_VISIBLE_COUNT = 8;

const ACTION_LABEL: Record<EventAction, string> = {
  register: "Register for free",
  "sold-out": "Sold out, see details",
  ended: "See details",
  none: "See details",
};

const CHIP_BASE =
  "inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 font-inter text-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2";
const CHIP_ON = `${CHIP_BASE} border-ink bg-ink text-paper`;
const CHIP_OFF = `${CHIP_BASE} border-sand-2 bg-paper-card text-ink hover:border-ink`;

/** A type chosen from the URL is only a real event type if it is a key of the label table. */
function asEventType(value: string): Event["type"] | "all" {
  return value in TYPE_PLURAL ? (value as Event["type"]) : "all";
}

/** Builds the chip list from the events present, so no chip leads to an empty page. */
function buildFilters(events: readonly Event[]): EventFilter[] {
  const cities = orderCities(events.map((event) => event.city));
  const presentTypes = new Set(events.map((event) => event.type));
  const types = (Object.keys(TYPE_PLURAL) as Event["type"][]).filter((type) => presentTypes.has(type));
  return [
    { key: "all", label: "All cities" },
    ...cities.map((city) => ({ key: `city:${city}`, label: city })),
    ...types.map((type) => ({ key: `type:${type}`, label: TYPE_PLURAL[type] })),
  ];
}

export function KaribuEvents({ events, mombasaPhotos }: { events: Event[]; mombasaPhotos: readonly StaticPhoto[] }) {
  const searchParams = useSearchParams();
  const { whatsapp } = useSocialLinks();
  const filters = useMemo(() => buildFilters(events), [events]);
  const [chosen, setChosen] = useState<ChosenFilters>(() =>
    resolveChosenFilters(searchParams.get("city"), searchParams.get("type"), filters),
  );
  const [showAllPast, setShowAllPast] = useState(false);

  const cityChips = filters.filter((filter) => filter.key.startsWith("city:"));
  const typeOptions = filters.filter((filter) => filter.key.startsWith("type:"));

  const { upcoming, past } = useMemo(
    () => splitEvents(filterEvents(events, { city: chosen.city, type: asEventType(chosen.type) })),
    [events, chosen],
  );
  // Filters hide every upcoming event, but the full list has some: say so
  // and offer the reset, rather than claiming nothing is planned.
  const filtersHideUpcoming = upcoming.length === 0 && splitEvents(events).upcoming.length > 0;
  const filtersActive = chosen.city !== "all" || chosen.type !== "all";
  const filtersHidePast = past.length === 0 && filtersActive && splitEvents(events).past.length > 0;
  const showPastSection = past.length > 0 || filtersHidePast;
  const visiblePast = showAllPast ? past : past.slice(0, PAST_VISIBLE_COUNT);
  const monthGroups = groupByMonth(visiblePast);

  function choose(next: ChosenFilters) {
    setChosen(next);
    setShowAllPast(false);
    window.history.replaceState(null, "", `${window.location.pathname}${filterQuery(next)}`);
  }

  return (
    <div className={objects.page}>
      <SlabMotion />
      <div className={`${WRAP} flex flex-col gap-4 pb-6 pt-8 md:pb-8 md:pt-14`}>
        <h1 className={objects.title}>Events</h1>
        <p className={LEAD}>
          Free, in-person gatherings in Nairobi, Mombasa and Kisumu. Bring a laptop and your curiosity.
        </p>
      </div>

      <div className="sticky top-header z-10 border-b border-sand bg-paper">
        <div
          role="group"
          aria-label="Filter events"
          className={`${WRAP} flex gap-2 overflow-x-auto py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
        >
          <button
            type="button"
            aria-pressed={chosen.city === "all"}
            onClick={() => choose({ ...chosen, city: "all" })}
            className={chosen.city === "all" ? CHIP_ON : CHIP_OFF}
          >
            All cities
          </button>
          {cityChips.map((chip) => {
            const city = chip.key.slice("city:".length);
            const isOn = chosen.city === city;
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={isOn}
                onClick={() => choose({ ...chosen, city })}
                className={isOn ? CHIP_ON : CHIP_OFF}
              >
                {chip.label}
              </button>
            );
          })}
          {typeOptions.length > 0 ? (
            <div className="relative shrink-0">
              <label htmlFor="event-type" className="sr-only">
                Event type
              </label>
              <select
                id="event-type"
                value={chosen.type}
                onChange={(event) => choose({ ...chosen, type: event.target.value })}
                className={`${CHIP_OFF} appearance-none pr-10`}
              >
                <option value="all">All types</option>
                {typeOptions.map((option) => (
                  <option key={option.key} value={option.key.slice("type:".length)}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
              />
            </div>
          ) : null}
        </div>
      </div>

      <section className={`${WRAP} ${styles.next}`} aria-labelledby="coming-up">
        <h2 id="coming-up" className={objects.heading}>Coming up</h2>
        {upcoming.length > 0 ? (
          <div className="flex flex-col gap-6">
            <EventTicket
              event={upcoming[0]}
              href={`/events/${upcoming[0].slug}`}
              actionLabel={ACTION_LABEL[eventAction(upcoming[0])]}
            />
            {upcoming.length > 1 && (
              <ul className={styles.tickets}>
                {upcoming.slice(1).map((event) => (
                  <li key={event.slug}><EventTicket event={event} href={`/events/${event.slug}`} /></li>
                ))}
              </ul>
            )}
          </div>
        ) : filtersHideUpcoming ? (
          <div className="flex flex-col items-start gap-2">
            <p className="font-inter text-body text-ink-soft">Nothing coming up matches these filters.</p>
            <Button variant="outline" onClick={() => choose({ city: "all", type: "all" })}>
              Show all events
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-card border border-sand bg-paper-card p-5">
            <Clawd size="md" />
            <p className="font-inter text-body text-ink-soft">
              <span className="font-semibold text-ink">Nothing on the calendar yet.</span> The next one is being
              planned. The WhatsApp group hears the moment it is live.
            </p>
            {whatsapp ? (
              <Button href={whatsapp} external className="w-full">
                Get a heads-up on WhatsApp
              </Button>
            ) : null}
          </div>
        )}
      </section>

      <p aria-live="polite" className="sr-only">
        {filtersHidePast ? "No past events match these filters." : ""}
      </p>
      {showPastSection && (
      <section className={`${WRAP} ${styles.past}`} aria-labelledby="past-events">
        <h2 id="past-events" className={objects.heading}>Past events</h2>
        {filtersHidePast && (
          <div className="flex flex-col items-start gap-2">
            <p className="font-inter text-body sm:text-small text-ink-soft">No past events match these filters.</p>
            <Button variant="outline" onClick={() => choose({ city: "all", type: "all" })}>
              Show all events
            </Button>
          </div>
        )}
        {monthGroups.map((group) => <Month key={group.key} label={group.label} events={group.events} />)}
        {!showAllPast && past.length > PAST_VISIBLE_COUNT ? (
          <Button variant="outline" className={styles.earlier} onClick={() => setShowAllPast(true)}>
            Show earlier events
          </Button>
        ) : null}
      </section>
      )}

      {mombasaPhotos.length > 0 && chosen.type === "all" && (chosen.city === "all" || chosen.city === "Mombasa") && (
        <section
          id="mombasa-build-day"
          aria-labelledby="mombasa-build-day-heading"
          className={`${WRAP} grid scroll-mt-32 items-start gap-5 pb-12 lg:grid-cols-[1fr_2fr] lg:gap-12`}
        >
          <div>
            <p className="mb-2 font-inter text-caption font-semibold text-clay">
              Mombasa · <time dateTime="2026-10-31">31 October 2026</time>
            </p>
            <SectionHeading id="mombasa-build-day-heading" title="Mombasa Build Day" />
          </div>
          <PrintGallery photos={mombasaPhotos.map(({ src, alt }) => ({ id: src, url: src, alt }))} limit={6} />
        </section>
      )}

      <section className={`${WRAP} pb-16`} aria-label="Join the community">
        <CtaBand />
      </section>
    </div>
  );
}

const hasPhoto = (event: Event): event is Event & Required<Pick<Event, "coverPhoto">> => Boolean(event.coverPhoto);

/** One month: its prints together, then its tickets, so each stack holds one kind of object. */
function Month({ label, events }: { label: string; events: readonly Event[] }) {
  const prints = events.filter(hasPhoto);
  const tickets = events.filter((event) => !event.coverPhoto);
  return (
    <div className={styles.month} data-only={tickets.length === 0 ? "prints" : prints.length === 0 ? "tickets" : undefined}>
      <h3 className={styles.label}>{label}</h3>
      {prints.length > 0 && (
        <ul className={styles.prints}>
          {prints.map((event) => (
            <li key={event.slug}><EventPrint event={event} sizes="(min-width: 1180px) 460px, (min-width: 768px) 45vw, 90vw" /></li>
          ))}
        </ul>
      )}
      {tickets.length > 0 && (
        <ul className={styles.tickets}>
          {tickets.map((event) => (
            <li key={event.slug}><EventTicket event={event} href={`/events/${event.slug}`} /></li>
          ))}
        </ul>
      )}
    </div>
  );
}
