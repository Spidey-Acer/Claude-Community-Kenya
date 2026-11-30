/**
 * KaribuHome: the Home page, rebuilt phone first on the shared kit.
 *
 * Order: hero (headline, next-event ticket, buttons) -> one clean photo ->
 * season (or last event) -> what we do -> built by members -> latest report ->
 * how to join -> questions. Sections sit in one WRAP with 48px between them.
 * No counts, no scroll-reveal wrappers: everything is visible without JS.
 *
 * A server component: data arrives as props from `src/app/page.tsx` and every
 * join button points at `/join`. Only FaqAccordion is a client component.
 */

import Link from "next/link";
import type { Event } from "@/lib/types";
import type { Season } from "@/data/seasons";
import type { HomeData, LatestReport } from "@/lib/home/home-data";
import { FaqAccordion } from "@/components/karibu/FaqAccordion";
import {
  Button,
  EventRow,
  EventTicket,
  H1,
  LEAD,
  LINK,
  PANEL_DARK,
  Photo,
  SectionHeading,
  splitTitleCity,
  WorkCard,
  WRAP,
} from "@/components/karibu/kit";
import { HERO_PHOTO, HERO_PHOTO_CREDIT } from "@/components/karibu/photos";

const LIST = "divide-y divide-sand border-y border-sand";
const GROUP_LABEL = "mb-1 font-inter text-small font-semibold text-ink-muted";

/** "12 November 2026" style date for a report's ISO timestamp. */
function reportDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  });
}

export function KaribuHome({
  nextEvent,
  season,
  seasonLive,
  seasonDates,
  seasonHeld,
  lastEvent,
  featured,
  latestReport,
  faqItems,
}: HomeData) {
  return (
    <div className={`${WRAP} space-y-12 pb-12 pt-6 lg:pt-12`}>
      {/* Phone and tablet: one column. Desktop: words left, photo right, so the
       * photo never runs the full container width at 4:3. */}
      <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
        <Hero nextEvent={nextEvent} />
        <section aria-label="Photo from a community event">
          <Photo
            src={HERO_PHOTO}
            alt="Claude Community Kenya members at a meetup"
            caption={HERO_PHOTO_CREDIT}
            ratio="4/3"
            priority
            sizes="(min-width: 1024px) 560px, 100vw"
          />
        </section>
      </div>
      {/* Below the hero, a reading column on desktop so rows do not stretch to 1180px. */}
      <div className="space-y-12 lg:max-w-3xl">
        <SeasonSection
          season={season}
          live={seasonLive}
          dates={seasonDates}
          held={seasonHeld}
          lastEvent={lastEvent}
        />
        <WhatWeDo />
        <FeaturedWork posts={featured} />
        {latestReport ? <LatestReportPanel report={latestReport} /> : null}
        <HowToJoin />
        <FaqSection items={faqItems} />
      </div>
    </div>
  );
}

/* ─────────────────────────── 1. Hero ─────────────────────────── */

function Hero({ nextEvent }: { nextEvent: Event | null }) {
  return (
    <section className="space-y-5">
      <h1 className={H1}>Learn Claude with people near you.</h1>
      <p className={`${LEAD} max-w-[620px]`}>
        Free, independent and run by volunteers. Meetups, workshops and a WhatsApp room that answers questions.
        Beginners are welcome.
      </p>
      {nextEvent ? (
        <EventTicket event={nextEvent} href={`/events/${nextEvent.slug}`} actionLabel="See details" />
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button href="/join" className="w-full sm:w-auto">
          Join on WhatsApp
        </Button>
        <Button variant="outline" href="/events" className="w-full sm:w-auto">
          See events
        </Button>
      </div>
      {nextEvent ? null : (
        <p className="text-small text-ink-muted">
          No event is scheduled right now. The WhatsApp group hears first.
        </p>
      )}
    </section>
  );
}

/* ─────────────────────────── 2. Season ─────────────────────────── */

function EventGroup({ label, events }: { label: string; events: Event[] }) {
  if (events.length === 0) return null;
  return (
    <div>
      <p className={GROUP_LABEL}>{label}</p>
      <ul className={LIST}>
        {events.map((event) => (
          <li key={event.slug}>
            <EventRow event={event} href={`/events/${event.slug}`} />
          </li>
        ))}
      </ul>
    </div>
  );
}

interface SeasonSectionProps {
  season: Season;
  live: boolean;
  dates: Event[];
  held: Event[];
  lastEvent: Event | null;
}

function SeasonSection({ season, live, dates, held, lastEvent }: SeasonSectionProps) {
  if (live) {
    return (
      <section aria-labelledby="home-season-heading" className="space-y-4">
        <SectionHeading
          id="home-season-heading"
          title={season.name}
          action={{ label: "See the season", href: `/season/${season.slug}` }}
        />
        <EventGroup label="Coming up" events={dates} />
        <EventGroup label="So far" events={held} />
      </section>
    );
  }
  return (
    <section aria-label="Last event and next season" className="space-y-4">
      {lastEvent ? (
        <>
          <SectionHeading title="Last event" />
          <ul className={LIST}>
            <li>
              <EventRow event={lastEvent} href={`/events/${lastEvent.slug}`} />
            </li>
          </ul>
          <Link href={`/events/${lastEvent.slug}`} className={LINK}>
            See what happened
          </Link>
        </>
      ) : null}
      <p className="text-small text-ink-muted">
        The next season is being planned. Dates will appear here once they are set.
      </p>
    </section>
  );
}

/* ─────────────────────────── 3. What we do ─────────────────────────── */

const WHAT_WE_DO = [
  { title: "Meetups", body: "Meet people near you who are building with Claude." },
  { title: "Workshops", body: "Learn by building, with people beside you who have used the tool." },
  { title: "Impact Labs", body: "Make something real over a set programme and see it published." },
  { title: "Conversations", body: "Talk through how Claude fits real work, then read what came out of it." },
] as const;

function WhatWeDo() {
  return (
    <section aria-labelledby="home-what-heading" className="space-y-4">
      <SectionHeading id="home-what-heading" title="What we do" />
      <ul className="divide-y divide-sand">
        {WHAT_WE_DO.map((item) => (
          <li key={item.title} className="py-3.5 first:pt-0">
            <p className="font-inter text-subtitle font-semibold text-ink">{item.title}</p>
            <p className="font-inter text-small text-ink-soft">{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ─────────────────────────── 4. Built by members ─────────────────────────── */

function FeaturedWork({ posts }: { posts: HomeData["featured"] }) {
  if (posts.length === 0) {
    return (
      <section aria-labelledby="home-work-heading" className="space-y-4">
        <SectionHeading id="home-work-heading" title="Built by members" />
        <p className="text-small text-ink-soft">
          Nothing is featured yet. If you have built something with Claude, share it and it could be the first.
        </p>
        <Button variant="outline" href="/showcase/submit" className="w-full sm:w-auto">
          Share your work
        </Button>
      </section>
    );
  }
  return (
    <section aria-labelledby="home-work-heading" className="space-y-4">
      <SectionHeading
        id="home-work-heading"
        title="Built by members"
        action={{ label: "See all work", href: "/showcase" }}
      />
      <div className="grid gap-4 md:grid-cols-3">
        {posts.slice(0, 3).map((post) => (
          <WorkCard key={post.id} submission={post} compact />
        ))}
      </div>
    </section>
  );
}

/* ─────────────────────────── 5. Latest report ─────────────────────────── */

function LatestReportPanel({ report }: { report: LatestReport }) {
  // Impact Lab recaps are internal pages; Conversations reports are off-site documents.
  const kind = report.external ? "Conversations report" : "Impact Lab recap";
  // "Nairobi | Fable 5.1 Build Day": the place moves to the line under the title.
  const { title, city } = splitTitleCity(report.title);
  const meta = [kind, city, reportDate(report.date)].filter(Boolean).join(", ");
  return (
    <section aria-labelledby="home-report-heading" className={`${PANEL_DARK} space-y-4 p-5`}>
      <div className="space-y-1">
        <h2
          id="home-report-heading"
          className="break-words font-display text-title font-medium tracking-tight text-on-panel-dark sm:text-title-sm"
        >
          {title}
        </h2>
        <p className="text-small text-on-panel-dark-muted">{meta}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button href={report.href} external={report.external} className="w-full sm:w-auto">
          Read the report
        </Button>
        <Button variant="onDark" href="/reports" className="w-full sm:w-auto">
          All reports
        </Button>
      </div>
    </section>
  );
}

/* ─────────────────────────── 6. How to join ─────────────────────────── */

const JOIN_STEPS = [
  { title: "Say hello on WhatsApp", body: "Read along or ask your first question." },
  { title: "Pick an event", body: "Come to one when it suits you." },
  { title: "Bring something to share", body: "A project, a question or an idea. Whenever you are ready." },
] as const;

function HowToJoin() {
  return (
    <section aria-labelledby="home-join-heading" className="space-y-4 rounded-panel bg-band-bg p-5 text-on-band">
      <div className="space-y-1">
        <h2 id="home-join-heading" className="font-display text-title font-medium tracking-tight sm:text-title-sm">
          Three steps to join
        </h2>
        <p className="font-inter text-body">There is no application and no fee.</p>
      </div>
      <ol className="space-y-4">
        {JOIN_STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full border border-on-band font-inter text-small font-semibold"
            >
              {index + 1}
            </span>
            <div>
              <p className="font-inter text-body font-semibold">{step.title}</p>
              <p className="font-inter text-small">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <Button variant="onBand" href="/join" className="w-full">
        Join on WhatsApp
      </Button>
    </section>
  );
}

/* ─────────────────────────── 7. Questions ─────────────────────────── */

function FaqSection({ items }: { items: HomeData["faqItems"] }) {
  return (
    <section aria-labelledby="home-faq-heading" className="space-y-4">
      <SectionHeading id="home-faq-heading" title="Questions" action={{ label: "All questions", href: "/faq" }} />
      {items.length > 0 ? (
        <FaqAccordion items={items} variant="rule" />
      ) : (
        <p className="text-small text-ink-soft">Our questions and answers are on the FAQ page.</p>
      )}
    </section>
  );
}
