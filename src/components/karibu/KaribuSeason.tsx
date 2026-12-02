/**
 * KaribuSeason: the season hub, built for a phone as one list of what
 * happened. Order: season name and dates, "Coming up", "So far", recaps and
 * reports, photos, posts, then the closing band. Every section but "So far"
 * is hidden when it has nothing in it. Server component, no state. Shows no
 * member, attendee or city counts, and only photos that exist as MeetupPhoto
 * rows.
 */

import Link from "next/link"
import type { Season } from "@/data/seasons"
import { splitEvents, eventAction } from "@/lib/events/event-list"
import { signupUrl } from "@/lib/seasons/calendar"
import type { SeasonData } from "@/lib/seasons/queries"
import { formatDate } from "@/lib/utils"
import { CtaBand } from "@/components/karibu/CtaBand"
import { Button, Clawd, EventRow, H1, LEAD, Photo, SectionHeading, WRAP } from "@/components/karibu/kit"

/** Most photos shown; the site has no gallery page to send the rest to. */
const PHOTO_MAX = 6
const PHOTO_SIZES = "(min-width: 1024px) 380px, 50vw"
const DEFAULT_PHOTO_CAPTION = "From a season event"
const LIST_CLASS = "flex flex-col divide-y divide-sand"
const OUTPUT_ROW_CLASS =
  "flex min-h-16 flex-col justify-center gap-0.5 py-3 transition-colors active:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
const SECTION_CLASS = `${WRAP} pb-10`

/** One recap or report, ready to render as a row. */
interface OutputRow {
  key: string
  title: string
  kind: string
  date: string
  href: string
  /** Recaps are pages on this site; reports are plain files. */
  isPage: boolean
}

interface KaribuSeasonProps {
  season: Season
  data: SeasonData
}

/** "16 October to 5 December 2026" from the season's inclusive `YYYY-MM-DD` bounds. */
function seasonDateRange(season: Season): string {
  const format = (day: string, withYear: boolean) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      ...(withYear ? { year: "numeric" } : {}),
      timeZone: "UTC",
    })
  const sameYear = season.start.slice(0, 4) === season.end.slice(0, 4)
  return `${format(season.start, !sameYear)} to ${format(season.end, true)}`
}

/** Epoch ms for sorting; an unparseable date ranks last (oldest). */
function dateRank(date: string): number {
  const parsed = Date.parse(date)
  return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed
}

/** Recaps and reports as one dated list, newest first. */
function outputRows(data: SeasonData): OutputRow[] {
  const recaps: OutputRow[] = data.recaps.map((recap) => ({
    key: `recap-${recap.cohort}`,
    title: recap.eventName,
    kind: "Recap",
    date: recap.publishedAt,
    href: `/impact-lab/${recap.cohort}`,
    isPage: true,
  }))
  const reports: OutputRow[] = data.reports.map((report) => ({
    key: `report-${report.eventSlug}`,
    title: report.eventTitle,
    kind: "Report",
    date: report.eventDate,
    href: report.reportUrl,
    isPage: false,
  }))
  return [...recaps, ...reports].sort((a, b) => dateRank(b.date) - dateRank(a.date))
}

export function KaribuSeason({ season, data }: KaribuSeasonProps) {
  // Same split as /events: completed status or a past Nairobi day is "So far".
  const { upcoming: comingUp, past: soFar } = splitEvents(data.events)
  const nextEvent = comingUp[0]
  const nextSignup = nextEvent && eventAction(nextEvent) === "register" ? signupUrl(nextEvent) : undefined
  const outputs = outputRows(data)
  const photos = data.photos.slice(0, PHOTO_MAX)

  return (
    <>
      <div className={`${WRAP} flex flex-col gap-2 pb-6 pt-6`}>
        <h1 className={`${H1} break-words`}>{season.name}</h1>
        <p className={LEAD}>{seasonDateRange(season)}</p>
        <p className="max-w-[65ch] font-inter text-body text-ink-soft">{season.intro}</p>
      </div>

      {comingUp.length > 0 && (
        <section aria-label="Coming up" className={SECTION_CLASS}>
          <SectionHeading title="Coming up" />
          <div className={LIST_CLASS}>
            {comingUp.map((event) => (
              <EventRow key={event.slug} event={event} href={`/events/${event.slug}`} />
            ))}
          </div>
          {nextSignup && (
            <Button href={nextSignup} external className="mt-4 w-full sm:w-auto">
              Register for free
            </Button>
          )}
        </section>
      )}

      <section aria-label="So far" className={SECTION_CLASS}>
        <SectionHeading title="So far" />
        {soFar.length > 0 ? (
          <div className={LIST_CLASS}>
            {soFar.map((event) => (
              <EventRow key={event.slug} event={event} href={`/events/${event.slug}`} />
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Clawd size="sm" />
            <p className="font-inter text-body text-ink-soft">Nothing has happened yet this season.</p>
          </div>
        )}
      </section>

      {outputs.length > 0 && (
        <section aria-label="Recaps and reports" className={SECTION_CLASS}>
          <SectionHeading title="Recaps and reports" />
          <div className={LIST_CLASS}>
            {outputs.map((output) => {
              const content = (
                <>
                  <span className="break-words font-inter text-subtitle font-semibold text-ink">{output.title}</span>
                  <span className="font-inter text-small text-ink-soft">
                    {output.kind} · {formatDate(output.date)}
                  </span>
                </>
              )
              return output.isPage ? (
                <Link key={output.key} href={output.href} className={OUTPUT_ROW_CLASS}>
                  {content}
                </Link>
              ) : (
                <a key={output.key} href={output.href} className={OUTPUT_ROW_CLASS}>
                  {content}
                </a>
              )
            })}
          </div>
        </section>
      )}

      {photos.length > 0 && (
        <section aria-label="Photos" className={SECTION_CLASS}>
          <SectionHeading title="Photos" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {photos.map((photo) => {
              const caption = photo.caption ?? photo.event?.title ?? DEFAULT_PHOTO_CAPTION
              return (
                <Photo
                  key={photo.id}
                  src={photo.thumbnailUrl ?? photo.url}
                  alt={photo.alt ?? caption}
                  caption={caption}
                  sizes={PHOTO_SIZES}
                />
              )
            })}
          </div>
        </section>
      )}

      {data.posts.length > 0 && (
        <section aria-label="Posts" className={SECTION_CLASS}>
          <SectionHeading title="Posts" />
          <div className={LIST_CLASS}>
            {data.posts.map((post) => (
              <Link key={post.slug} href={`/blog/${post.slug}`} className={OUTPUT_ROW_CLASS}>
                <span className="font-inter text-caption text-ink-muted">{formatDate(post.date)}</span>
                <span className="break-words font-inter text-subtitle font-semibold text-ink">{post.title}</span>
                <span className="line-clamp-1 font-inter text-small text-ink-soft">{post.excerpt}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className={`${WRAP} pb-16`}>
        <CtaBand />
      </div>
    </>
  )
}
