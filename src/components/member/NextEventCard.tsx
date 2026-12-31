/** The next event on the public site's ticket, with where this member stands. */
import Link from "next/link";
import { Ticket } from "@/components/karibu/inner/Ticket";
import { eventDayMonth } from "@/components/karibu/kit/event-title";
import { BADGE_CLAY, BTN_OUTLINE, BTN_PRIMARY, META, SUBHEAD } from "@/components/karibu/kit/tokens";
import { countdownLabel } from "@/lib/member/countdown";
import { CARD_PATH } from "@/lib/member/guest-view";
import type { NextEvent } from "@/lib/member/next-event";
import { Countdown } from "./Countdown";
import { ImHereButton } from "./ImHereButton";
import { tieTime } from "@/lib/dates";
import { eventDateLabel } from "./dates";

export function NextEventCard({ event, now }: { event: NextEvent; now: Date }) {
  const { day, month } = eventDayMonth(event.date);
  const page = `/events/${event.slug}`;
  const state = event.mine === "checked-in" ? "You are checked in" : event.mine === "registered" ? "You are registered" : null;
  return (
    <Ticket shape="side" strong stub={<>{day}<small className="block">{month}</small></>}>
      <p className="font-inter text-caption font-semibold text-clay">
        {event.onNow ? "On now" : <>Next event for you, <Countdown to={event.startsAt} initial={countdownLabel(new Date(event.startsAt), now)} /></>}
      </p>
      <h3 className={`mt-1 break-words ${SUBHEAD}`}>{event.title}</h3>
      <p className={`mt-1 ${META}`}>{eventDateLabel(event.date)}</p>
      {event.time && <p className={META}>{tieTime(event.time)}</p>}
      <p className={META}>{[event.venue, event.city].filter(Boolean).join(", ")}</p>
      {state && <p className="mt-2"><span className={BADGE_CLAY}>{state}</span></p>}
      <div className="mt-3 flex flex-col gap-2">
        {event.checkInCohort && <ImHereButton cohort={event.checkInCohort} />}
        {event.cardOpen && event.onList && (
          <a href={CARD_PATH} className={event.mine === "registered" && !event.checkInCohort ? BTN_PRIMARY : BTN_OUTLINE}>Make my card</a>
        )}
        <Link href={page} className={BTN_OUTLINE}>{event.soldOut ? "See the event page" : "Event page"}</Link>
      </div>
    </Ticket>
  );
}
