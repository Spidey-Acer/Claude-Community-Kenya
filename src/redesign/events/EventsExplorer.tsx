"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Calendar } from "@heroui/calendar";
import { CalendarDate, type DateValue } from "@internationalized/date";
import type { City, Event, EventKind } from "@/redesign/data/types";
import { cn, formatDate } from "@/redesign/lib/format";
import { cityTone, toneClass } from "@/redesign/lib/tones";
import { EventPoster } from "@/redesign/ui/EventPoster";
import { Photo } from "@/redesign/ui/Photo";
import { KenyaMap } from "@/redesign/patterns/Patterns";

const cities: (City | "All")[] = ["All", "Nairobi", "Mombasa", "Kisumu"];
const kinds: (EventKind | "All")[] = ["All", "Meetup", "Workshop", "Hackathon", "Conversation", "Career talk"];

/** Luma-style list: filter chips, a mini month calendar, big date rows and an RSVP action. */
export function EventsExplorer({ events }: { events: Event[] }) {
  const [city, setCity] = useState<City | "All">("All");
  const [kind, setKind] = useState<EventKind | "All">("All");
  const [day, setDay] = useState<string | null>(null);

  const key = (iso: string) => formatDate(iso, { year: "numeric", month: "2-digit", day: "2-digit" });
  const list = useMemo(
    () => events.filter((e) => (city === "All" || e.city === city) && (kind === "All" || e.kind === kind) && (!day || key(e.startsAt) === day)),
    [events, city, kind, day],
  );
  // Calendar days as dd/mm/yyyy keys in Nairobi time, matching key() above.
  const dayKey = (d: DateValue) => `${String(d.day).padStart(2, "0")}/${String(d.month).padStart(2, "0")}/${d.year}`;
  const eventDays = useMemo(() => new Set(events.map((e) => key(e.startsAt))), [events]);
  const toDate = (k: string) => { const [dd, mm, yyyy] = k.split("/").map(Number); return new CalendarDate(yyyy, mm, dd); };
  const firstMonth = useMemo(() => (events[0] ? toDate(key(events[0].startsAt)) : undefined), [events]);
  const counts = useMemo(() => Object.fromEntries(cities.map((c) => [c, c === "All" ? events.length : events.filter((e) => e.city === c).length])), [events]);

  const groups = useMemo(() => {
    const m = new Map<string, Event[]>();
    for (const e of list) {
      const k = formatDate(e.startsAt, { month: "long", year: "numeric" });
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return [...m.entries()];
  }, [list]);

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <div>
        <div className="flex flex-col gap-4 cck-card tone-paper p-4 sm:p-5">
          <ChipRow label="City" options={cities} value={city} onChange={setCity} counts={events.length ? counts : undefined} />
          <ChipRow label="Format" options={kinds} value={kind} onChange={setKind} />
          {day && (
            <p className="flex items-center gap-3 text-sm text-ink-soft">
              Showing {formatDate(new Date(day.split("/").reverse().join("-")).toISOString(), { day: "numeric", month: "long" })}
              <button type="button" onClick={() => setDay(null)} className="font-semibold text-clay underline underline-offset-4">Clear date</button>
            </p>
          )}
        </div>

        {list.length > 0 && (
          <p className="mt-6 text-sm text-ink-muted" aria-live="polite">{list.length} {list.length === 1 ? "event" : "events"}</p>
        )}

        {groups.length === 0 ? (
          <div className="mt-6 rounded-[var(--card-radius)] border border-dashed border-[var(--tone-paper-edge)] p-10 text-center">
            <p className="font-display text-3xl text-ink">Nothing here yet.</p>
            <p className="mt-2 text-ink-soft">{events.length === 0 ? "Events will appear here soon." : "No events match those filters. Try another city or format."}</p>
            <button type="button" onClick={() => { setCity("All"); setKind("All"); setDay(null); }} className="mt-5 font-semibold text-clay underline underline-offset-4">Reset filters</button>
          </div>
        ) : (
          <div className="mt-4 space-y-12">
            {groups.map(([label, items]) => (
              <section key={label} aria-labelledby={`m-${label}`}>
                {/* Sticky month bar: it tucks under the 68px navbar, covers the rows scrolling beneath it,
                    and is pushed away by the next month when its own section ends. */}
                <h3 id={`m-${label}`} data-month-bar className="sticky top-[68px] z-20 -mx-3 border-b border-ink/10 bg-paper/95 px-3 py-3 font-mono text-xs uppercase tracking-[0.22em] text-clay backdrop-blur-md sm:-mx-4 sm:px-4">{label}</h3>
                <ol className="mt-3 space-y-3">
                  {items.map((e) => <EventRow key={e.id} event={e} />)}
                </ol>
              </section>
            ))}
          </div>
        )}
      </div>

      <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start" aria-label="Calendar and map">
        <div className="cck-card tone-paper p-5">
          <p className="cck-card-label">Calendar</p>
          {/* HeroUI Calendar, themed in src/app/hero.ts. Only days with an event can be chosen;
              they carry a clay bead, and the chosen day fills with clay. */}
          <Calendar
            aria-label="Event calendar"
            className="mt-3"
            calendarWidth="100%"
            visibleMonths={1}
            showShadow={false}
            weekdayStyle="short"
            defaultFocusedValue={firstMonth}
            value={day ? toDate(day) : null}
            onChange={(d) => setDay(dayKey(d))}
            isDateUnavailable={(d) => !eventDays.has(dayKey(d))}
            classNames={{
              // Full-width override: the calendar fills the card, the 7 columns share the width
              // evenly and nothing can scroll sideways.
              base: "block w-full max-w-full overflow-hidden bg-transparent shadow-none",
              content: "w-full",
              headerWrapper: "bg-transparent px-0 pb-3 pt-1",
              title: "font-serif text-xl font-normal text-ink",
              prevButton: "size-8 min-w-8 rounded-full border border-sand-2 bg-transparent text-ink data-[hover=true]:border-clay data-[hover=true]:text-clay",
              nextButton: "size-8 min-w-8 rounded-full border border-sand-2 bg-transparent text-ink data-[hover=true]:border-clay data-[hover=true]:text-clay",
              gridWrapper: "w-full px-0",
              grid: "w-full table-fixed",
              gridHeader: "bg-transparent shadow-none",
              gridHeaderRow: "flex w-full px-0 text-ink-muted",
              gridHeaderCell: "flex w-auto min-w-0 flex-1 basis-0 justify-center text-[11px] font-semibold uppercase",
              gridBodyRow: "flex w-full",
              cell: "flex min-w-0 flex-1 basis-0 justify-center px-0 py-0.5",
              cellButton: [
                "relative aspect-square h-auto w-full min-w-9 max-w-11 text-[14px] font-bold text-ink",
                "after:absolute after:bottom-[3px] after:left-1/2 after:size-[5px] after:-translate-x-1/2 after:rounded-full after:bg-clay after:content-['']",
                "data-[hover=true]:bg-paper-alt",
                "data-[unavailable=true]:font-normal data-[unavailable=true]:text-ink-faint data-[unavailable=true]:no-underline data-[unavailable=true]:after:hidden",
                "data-[selected=true]:bg-clay data-[selected=true]:text-paper-card data-[selected=true]:after:bg-paper-card",
                "data-[today=true]:ring-1 data-[today=true]:ring-clay/60",
                "data-[outside-month=true]:opacity-90",
              ].join(" "),
            }}
          />
          <p className="mt-2 flex items-center gap-2 text-xs text-ink-muted"><span className="size-2 rounded-full bg-clay" /> Days with an event. Select one to filter.</p>
        </div>
        <div className="cck-card cck-card-dense tone-paper overflow-hidden">
          <p className="cck-card-label">Where we meet</p>
          <KenyaMap className="mx-auto mt-2 w-full max-w-[260px]" fill="var(--paper-alt)" />
          <ul className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
            {(["Nairobi", "Mombasa", "Kisumu"] as City[]).map((c) => (
              <li key={c}><button type="button" onClick={() => setCity(c)} className={cn("w-full rounded-full px-2 py-1.5 font-semibold", city === c ? "bg-ink text-[var(--t-bg)]" : "bg-paper-alt text-ink hover:text-clay-dark")}>{c}</button></li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

function ChipRow<T extends string>({ label, options, value, onChange, counts }: { label: string; options: T[]; value: T; onChange: (v: T) => void; counts?: Record<string, number> }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="mr-1 w-16 text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</span>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors",
            value === o ? "border-ink bg-ink text-paper-card" : "border-sand-2 bg-paper text-ink-soft hover:border-ink-faint hover:text-ink",
          )}
        >
          {o}
          {counts && <span className={cn("text-xs", value === o ? "text-paper-card/75" : "text-ink-muted")}>{counts[o]}</span>}
        </button>
      ))}
    </div>
  );
}

function EventRow({ event }: { event: Event }) {
  const d = new Date(event.startsAt);
  const upcoming = event.status === "upcoming";
  return (
    <li>
      <Link href={`/events/${event.slug}`} className={cn("cck-card cck-card-dense cck-card-hover group grid grid-cols-[64px_1fr] gap-4 sm:grid-cols-[84px_1fr_180px] sm:gap-6", toneClass(cityTone(event.city)))}>
        <div className="text-center">
          <p className="cck-card-label">{formatDate(event.startsAt, { weekday: "short" })}</p>
          <p className="font-serif text-5xl leading-none text-ink sm:text-6xl">{formatDate(event.startsAt, { day: "numeric" })}</p>
          <p className="mt-1 text-xs font-semibold uppercase text-ink-muted">{formatDate(event.startsAt, { month: "short" })}</p>
        </div>
        <div className="min-w-0 self-center">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="cck-pill">{event.city}</span>
            <span className="cck-pill">{event.kind}</span>
            <span className="text-ink-muted">{d.toLocaleTimeString("en-KE", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Nairobi" })}</span>
          </div>
          <h4 className="cck-card-title mt-2 sm:text-[1.7rem]">{event.title}</h4>
          <p className="cck-card-body mt-1 line-clamp-2">{event.summary}</p>
          <div className="mt-3 flex items-center gap-3 text-sm">
            {upcoming ? (
              <span className="cck-card-next inline-flex h-9 items-center rounded-full bg-ink px-4 text-[var(--t-bg)]">RSVP on Luma</span>
            ) : (
              <span className="inline-flex h-9 items-center rounded-full border border-sand-2 px-4 font-semibold text-ink-soft">{event.attendees ? `${event.attendees} attended · ` : ""}See recap</span>
            )}
          </div>
        </div>
        <div className="cck-card-media hidden sm:block">
          {event.cover.src ? <Photo photo={event.cover} className="aspect-square" sizes="180px" /> : <EventPoster event={event} size="sm" showDate={false} className="aspect-square p-4" />}
        </div>
      </Link>
    </li>
  );
}
