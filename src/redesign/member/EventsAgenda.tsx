"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { cn } from "@/redesign/lib/format";
import { DashIcon } from "./DashIcons";
import { Badge, btn, Panel, PanelHead } from "./primitives";

/** One upcoming event as the agenda shows it. Mapped from getUpcomingEvents() on the server. */
export interface AgendaEvent {
  id: string;
  slug: string;
  title: string;
  /** Calendar date, for example "2026-12-17". */
  date: string;
  /** The time text the organisers entered, shown as is. */
  time: string;
  city: string;
  venue: string;
  kind: string;
  /** Luma or registration page, when the event has one. */
  registerUrl?: string;
}

const TZ = "Africa/Nairobi";
const DAY = 86_400_000;
/** Calendar day key in Africa/Nairobi, for example "2026-12-03". */
const dayKey = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });
const fmt = (t: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...o }).format(t);
/** Midday in Nairobi on a calendar date, so the day never shifts across time zones. */
const noon = (date: string) => Date.parse(`${date}T12:00:00+03:00`);

/** Monday 00:00 in Nairobi of the week that contains t. Nairobi has no daylight saving, so +3h is fixed. */
function weekStart(t: number) {
  const local = new Date(t + 3 * 3_600_000);
  const dow = (local.getUTCDay() + 6) % 7;
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - 3 * 3_600_000;
  return midnight - dow * DAY;
}

const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 60_000);
  return () => clearInterval(t);
};
const today = () => dayKey(Date.now());

/** Upcoming events as a week strip plus agenda, as in our redesign. */
export function EventsAgenda({ events }: { events: AgendaEvent[] }) {
  const todayKey = useSyncExternalStore(subscribe, today, () => null);
  const [start, setStart] = useState(() => weekStart(events[0] ? noon(events[0].date) : Date.now()));
  const [picked, setPicked] = useState<string | null>(null);

  const days = Array.from({ length: 7 }, (_, i) => start + i * DAY);
  const byDay = new Map<string, AgendaEvent[]>();
  for (const e of events) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const list = picked ? byDay.get(picked) ?? [] : events;
  const range = `${fmt(days[0], { day: "numeric", month: "short" })} to ${fmt(days[6], { day: "numeric", month: "short" })}`;
  const none = events.length === 0;

  return (
    <Panel aria-labelledby="events-h" id="events" className="scroll-mt-20">
      <PanelHead id="events-h" title="Upcoming events">
        <span className="hidden text-[12px] text-ink-muted sm:inline">{range}</span>
        <button type="button" onClick={() => { setStart(start - 7 * DAY); setPicked(null); }} aria-label="Previous week" className="grid size-7 place-items-center rounded-[6px] text-ink-muted hover:bg-[var(--dash-hover)] hover:text-ink"><DashIcon name="back" className="size-3.5" /></button>
        <button type="button" onClick={() => { setStart(start + 7 * DAY); setPicked(null); }} aria-label="Next week" className="grid size-7 place-items-center rounded-[6px] text-ink-muted hover:bg-[var(--dash-hover)] hover:text-ink"><DashIcon name="arrow" className="size-3.5" /></button>
      </PanelHead>

      <div role="group" aria-label={`Week of ${range}`} className="grid grid-cols-7 gap-1 border-b border-[var(--dash-line)] p-2">
        {days.map((d) => {
          const k = dayKey(d);
          const count = byDay.get(k)?.length ?? 0;
          const sel = picked === k;
          const isToday = todayKey === k;
          return (
            <button
              key={k}
              type="button"
              aria-pressed={sel}
              aria-label={`${fmt(d, { weekday: "long", day: "numeric", month: "long" })}${count ? `, ${count} event${count > 1 ? "s" : ""}` : ", no events"}${isToday ? ", today" : ""}`}
              onClick={() => setPicked(sel ? null : k)}
              className={cn(
                "flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-[6px] transition-colors",
                sel ? "bg-[var(--dash-hover)] ring-1 ring-ink-faint" : "hover:bg-[var(--dash-hover)]",
              )}
            >
              <span className="text-[11px] text-ink-muted">{fmt(d, { weekday: "short" })}</span>
              <span className={cn("grid size-6 place-items-center rounded-full text-[13px]", isToday ? "bg-ink font-medium text-paper" : count ? "font-medium text-ink" : "text-ink-soft")}>{fmt(d, { day: "numeric" })}</span>
              <span aria-hidden="true" className={cn("h-1 w-1 rounded-full", count ? "bg-ink-soft" : "bg-transparent")} />
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <p className="text-[13px] font-medium text-ink">{none ? "No upcoming events yet" : "Nothing on this day"}</p>
          <p className="mt-1 text-[12.5px] text-ink-muted">{none ? "New meetups in Nairobi, Mombasa and Kisumu will appear here when they are announced." : "Pick another day, or clear the filter to see everything coming up."}</p>
          <div className="mt-3 flex justify-center gap-2">
            {picked && <button type="button" onClick={() => setPicked(null)} className={cn(btn.base, btn.quiet)}>Show all</button>}
            {none && <Link href="/events" className={cn(btn.base, btn.quiet)}>See past events</Link>}
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--dash-line)]">
          {list.map((e) => {
            const s = noon(e.date);
            return (
              <li key={e.id} className="flex items-center gap-3 px-4 py-3">
                <div className="grid w-11 shrink-0 text-center leading-tight">
                  <span className="text-[11px] uppercase text-ink-muted">{fmt(s, { weekday: "short" })}</span>
                  <span className="text-[17px] font-medium text-ink">{fmt(s, { day: "numeric" })}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium text-ink"><Link href={`/events/${e.slug}`} className="hover:underline sm:no-underline">{e.title}</Link></p>
                  <p className="truncate text-[12.5px] text-ink-muted">{[e.city, e.venue, e.time].filter(Boolean).join(" · ")}</p>
                </div>
                <span className="hidden sm:inline-flex"><Badge tone="outline">{e.kind}</Badge></span>
                <span className="hidden sm:contents">
                  {e.registerUrl ? (
                    <a href={e.registerUrl} target="_blank" rel="noopener noreferrer" className={cn(btn.base, btn.quiet)}>Register<span className="sr-only"> for {e.title} (opens in a new tab)</span></a>
                  ) : (
                    <Link href={`/events/${e.slug}`} className={cn(btn.base, btn.quiet)}>Details<span className="sr-only"> for {e.title}</span></Link>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
