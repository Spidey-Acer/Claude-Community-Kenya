"use client";

/**
 * KaribuEvents: the /events page, built for a phone. Order: title and lead, a
 * sticky filter bar (city chips plus a type select), "Coming up" as toned
 * event cards (or the empty state), then past events as cards grouped by
 * month. UI redesign: cards follow the shared card standard, toned by city.
 *
 * Filter state lives in the URL (`?city=`, `?type=`) so a filtered view can be
 * shared. The choice is held in React state for an instant response and
 * mirrored to the address bar with `history.replaceState`; a router push
 * would re-fetch this dynamic route on every tap. There is no animation: the
 * list simply re-renders. All list logic is in `lib/events/event-list.ts`.
 */

import { useMemo, useState } from "react";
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
  EventCard,
  H1,
  LEAD,
  SectionHeading,
  TYPE_PLURAL,
  WRAP,
} from "@/components/karibu/kit";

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

export function KaribuEvents({ events }: { events: Event[] }) {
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
    <>
      <div className={`${WRAP} flex flex-col gap-3 pb-6 pt-8 lg:pt-14`}>
        <p className="font-inter text-small font-medium text-clay">Events</p>
        <h1 className={H1}>Find a room near you.</h1>
        <p className={`${LEAD} max-w-[620px]`}>
          Free, in-person gatherings in Nairobi, Mombasa and Kisumu. Bring a laptop and your curiosity.
        </p>
      </div>

      <div className="sticky top-header z-10 bg-paper/95 backdrop-blur-sm">
        <div
          role="group"
          aria-label="Filter events"
          className={`${WRAP} flex gap-2 overflow-x-auto py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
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

      <section className={`${WRAP} pb-2 pt-6`} aria-labelledby="coming-up">
        <SectionHeading id="coming-up" title="Coming up" />
        {upcoming.length > 0 ? (
          <ol className="flex flex-col gap-3">
            {upcoming.map((event) => (
              <li key={event.slug}>
                <EventCard
                  event={event}
                  href={`/events/${event.slug}`}
                  actionLabel={ACTION_LABEL[eventAction(event)]}
                  upcoming
                />
              </li>
            ))}
          </ol>
        ) : filtersHideUpcoming ? (
          <div className="flex flex-col items-start gap-2">
            <p className="font-inter text-body text-ink-soft">Nothing coming up matches these filters.</p>
            <Button variant="outline" onClick={() => choose({ city: "all", type: "all" })}>
              Show all events
            </Button>
          </div>
        ) : (
          <div className="cck-card tone-ink items-start !gap-4 sm:!grid sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:!gap-6">
            <Clawd size="md" />
            <div className="min-w-0">
              <p className="cck-card-title">See you at the next one.</p>
              <p className="cck-card-body mt-1">
                Nothing is on the calendar yet. The next one is being planned, and the WhatsApp group hears the
                moment it is live.
              </p>
            </div>
            {whatsapp ? (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-ink px-6 font-inter text-body font-medium text-[var(--t-bg)] transition-opacity hover:opacity-90 sm:w-auto"
              >
                Get a heads-up<span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : null}
          </div>
        )}
      </section>

      <p aria-live="polite" className="sr-only">
        {filtersHidePast ? "No past events match these filters." : ""}
      </p>
      {showPastSection && (
      <section className={`${WRAP} pb-10 pt-6`} aria-labelledby="past-events">
        <SectionHeading id="past-events" title="Past events" />
        {filtersHidePast && (
          <div className="flex flex-col items-start gap-2">
            <p className="font-inter text-small text-ink-soft">No past events match these filters.</p>
            <Button variant="outline" onClick={() => choose({ city: "all", type: "all" })}>
              Show all events
            </Button>
          </div>
        )}
        {monthGroups.map((group) => (
          <div key={group.key} className="mb-6">
            <h3 className="mb-3 border-b border-sand pb-2 font-inter text-small font-medium text-clay">{group.label}</h3>
            <ol className="flex flex-col gap-3">
              {group.events.map((event) => (
                <li key={event.slug}>
                  <EventCard event={event} href={`/events/${event.slug}`} actionLabel="See what happened" />
                </li>
              ))}
            </ol>
          </div>
        ))}
        {!showAllPast && past.length > PAST_VISIBLE_COUNT ? (
          <Button variant="outline" className="w-full" onClick={() => setShowAllPast(true)}>
            Show earlier events
          </Button>
        ) : null}
      </section>
      )}

      <section className={`${WRAP} pb-16`} aria-label="Join the community">
        <CtaBand />
      </section>
    </>
  );
}
