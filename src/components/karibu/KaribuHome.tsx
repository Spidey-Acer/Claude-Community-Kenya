/**
 * KaribuHome: the Home page, rebuilt phone first on the shared kit.
 *
 * Order: hero (a dark band: a waving ribbon of real event photos, a season
 * line with its dates and cities, the headline, next-event ticket and
 * buttons) -> season (or last event) -> what we do -> built by members ->
 * latest report -> how to join -> questions. Below lg the
 * ribbon runs edge to edge above the words; at lg the words sit left and the
 * ribbon flies off the right edge (Peter's pick, 9 Dec 2026: the dark flag
 * band). Sections below the hero have 48px between them, 96px at lg.
 * No counts, no scroll-reveal wrappers: everything is visible without JS.
 *
 * A server component: data arrives as props from `src/app/page.tsx` and every
 * join button points at `/join`. FaqAccordion and PhotoFlag are the client parts.
 */

import Link from "next/link";
import type { Event } from "@/lib/types";
import { seasonDateRange, type Season } from "@/data/seasons";
import type { HomeData, LatestReport } from "@/lib/home/home-data";
import { FaqAccordion } from "@/components/karibu/FaqAccordion";
import { toneCycle, toneClass } from "@/lib/tones";
import {
  Button,
  EventCard,
  EventTicket,
  H1_ON_DARK,
  SectionHeading,
  splitTitleCity,
  WorkCard,
  WRAP,
} from "@/components/karibu/kit";
import { PhotoFlag } from "@/components/karibu/PhotoFlag";

const LIST = "flex flex-col gap-3";
const GROUP_LABEL = "mb-3 font-inter text-small font-medium text-clay";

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
  flagPhotos,
}: HomeData & {
  /** The hero ribbon photos, with any an admin has hidden already left out. */
  flagPhotos: readonly string[];
}) {
  return (
    <>
      {/* The hero is a dark band. Phones: the waving photo ribbon runs edge to
       * edge on top, the words sit under it. Desktop: words on the left, the
       * ribbon flies off the right edge of the screen. */}
      <div className="relative isolate overflow-hidden bg-panel-dark">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-48 -right-40 -z-10 h-[520px] w-[860px] rounded-full bg-clay/25 blur-3xl"
        />
        <div className="flex flex-col pb-12 pt-4 lg:min-h-[640px] lg:justify-center lg:py-16">
          <div className={`${WRAP} w-full`}>
            <Hero nextEvent={nextEvent} season={season} seasonLive={seasonLive} />
          </div>
          <div className="order-first mb-5 lg:absolute lg:inset-y-0 lg:left-[46%] lg:right-0 lg:order-none lg:mb-0 lg:flex lg:flex-col lg:justify-center">
            <PhotoFlag
              photos={flagPhotos}
              label="Photos from Claude Community Kenya meetups, workshops and build days"
              controlsClassName="px-5 md:px-10 lg:px-0 lg:pl-[18%]"
              footer={
                <Link
                  href="/photos/remove"
                  className="inline-flex min-h-11 items-center font-inter text-small text-on-panel-dark-muted underline decoration-on-panel-dark-muted/50 underline-offset-4 transition-colors hover:text-clay-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-light"
                >
                  Want a photo of you removed?
                </Link>
              }
            />
          </div>
        </div>
      </div>
      <div className={`${WRAP} space-y-12 pb-12 lg:space-y-24 lg:pb-24 lg:pt-24`}>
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
    </>
  );
}

/* ─────────────────────────── 1. Hero ─────────────────────────── */

interface HeroProps {
  nextEvent: Event | null;
  season: Season;
  /** Only a live season gets the line above the headline; a finished one would date the page. */
  seasonLive: boolean;
}

function Hero({ nextEvent, season, seasonLive }: HeroProps) {
  return (
    <section className="space-y-5 lg:max-w-[min(480px,40vw)]">
      {seasonLive ? (
        <p className="font-inter text-small font-medium text-on-panel-dark-muted">
          <Link
            href={`/season/${season.slug}`}
            className="inline-flex min-h-11 items-center text-clay-light underline decoration-clay-light/50 underline-offset-4 transition-colors hover:text-on-panel-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-light"
          >
            {season.name}
          </Link>
          <span aria-hidden="true"> · </span>
          <span className="sr-only">, </span>
          {seasonDateRange(season)}
          {season.cities.length > 0 ? ` · ${season.cities.join(" and ")}` : ""}
        </p>
      ) : null}
      <h1 className={H1_ON_DARK}>Learn Claude with people near you.</h1>
      <p className="max-w-[620px] font-inter text-body text-on-panel-dark-muted">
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
        <Button variant="onDark" href="/events" className="w-full sm:w-auto">
          See events
        </Button>
      </div>
      {nextEvent ? null : (
        <p className="text-small text-on-panel-dark-muted">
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
            <EventCard
              event={event}
              href={`/events/${event.slug}`}
              actionLabel={label === "Coming up" ? "See details" : "See what happened"}
              upcoming={label === "Coming up"}
              compact
            />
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
        {dates.length + held.length > 0 ? (
          <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-10 lg:space-y-0">
            <EventGroup label="Coming up" events={dates} />
            <EventGroup label="So far" events={held} />
          </div>
        ) : null}
      </section>
    );
  }
  return (
    <section aria-label="Last event and next season" className="space-y-4">
      <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-10 lg:space-y-0">
        {lastEvent ? (
          <div className="space-y-4">
            <SectionHeading title="Last event" />
            <ul className={LIST}>
              <li>
                <EventCard event={lastEvent} href={`/events/${lastEvent.slug}`} actionLabel="See what happened" compact />
              </li>
            </ul>
          </div>
        ) : null}
        <div className="cck-card tone-ink lg:mt-[3.25rem]">
          <p className="cck-card-label">Next season</p>
          <p className="cck-card-title">Dates are being planned.</p>
          <p className="cck-card-body">They will appear here once they are set. The WhatsApp group hears first.</p>
        </div>
      </div>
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
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {WHAT_WE_DO.map((item, index) => (
          <li key={item.title} className={`cck-card min-h-[180px] ${toneClass(toneCycle(index))}`}>
            <p className="cck-card-label">{String(index + 1).padStart(2, "0")}</p>
            <p className="cck-card-title cck-card-foot">{item.title}</p>
            <p className="cck-card-body">{item.body}</p>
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
    <section aria-labelledby="home-report-heading" className="cck-card tone-ink !gap-4">
      <div className="space-y-1">
        <h2
          id="home-report-heading"
          className="cck-card-title break-words sm:!text-title-sm"
        >
          {title}
        </h2>
        <p className="cck-card-body">{meta}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button href={report.href} external={report.external} className="w-full !bg-ink !text-[var(--t-bg)] sm:w-auto">
          Read the report
        </Button>
        <Button variant="outline" href="/reports" className="w-full !bg-transparent sm:w-auto">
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
    <section aria-labelledby="home-join-heading" className="cck-card tone-clay !gap-5 sm:p-8">
      <div className="space-y-1">
        <h2 id="home-join-heading" className="cck-card-title sm:!text-title-sm">
          Three steps to join
        </h2>
        <p className="cck-card-body">There is no application and no fee.</p>
      </div>
      <ol className="space-y-4 lg:grid lg:grid-cols-3 lg:gap-6 lg:space-y-0">
        {JOIN_STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full border border-ink font-inter text-small font-medium text-ink"
            >
              {index + 1}
            </span>
            <div>
              <p className="font-inter text-body font-medium text-ink">{step.title}</p>
              <p className="font-inter text-small text-ink-soft">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <Button href="/join" className="w-full !bg-ink !text-[var(--t-bg)] hover:opacity-90">
        Join on WhatsApp
      </Button>
    </section>
  );
}

/* ─────────────────────────── 7. Questions ─────────────────────────── */

function FaqSection({ items }: { items: HomeData["faqItems"] }) {
  return (
    <section
      aria-labelledby="home-faq-heading"
      className="space-y-4 lg:grid lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-12 lg:space-y-0"
    >
      <SectionHeading id="home-faq-heading" title="Questions" action={{ label: "All questions", href: "/faq" }} />
      {items.length > 0 ? (
        <FaqAccordion items={items} variant="rule" />
      ) : (
        <p className="text-small text-ink-soft">Our questions and answers are on the FAQ page.</p>
      )}
    </section>
  );
}
