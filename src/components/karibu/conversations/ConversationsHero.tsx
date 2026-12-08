/**
 * ConversationsHero — the top of a Conversations event page: the two
 * numbers in tension (heroHeadline / heroSubline), a date/venue meta line, and
 * the Luma link if the event has one. Server component — no interactivity.
 */

import { Button, H1, LEAD } from "@/components/karibu/kit";

interface ConversationsHeroProps {
  heroHeadline: string;
  heroSubline: string;
  date: string;
  time: string;
  venue: string;
  city: string;
  lumaUrl?: string;
}

function parseDate(d: string): Date | null {
  const dt = new Date(`${d}T00:00:00`);
  return Number.isNaN(dt.getTime()) ? null : dt;
}
const fmt = (dt: Date, opts: Intl.DateTimeFormatOptions) => dt.toLocaleString("en-US", opts);

export function ConversationsHero({
  heroHeadline,
  heroSubline,
  date,
  time,
  venue,
  city,
  lumaUrl,
}: ConversationsHeroProps) {
  const dt = parseDate(date);
  const dateLine = dt
    ? `${fmt(dt, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${time ? ` · ${time}` : ""}`
    : date;

  return (
    <header className="space-y-3">
      <p className="font-inter text-small font-semibold text-clay">Claude Conversations</p>
      <h1 className={H1}>{heroHeadline}</h1>
      <p className={LEAD}>{heroSubline}</p>
      <p className="font-inter text-small font-semibold text-ink-soft">
        {dateLine} · {venue}, {city}
      </p>
      {lumaUrl && (
        <Button href={lumaUrl} external className="w-full sm:w-auto">
          RSVP on Luma
        </Button>
      )}
    </header>
  );
}
