"use client";

/**
 * KaribuEventDetail: the event page, built for a phone (date, place and cost first).
 *
 * Ports event-detail.dc.html and preserves every dynamic feature of the
 * Terminal Noir page, restyled: cover, about, schedule, sidebar (when/where/
 * cost + register + ask), photo strip, scheduled demos, demo-request form,
 * share links, and related events. All content is DB-backed.
 */

import { useState } from "react";
import Link from "next/link";
import { SiteImage } from "./kit/SiteImage";
import { ChevronLeft, Clock, MapPin, Tag, Twitter, Linkedin, Link as LinkIcon, type LucideIcon } from "lucide-react";
import type { Event } from "@/lib/types";
import type { DemoRequestView, PhotoView } from "@/lib/data";
import { useSocialLinks } from "@/contexts/SocialLinksContext";
import { PhotoLightbox } from "@/components/gallery/PhotoLightbox";
import { KaribuDemoRequestForm } from "@/components/karibu/KaribuDemoRequestForm";
import { eventImageProps } from "@/components/karibu/photos";
import { EventActionBar } from "@/components/karibu/EventActionBar";
import { EventCoverPlaceholder } from "@/components/karibu/EventCoverPlaceholder";
import { Reveal } from "@/components/karibu/motion/Reveal";
import {
  BADGE_CLAY,
  BADGE_SAND,
  Button,
  EventRow,
  H1,
  LEAD,
  LINK,
  NewTabNote,
  SectionHeading,
  TYPE_LABEL,
  WRAP,
  formatDate as fmt,
  parseEventDate as parseDate,
  splitTitleCity,
} from "@/components/karibu/kit";
import { eventAction, type EventAction } from "@/lib/events/event-list";
import { isEventPast } from "@/lib/event-dates";
import { EventQaBlock } from "@/components/karibu/conversations/EventQaBlock";
import { KaribuWinnersSection } from "@/components/karibu/KaribuWinnersSection";
import { KaribuProjectsSection } from "@/components/karibu/KaribuProjectsSection";
import { EventBodyTabs } from "@/components/karibu/EventBodyTabs";
import type { EventResults } from "@/lib/impact-lab/event-results";
import type { EventProject } from "@/lib/impact-lab/event-projects";
import type { OpenQuestionSessionView } from "@/lib/conversations/queries";

interface AgendaEntry {
  date: string;
  title: string;
  hash: string;
}

interface KaribuEventDetailProps {
  event: Event;
  descriptionParagraphs: string[];
  agendaEntries?: AgendaEntry[];
  approvedDemos: DemoRequestView[];
  relatedEvents: Event[];
  photos: PhotoView[];
  twitterShareUrl: string;
  linkedInShareUrl: string;
  /** Null when the event has no open EventQuestionSession — the whole Q&A section is skipped. */
  openQuestionSession: OpenQuestionSessionView | null;
  /**
   * The Impact Lab cohort whose judge panel belongs on this page, or null when
   * this event is not a hackathon or is not linked to a cohort. The section
   * fetches its own data (see KaribuJudgesSection) and renders nothing until
   * a panel is published, so a non-null cohort with no judges is not an error.
   */
  judgesCohort: string | null;
  /** `/impact-lab/[cohort]` when this event's cohort has published a public recap, else null. */
  recapHref: string | null;
  /** The published winners for this event's cohort; null until results are published. */
  results: EventResults | null;
  /** Every submitted project for this event's cohort, from the published record; null until published. */
  projects: EventProject[] | null;
}

export function KaribuEventDetail({
  event,
  descriptionParagraphs,
  agendaEntries,
  approvedDemos,
  relatedEvents,
  photos,
  twitterShareUrl,
  linkedInShareUrl,
  openQuestionSession,
  judgesCohort,
  recapHref,
  results,
  projects,
}: KaribuEventDetailProps) {
  const { whatsapp } = useSocialLinks();
  const dt = parseDate(event.date);
  const registerUrl = event.registrationUrl || event.lumaUrl;
  // Status alone is not enough: it is set by hand in admin. `eventAction` decides by date first.
  const action = eventAction(event);
  const isPast = action === "ended" || event.status === "completed" || isEventPast(event.date);
  const headline = splitTitleCity(event.title).title;
  const shortDate = dt ? fmt(dt, { weekday: "short", day: "numeric", month: "short" }) : event.date;
  const canMakeAttendingCard =
    !isPast && (event.status === "upcoming" || event.status === "registration-open");

  // The About tab: everything in the body except the winners and judges
  // sections, which get their own tabs below.
  const aboutPanel = (
    <>
      {/* About */}
      <SectionHeading title={`About this ${TYPE_LABEL[event.type].toLowerCase()}`} />
      <div className="mb-7 max-w-[65ch] space-y-4">
        {descriptionParagraphs.map((p, i) => (
          <p key={i} className="font-inter text-body text-ink-soft">
            {p}
          </p>
        ))}
      </div>

      {/* Schedule */}
      {agendaEntries && agendaEntries.length > 0 && (
        <>
          <SectionHeading title="The day, roughly" />
          <div className="mb-7 flex flex-col gap-2.5">
            {agendaEntries.map((a) => (
              <div key={a.hash} className="flex gap-3 font-inter text-body text-ink-soft">
                {a.date && <span className="font-bold text-clay">{a.date}</span>}
                <span>{a.title}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Highlights / who it's for */}
      {event.highlights && event.highlights.length > 0 ? (
        <>
          <SectionHeading title="Highlights" />
          <ul className="mb-7 space-y-2">
            {event.highlights.map((h, i) => (
              <li key={i} className="flex gap-2.5 font-inter text-body text-ink-soft">
                <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-clay" />
                {h}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <SectionHeading title="Who it's for" />
          <p className="mb-7 max-w-[65ch] font-inter text-body text-ink-soft">
            Anyone curious: students, founders and developers. If you can
            open a laptop, you can take part. Bring a charger.
          </p>
        </>
      )}

      {/* Photos */}
      {photos.length > 0 && <PhotoStrip photos={photos} />}

      {/* Scheduled demos */}
      {approvedDemos.length > 0 && (
        <div className="mt-9">
          <SectionHeading title="Scheduled demos" />
          <div className="space-y-3">
            {approvedDemos.map((demo) => (
              <div key={demo.id} className="rounded-card border border-sand bg-paper-card p-5">
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-display text-subtitle text-ink">{demo.projectTitle}</span>
                  <span className="font-inter text-caption text-ink-muted">
                    {demo.estimatedTime} min
                  </span>
                </div>
                <p className="mb-2 font-inter text-small text-ink-soft">
                  {demo.description}
                </p>
                <div className="flex flex-wrap items-center gap-3 font-inter text-caption text-ink-muted">
                  <span>by {demo.name}</span>
                  {demo.demoUrl && (
                    <a
                      href={demo.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={LINK}
                    >
                      Live demo
                      <NewTabNote />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Demo request form: upcoming meetups and workshops only. A hackathon's
          demos come from its heats and the logged-in dashboard submission,
          and Conversations events have their own participation forms. */}
      {!isPast && event.type !== "hackathon" && event.type !== "conversations" && (
        <div className="mt-9">
          <SectionHeading title="Request a demo slot" />
          <p className="mb-5 max-w-[65ch] font-inter text-body text-ink-soft">
            Have something to show? Request a slot to demo your project to the
            room.
          </p>
          <KaribuDemoRequestForm eventSlug={event.slug} />
        </div>
      )}

      {/* The public recap — once results are published */}
      {recapHref && (
        <div className="mt-9">
          <Button href={recapHref}>See the results</Button>
        </div>
      )}

      {/* Q&A — only when this event has an open EventQuestionSession */}
      {openQuestionSession && (
        <EventQaBlock eventSlug={event.slug} session={openQuestionSession} />
      )}

      {/* "I'm attending" card — upcoming events only. A plain anchor, not next/link:
          the page needs a full document load so the analytics script, which the
          root layout mounts once per document, never starts on that route. */}
      {canMakeAttendingCard && (
        <div className="mt-9 rounded-card border border-sand bg-paper-card p-5">
          <p className="font-display text-subtitle font-medium text-ink">
            Registered for this event?
          </p>
          <p className="mt-1 font-inter text-small text-ink-soft">
            Make an &ldquo;I&rsquo;m attending&rdquo; card from your photo to share.
          </p>
          <a
            href={`/events/${event.slug}/attending`}
            className="mt-3 inline-flex min-h-ctl items-center justify-center rounded-card bg-band-bg px-5 font-inter text-body font-semibold text-on-band transition-colors hover:bg-band-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2"
          >
            Make my card
          </a>
        </div>
      )}

      {/* Share */}
      <div className="mt-9 flex items-center gap-3 border-t border-sand pt-6">
        <span className="font-inter text-caption font-semibold text-ink-muted">
          Share
        </span>
        <ShareLink href={twitterShareUrl} label="Share on X">
          <Twitter className="h-4 w-4" />
        </ShareLink>
        <ShareLink href={linkedInShareUrl} label="Share on LinkedIn">
          <Linkedin className="h-4 w-4" />
        </ShareLink>
        <ShareLink href={`/events/${event.slug}`} label="Event link" internal>
          <LinkIcon className="h-4 w-4" />
        </ShareLink>
      </div>
    </>
  );

  // The winners, straight under the description once published.
  const winnersPanel = results ? (
    <div className="mb-9">
      <KaribuWinnersSection results={results} />
    </div>
  ) : undefined;

  // Every submitted project, its own tab once published.
  const projectsPanel = projects && projects.length > 0 ? (
    <div className="mb-9">
      <KaribuProjectsSection projects={projects} />
    </div>
  ) : undefined;

  return (
    <>
      {action === "register" && registerUrl && <EventActionBar dateLabel={shortDate} registerUrl={registerUrl} />}

      {/* Back link */}
      <div className={`${WRAP} pt-4`}>
        <Link href="/events" className={`${LINK} gap-1`}>
          <ChevronLeft aria-hidden="true" className="size-5" />
          All events
        </Link>
      </div>

      {/* Event: header + body share one grid so the main column flows
          continuously past the poster. On a phone the order is header, facts
          and actions, poster, body; from `lg` the poster and facts card sit
          together in the right rail. */}
      <section
        // Rows are `auto 1fr` on purpose: the rail spans both rows, and a grid
        // shares a spanning item's height across auto rows, which pushed the
        // body down whenever the rail was taller than header plus body (a short
        // tab, say). With row two flexible, the slack lands there instead.
        className={`${WRAP} grid grid-cols-1 items-start gap-8 pb-12 pt-2 lg:grid-cols-[1fr_400px] lg:grid-rows-[auto_1fr] lg:gap-10`}
        aria-label="Event"
      >
        {/* Header text: status and place chips, title, lead description */}
        <div data-hero-rise="" className="min-w-0 lg:col-start-1 lg:row-start-1">
          <div className="mb-4 flex flex-wrap gap-2">
            {STATUS_CHIP[action] && (
              <span className={action === "register" ? BADGE_CLAY : BADGE_SAND}>{STATUS_CHIP[action]}</span>
            )}
            <span className={BADGE_SAND}>{event.city}</span>
            <span className={BADGE_SAND}>{TYPE_LABEL[event.type]}</span>
            {event.audiences?.includes("all-levels") && <span className={BADGE_SAND}>All levels</span>}
          </div>
          <h1 className={`mb-4 break-words ${H1}`}>{headline}</h1>
          <p className={`${LEAD} break-words`}>{event.description}</p>
        </div>

        {/*
          The rail holds the facts card and the poster. The poster is square
          and shows whole (`object-contain`): organisers author them square, and
          a cropped frame cut most of a poster away. The rail spans both grid
          rows so its height never forces the header row tall. On a phone the
          facts card comes first (`order`), so date, place and cost sit above
          the poster; from `lg` the poster leads and the card sits under it.
        */}
        <div data-hero-rise="" className="flex flex-col gap-8 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <div className="order-1 rounded-card border border-sand bg-paper-card p-5 lg:order-2">
            <dl className="mb-5 flex flex-col gap-4">
              <FactRow icon={Clock} label="When">
                {dt ? fmt(dt, { weekday: "short", day: "numeric", month: "long", year: "numeric" }) : event.date}
                {event.time && <span className="block text-ink-soft">{event.time}</span>}
              </FactRow>
              <FactRow icon={MapPin} label="Where">
                {event.venue}
                <span className="block text-ink-soft">{event.city}</span>
              </FactRow>
              <FactRow icon={Tag} label="Cost">
                Free
                <span className="block text-ink-soft">{TYPE_LABEL[event.type]}</span>
              </FactRow>
            </dl>

            <div className="flex flex-col gap-3">
              {action === "register" && registerUrl && (
                <Button href={registerUrl} external>
                  Register for free
                </Button>
              )}
              {action === "register" && whatsapp && (
                <Button href={whatsapp} external variant="outline">
                  Ask a question
                </Button>
              )}
              {action === "sold-out" && whatsapp && (
                <Button href={whatsapp} external variant="outline">
                  Sold out. Get told about the next one
                </Button>
              )}
              {action === "ended" && recapHref && (
                <Button href={recapHref} variant="outline">
                  Read the recap
                </Button>
              )}
            </div>
          </div>

          <div className="order-2 w-full max-w-[420px] lg:order-1 lg:max-w-none">
            <div className="frame-base frame-plate rounded-card border border-sand-2">
              <SiteImage
                {...eventImageProps(event)}
                fill
                priority
                sizes="(min-width: 1024px) 400px, (min-width: 480px) 420px, 100vw"
                fallback={<EventCoverPlaceholder event={event} size="lg" />}
              />
            </div>
          </div>
        </div>

        {/* Body: About onward, continuing straight below the header text.
            Once winners, projects and judges are published this column runs
            long, so it splits into tabs (About / Winners / Projects / Judges)
            — see EventBodyTabs. The judges tab appears only once its panel
            has loaded with someone in it; an ordinary event with none of
            these gets no tab bar. */}
        <Reveal className="min-w-0 lg:col-start-1 lg:row-start-2">
          <EventBodyTabs
            about={aboutPanel}
            winners={winnersPanel}
            projects={projectsPanel}
            judgesCohort={judgesCohort}
          />
        </Reveal>
      </section>

      {/* More events */}
      {relatedEvents.length > 0 && (
        <section className={`${WRAP} pb-14`} aria-label="More events">
          <Reveal>
            <div className="border-t border-sand pt-6">
              <SectionHeading title="More events" />
              <div className="flex flex-col divide-y divide-sand">
                {relatedEvents.map((related) => (
                  <EventRow key={related.slug} event={related} href={`/events/${related.slug}`} />
                ))}
              </div>
            </div>
          </Reveal>
        </section>
      )}
    </>
  );
}

/* ─────────────────────────── Photo strip ─────────────────────────── */

function PhotoStrip({ photos }: { photos: PhotoView[] }) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const limit = 9;

  return (
    <section id="event-photos" className="mt-9 scroll-mt-20" aria-labelledby="event-photos-heading">
      <div className="mb-4">
        <h2 id="event-photos-heading" className="font-display text-title font-medium tracking-tight text-ink">
          Photos from this event
        </h2>
      </div>
      <ul id="event-photo-grid" className="grid grid-cols-3 gap-2 md:gap-3" role="list">
        {photos.map((photo, i) => {
          return (
            <li key={photo.id} hidden={!expanded && i >= limit}>
              <button
                type="button"
                onClick={() => setLightboxIndex(i)}
                aria-haspopup="dialog"
                aria-label={`Open photo ${i + 1} of ${photos.length} — ${photo.alt || photo.caption || "Event photo"}`}
                className="group relative block w-full overflow-hidden rounded-card border border-sand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay/50"
              >
                <div className="relative aspect-square w-full overflow-hidden">
                  <SiteImage
                    filteredPhoto
                    unoptimized={photo.fromR2}
                    src={photo.thumbnailUrl ?? photo.url}
                    alt={photo.alt || photo.caption || photo.event?.title || "Community gathering"}
                    fill
                    sizes="(max-width: 640px) 33vw, 200px"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                  />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 font-inter text-small">
        {photos.length > limit && (
          <button
            type="button"
            className="min-h-11 font-semibold text-ink"
            aria-controls="event-photo-grid"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Show fewer" : `Show all ${photos.length} photos`}
          </button>
        )}
        <a href="/photos/remove" className="ml-auto inline-flex min-h-11 items-center text-clay underline underline-offset-4">
          Request removal
        </a>
      </div>
      <PhotoLightbox
        photos={photos}
        currentIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onIndexChange={setLightboxIndex}
      />
    </section>
  );
}

/* ─────────────────────────── bits ─────────────────────────── */

/** Status chip text per action; an event with no clear action gets no chip. */
const STATUS_CHIP: Record<EventAction, string | null> = {
  register: "Registration open",
  "sold-out": "Sold out",
  ended: "This event has ended",
  none: null,
};

/** One row of the facts list: an icon, a small label, then the value. */
function FactRow({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <Icon aria-hidden="true" className="mt-1 size-5 shrink-0 text-clay" />
      <div className="min-w-0">
        <dt className="font-inter text-caption font-semibold text-ink-muted">{label}</dt>
        <dd className="break-words font-inter text-body text-ink">{children}</dd>
      </div>
    </div>
  );
}

function ShareLink({
  href,
  label,
  children,
  internal,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
  internal?: boolean;
}) {
  const cls =
    "flex size-11 items-center justify-center rounded-ctl border border-sand-2 text-ink-soft transition-colors hover:border-ink hover:text-ink";
  if (internal) {
    return (
      <Link href={href} aria-label={label} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label} (opens in a new tab)`} className={cls}>
      {children}
    </a>
  );
}
