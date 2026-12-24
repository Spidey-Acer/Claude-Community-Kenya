/**
 * ConversationsHero — the top of a Conversations event page: the two
 * numbers in tension (heroHeadline / heroSubline), a date/venue meta line, and
 * the Luma link if the event has one. Server component — no interactivity.
 */

import { Button, H1, LEAD } from "@/components/karibu/kit";
import { formatDay, timeNamesDay } from "@/lib/dates";
import { titleStep } from "@/components/karibu/kit/title-step";

interface ConversationsHeroProps {
  heroHeadline: string;
  heroSubline: string;
  date: string;
  time: string;
  venue: string;
  city: string;
  lumaUrl?: string;
}

export function ConversationsHero({
  heroHeadline,
  heroSubline,
  date,
  time,
  venue,
  city,
  lumaUrl,
}: ConversationsHeroProps) {
  const dateLine = timeNamesDay(time, date) ? time : [formatDay(date, "weekday"), time].filter(Boolean).join(" · ");

  return (
    <header className="space-y-3">
      <p className="font-inter text-small font-semibold text-clay">Claude Conversations</p>
      <h1 data-title={titleStep(heroHeadline)} className={H1}>{heroHeadline}</h1>
      <p className={LEAD}>{heroSubline}</p>
      <p className="font-inter text-small font-semibold tabular-nums text-ink-soft">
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
