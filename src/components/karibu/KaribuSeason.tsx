/**
 * KaribuSeason: the season hub. Each event is a ticket and each photo a
 * print; recaps, reports and posts stay plain lists. Order: season name and dates, "Coming up", "So far", recaps and
 * reports, photos, posts, then the closing band. Every section but "So far"
 * is hidden when it has nothing in it. Server component, no state. Shows no
 * member, attendee or city counts. Its gallery combines uploads and
 * filtered static picks belonging to dated events in this season.
 */

import Link from "next/link"
import type { Season } from "@/data/seasons"
import { splitEvents, eventAction, isOnNow } from "@/lib/events/event-list"
import { signupUrl } from "@/lib/seasons/calendar"
import type { SeasonData } from "@/lib/seasons/queries"
import { formatDay, recapDate } from "@/lib/dates"
import { CtaBand } from "@/components/karibu/CtaBand"
import { Print } from "@/components/karibu/inner/Print"
import { Ticket } from "@/components/karibu/inner/Ticket"
import inner from "@/components/karibu/inner/Inner.module.css"
import { BrandPattern, Button, Clawd, eventDayMonth, LEAD, META, PostCard, SectionHeading, SlabMotion, splitEventTitle, splitTitleCity, TYPE_LABEL, WRAP } from "@/components/karibu/kit"
import type { Event } from "@/lib/types"
import { titleStep } from "@/components/karibu/kit/title-step"

/** Most photos shown; the site has no gallery page to send the rest to. */
const PHOTO_MAX = 6
const PHOTO_SIZES = "(min-width: 1024px) 380px, 50vw"
const DEFAULT_PHOTO_CAPTION = "From a season event"
const LIST_CLASS = "flex flex-col divide-y divide-sand"
const OUTPUT_ROW_CLASS =
  "flex min-h-16 flex-col justify-center gap-0.5 py-3 transition-colors active:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
const SECTION_CLASS = `${WRAP} ${inner.section}`

/** One recap or report, ready to render as a row. */
interface OutputRow {
  key: string
  title: string
  kind: string
  date: string
  href: string
  /** True when `date` is the publish date, which the row then says. */
  published?: boolean
  /** Recaps are pages on this site; reports are plain files. */
  isPage: boolean
}

interface KaribuSeasonProps {
  season: Season
  data: SeasonData
}

/** "16 October to 5 December 2026" from the season's inclusive `YYYY-MM-DD` bounds. */
function seasonDateRange(season: Season): string {
  const start = formatDay(season.start)
  const sameYear = season.start.slice(0, 4) === season.end.slice(0, 4)
  return `${sameYear ? start.slice(0, -5) : start} to ${formatDay(season.end)}`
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
    date: recap.eventDate ?? recap.publishedAt,
    published: !recap.eventDate,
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

/** Events as tickets; the whole ticket links to the event. */
function EventTickets({ events, strongFirst = false }: { events: readonly Event[]; strongFirst?: boolean }) {
  return (
    <ul className="grid gap-x-3 gap-y-4 md:grid-cols-2 lg:grid-cols-3">
      {events.map((event, i) => {
        const { day, month } = eventDayMonth(event.date)
        return (
          <li key={event.slug}>
            <Link href={`/events/${event.slug}`} className={inner.ticketLink}>
              <Ticket
                strong={strongFirst && i === 0}
                stub={<time dateTime={event.date}>{day} <small className="block">{month}</small></time>}
              >
                <p className={inner.name}>{splitEventTitle(event.title, event.city)}</p>
                <p className="mt-1 font-inter text-small text-ink-soft">{isOnNow(event) && "On now · "}{event.status === "sold-out" && "Sold out · "}{event.city} · {TYPE_LABEL[event.type]}</p>
              </Ticket>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function KaribuSeason({ season, data }: KaribuSeasonProps) {
  // Same split as /events: completed status or a past Nairobi day is "So far".
  const { upcoming: comingUp, past: soFar } = splitEvents(data.events)
  const nextEvent = comingUp[0]
  const nextSignup = nextEvent && eventAction(nextEvent) === "register" ? signupUrl(nextEvent) : undefined
  const outputs = outputRows(data)
  const photos = data.photos.slice(0, PHOTO_MAX)
  // One caption for every photo is said once, over the group.
  const captionOf = (photo: (typeof photos)[number]) => photo.caption ?? photo.event?.title ?? DEFAULT_PHOTO_CAPTION
  const sharedCaption = photos.length > 1 && new Set(photos.map(captionOf)).size === 1 ? captionOf(photos[0]) : undefined

  return (
    <>
      <SlabMotion />
      <header className={`${WRAP} pb-4 pt-10 sm:pt-16`}>
        {!photos.length && (
          <div className="relative mb-6 h-20 overflow-hidden rounded-card sm:h-36">
            <BrandPattern seed={season.slug} />
          </div>
        )}
        <h1 data-title={titleStep(season.name)} className={`${inner.title} mb-4 text-ink`}>{season.name}</h1>
        <p className={`${inner.kicker} mb-3`}>{seasonDateRange(season)}</p>
        <p className={`${LEAD} max-w-[62ch]`}>{season.intro}</p>
      </header>

      {comingUp.length > 0 && (
        <section aria-label="Coming up" className={SECTION_CLASS}>
          <SectionHeading title="Coming up" large />
          <EventTickets events={comingUp} strongFirst />
          {nextSignup && (
            <Button href={nextSignup} external className="mt-6 w-full sm:w-auto">
              Register for free
            </Button>
          )}
        </section>
      )}

      <section aria-label="So far" className={SECTION_CLASS}>
        <SectionHeading title="So far" large />
        {soFar.length > 0 ? (
          <EventTickets events={soFar} />
        ) : (
          <div className="flex items-center gap-3">
            <Clawd size="sm" />
            <p className="font-inter text-body text-ink-soft">Nothing has happened yet this season.</p>
          </div>
        )}
      </section>

      {outputs.length > 0 && (
        <section aria-label="Recaps and reports" className={SECTION_CLASS}>
          <SectionHeading title="Recaps and reports" large />
          <div className={LIST_CLASS}>
            {outputs.map((output) => {
              const { title, city } = splitTitleCity(output.title)
              const content = (
                <>
                  <span className="break-words font-inter text-subtitle font-semibold text-ink">{title}</span>
                  <span className="font-inter text-small tabular-nums text-ink-soft">
                    {[output.kind, city, recapDate(output.published ? undefined : output.date, output.date)].filter(Boolean).join(" · ")}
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
          <SectionHeading title="Photos" large />
          {sharedCaption && <p className={`${META} mb-4`}>{sharedCaption}</p>}
          <div className="grid grid-cols-2 gap-x-2 gap-y-6 lg:grid-cols-3 lg:gap-x-4">
            {photos.map((photo) => {
              const caption = captionOf(photo)
              return (
                <Print
                  flat
                  key={photo.id}
                  src={photo.thumbnailUrl ?? photo.url}
                  alt={photo.alt ?? caption}
                  caption={sharedCaption ? undefined : caption}
                  sizes={PHOTO_SIZES}
                />
              )
            })}
          </div>
        </section>
      )}

      {data.posts.length > 0 && (
        <section aria-label="Posts" className={SECTION_CLASS}>
          <SectionHeading title="Posts" large />
          <div className={LIST_CLASS}>
            {data.posts.map((post) => (
              <PostCard key={post.slug} post={post} />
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
