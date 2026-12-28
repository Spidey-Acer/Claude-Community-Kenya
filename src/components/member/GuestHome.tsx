/**
 * An accepted guest's dashboard, top to bottom: the next step, the event, the
 * card, the entry and a few resources. Built for a 360px phone first.
 */
import Link from "next/link";
import { BTN_OUTLINE, BTN_PRIMARY, LEAD, META, SUBHEAD } from "@/components/karibu/kit/tokens";
import { tieTime } from "@/lib/dates";
import type { GuestNight } from "@/lib/member/guest-night";
import { GUEST_RESOURCES, startGuide } from "@/lib/member/guest-resources";
import { CARD_PATH, CONFIRM_PATH, type GuestFacts } from "@/lib/member/guest-view";
import { VerifyEmailBanner } from "@/app/dashboard/VerifyEmailBanner";
import { eventDateLabel } from "./dates";
import { GuestEntry, GuestNextStep } from "./GuestLive";
import { HomeSection, PANEL } from "./HomeSection";
import { ImHereButton } from "./ImHereButton";
import { BRING } from "./solo-event-copy";

export function GuestHome({ night, checkInCohort, now }: { night: GuestNight; checkInCohort: string | null; now: Date }) {
  const { event, status } = night;
  const facts: GuestFacts = {
    status,
    cohort: night.cohort,
    stage: night.stage,
    sent: night.sent,
    saved: false,
    opensAt: night.opensAt,
    closesAt: night.closesAt,
    cardOpen: event.cardOpen,
  };
  const serverNow = now.toISOString();
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      {status === "confirm-email" ? (
        <div className="[&>div]:mb-0">
          <VerifyEmailBanner
            title="Confirm your email first"
            body="Open the email we sent you and tap the link. Your card and your entry show here after that."
          />
          <a href={CONFIRM_PATH} className={`mt-3 w-full sm:w-auto ${BTN_OUTLINE}`}>Confirm your email</a>
        </div>
      ) : (
        <GuestNextStep facts={facts} serverNow={serverNow} />
      )}

      <HomeSection title="The event">
        <div className={PANEL}>
          <h3 className={`break-words ${SUBHEAD}`}>{event.title}</h3>
          <p className={`mt-2 ${LEAD}`}>{eventDateLabel(event.date)}</p>
          {event.time && <p className={LEAD}>{tieTime(event.time)}</p>}
          <p className={LEAD}>{[event.venue, event.city].filter(Boolean).join(", ")}</p>
          <p className={`mt-3 ${META}`}>{BRING}</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            {checkInCohort && <ImHereButton cohort={checkInCohort} />}
            <Link href={`/events/${event.slug}`} className={BTN_OUTLINE}>Event page</Link>
          </div>
        </div>
      </HomeSection>

      <HomeSection title="Your card">
        <div className={PANEL}>
          {status === "confirm-email" ? (
            <p className={LEAD}>Confirm your email to make your card.</p>
          ) : event.cardOpen ? (
            <>
              <p className={LEAD}>An &ldquo;I&rsquo;m attending&rdquo; card with your photo, to share. The photo stays on your phone.</p>
              {/* A full document load: see NextStepCard. */}
              <a href={CARD_PATH} className={`mt-3 w-full sm:w-auto ${BTN_PRIMARY}`}>Make my card</a>
            </>
          ) : (
            <p className={LEAD}>The card is closed.</p>
          )}
        </div>
      </HomeSection>

      <HomeSection title="Your entry">
        <GuestEntry facts={facts} serverNow={serverNow} />
      </HomeSection>

      <HomeSection title="Help for your build">
        <ul className="divide-y divide-sand rounded-card border border-sand bg-paper-card">
          {/* The start page exists only while the card does. */}
          {(event.cardOpen ? [startGuide(event.slug), ...GUEST_RESOURCES] : GUEST_RESOURCES).map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="block min-h-ctl px-4 py-3 transition-colors hover:bg-paper-alt">
                <span className="block font-inter text-body font-semibold text-clay">{r.title}</span>
                <span className={`block ${META}`}>{r.line}</span>
              </Link>
            </li>
          ))}
        </ul>
      </HomeSection>
    </div>
  );
}
