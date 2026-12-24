import type { Metadata } from "next"
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema"
import { HEALTH_LAB_COHORT, type StaticPhoto } from "@/components/karibu/photos"
import objects from "@/components/karibu/objects/Objects.module.css"
import { ReportBooklet } from "@/components/karibu/objects/ReportBooklet"
import booklets from "@/components/karibu/objects/ReportBooklet.module.css"
import { loadPublicPhotos, type PublicPhotos } from "@/lib/hidden-photos"
import { COMMUNITY_SHARE_IMAGE, SITE_CONFIG } from "@/lib/constants"
import { listPublishedConversationsReports } from "@/lib/conversations/queries"
import { listPublishedRecapCohorts } from "@/lib/impact-lab/public-recap-store"
import Link from "next/link"
import {
  Button,
  EmptyState,
  LEAD,
  NewTabNote,
  SlabMotion,
  splitTitleCity,
  WRAP,
} from "@/components/karibu/kit"

/**
 * The index `/reports` was 404ing behind — every published Conversations
 * write-up and Impact Lab recap, in one place. Sourced live from the
 * database on every request rather than a hand-maintained list, so a report
 * published later shows up here without a code change.
 */
export const dynamic = "force-dynamic"

/**
 * The one Conversations PDF known to exist in `public/reports/` at the time
 * this index was built (29 Aug 2026, Nairobi) — kept as a floor so the link
 * is never dangling even if its `ConversationsPage.reportUrl` has not been
 * set in the database. Deduplicated against the live query by URL.
 */
const KNOWN_PDF_FALLBACK = {
  eventTitle: "Claude Conversations — Nairobi",
  eventDate: "2026-08-29T00:00:00.000Z",
  reportUrl: "/reports/claude-conversations-nairobi-2026-08-29.pdf",
}

const CONVERSATIONS_INTRO =
  "Claude Conversations is where Kenyans decide what the community builds next: a room, a question, and a result we publish."

/**
 * Recaps whose event has a photo album, by the album's slug. Each pair is the
 * recap link its own event page carries; a recap without one prints its title.
 */
const RECAP_ALBUMS: Record<string, string> = {
  "build-day-2026-09": "nairobi-fable-51-build-day-mubldmlo",
  "impact-lab-2026-07": "impact-lab-ai-mashinani-mt2jpnek",
}

function recapPhoto(cohort: string, photos: PublicPhotos): StaticPhoto | undefined {
  if (cohort === HEALTH_LAB_COHORT) return photos.healthLab[0]
  return photos.eventAlbums.find((album) => album.slug === RECAP_ALBUMS[cohort])?.photos[0]
}

type ReportKind = "recap" | "conversation"

const KIND_LABEL: Record<ReportKind, string> = {
  recap: "Impact Lab recap",
  conversation: "Conversations report",
}

interface ReportEntry {
  kind: ReportKind
  photo?: StaticPhoto
  href: string
  title: string
  /** ISO date string. */
  date: string
}

/** A PDF is a file, not a page: it opens in a new tab through a plain anchor. */
function isExternal(href: string): boolean {
  return /^https?:\/\//.test(href) || /\.pdf(\?|#|$)/i.test(href)
}

/** True when the link is a PDF file, which the booklet marks so people know what they are opening. */
function isPdf(href: string): boolean {
  return /\.pdf(\?|#|$)/i.test(href)
}

/** "12 November 2026" for a report's ISO timestamp; the raw string when it is not a date. */
function reportDate(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  })
}

/** "Nairobi, 12 November 2026, PDF": the place when the title carries one, the date, and the file type. */
function reportDetail(entry: ReportEntry, city: string | null): string {
  return [city, reportDate(entry.date), isPdf(entry.href) && "PDF"].filter(Boolean).join(", ")
}

/** The newest recap by date; entries with an unreadable date never win. */
function newestEntry(entries: ReportEntry[]): ReportEntry | null {
  const stamp = (entry: ReportEntry) => {
    const time = new Date(entry.date).getTime()
    return Number.isNaN(time) ? -Infinity : time
  }
  return entries.reduce<ReportEntry | null>(
    (best, entry) => (best === null || stamp(entry) > stamp(best) ? entry : best),
    null,
  )
}

/** One report set large: its words and a button beside the open booklet. */
function FeaturedReport({ entry }: { entry: ReportEntry }) {
  const { title, city } = splitTitleCity(entry.title)
  const detail = reportDetail(entry, city)
  return (
    <div className={booklets.feature} data-slab-group="">
      <div>
        <p className={objects.kicker}>{KIND_LABEL[entry.kind]}</p>
        <h3 className={objects.heading}>
          {title}
        </h3>
        <p className="mb-6 text-body text-ink-soft">{detail}</p>
        <Button href={entry.href} external={isExternal(entry.href)} className="w-full sm:w-auto">
          Read the report
        </Button>
      </div>
      <ReportBooklet lead href={entry.href} title={title} detail={detail} photo={entry.photo} />
    </div>
  )
}

/** One report on the shelf. The whole booklet is the link. */
function ShelfReport({ entry }: { entry: ReportEntry }) {
  const { title, city } = splitTitleCity(entry.title)
  const booklet = <ReportBooklet href={entry.href} title={title} detail={reportDetail(entry, city)} photo={entry.photo} />
  return isExternal(entry.href) ? (
    <a href={entry.href} target="_blank" rel="noopener noreferrer" className={booklets.link} data-slab-group="">
      {booklet}
      <NewTabNote />
    </a>
  ) : (
    <Link href={entry.href} className={booklets.link} data-slab-group="">
      {booklet}
    </Link>
  )
}

const description = "Published write-ups and results from Claude Community Kenya events."

export const metadata: Metadata = {
  title: "Reports",
  description,
  openGraph: {
    title: `Reports | ${SITE_CONFIG.name}`, description, url: "/reports", type: "website",
    images: [COMMUNITY_SHARE_IMAGE],
  },
  alternates: { canonical: `${SITE_CONFIG.url}/reports` },
}

const LOAD_FAILED_MESSAGE = "We could not load the reports just now. Please try again shortly."

interface ReadResult<T> {
  items: T[]
  failed: boolean
}

/**
 * Runs a read that may fail (database down); logs and returns `failed: true`
 * so the page still renders and can say so, instead of passing off an outage
 * as "nothing published yet".
 */
async function readOrFail<T>(label: string, read: () => Promise<T[]>): Promise<ReadResult<T>> {
  try {
    return { items: await read(), failed: false }
  } catch (error) {
    console.error(`[reports] could not load ${label}`, error)
    return { items: [], failed: true }
  }
}

export default async function ReportsIndexPage() {
  const [conversationsRead, recapsRead, photos] = await Promise.all([
    readOrFail("conversations reports", listPublishedConversationsReports),
    readOrFail("impact lab recaps", listPublishedRecapCohorts),
    loadPublicPhotos(),
  ])
  const conversationsReports = conversationsRead.items
  const recapCohorts = recapsRead.items

  const hasKnownPdf = conversationsReports.some((r) => r.reportUrl === KNOWN_PDF_FALLBACK.reportUrl)
  const conversations = hasKnownPdf ? conversationsReports : [...conversationsReports, KNOWN_PDF_FALLBACK]

  const recapEntries: ReportEntry[] = recapCohorts.map((r) => ({
    kind: "recap",
    photo: recapPhoto(r.cohort, photos),
    href: `/impact-lab/${r.cohort}`,
    title: r.eventName,
    date: r.publishedAt,
  }))
  const conversationEntries: ReportEntry[] = conversations.map((r) => ({
    kind: "conversation",
    href: r.reportUrl,
    title: r.eventTitle,
    date: r.eventDate,
  }))
  const latest = newestEntry(recapEntries)
  const earlier = recapEntries.filter((entry) => entry !== latest)

  return (
    <div className={objects.page}>
      <SlabMotion />
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "Reports" }]} />
      <div className={`${WRAP} pb-16 pt-8 sm:pt-12`}>
        <div className="space-y-10 sm:space-y-14">
          <header className="space-y-5">
            <h1 className={objects.title}>What we published</h1>
            <p className={`${LEAD} lg:max-w-[65ch]`}>
              Write-ups and results from Impact Labs and Claude Conversations, published after each event.
            </p>
          </header>

          <section id="impact-labs" aria-labelledby="reports-recaps-heading" className="scroll-mt-24">
            <h2 id="reports-recaps-heading" className={latest ? "sr-only" : `${objects.heading} mb-6`}>
              Impact Lab recaps
            </h2>
            {latest ? (
              <>
                <FeaturedReport entry={latest} />
                {earlier.length > 0 && (
                  <ul className={`${booklets.shelf} mt-14 sm:mt-20`}>
                    {earlier.map((entry) => (
                      <li key={entry.href}>
                        <ShelfReport entry={entry} />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : recapsRead.failed ? (
              <EmptyState title="Recaps are unavailable." body={LOAD_FAILED_MESSAGE} />
            ) : (
              <EmptyState
                title="Nothing published yet."
                body="Recaps appear here once an Impact Lab cohort publishes its results."
              />
            )}
          </section>

          <section id="conversations" aria-labelledby="reports-conversations-heading" className={`${booklets.pair} scroll-mt-24 pt-8`}>
            <div>
            <h2 id="reports-conversations-heading" className={`${objects.heading} mb-4`}>
              Conversations reports
            </h2>
            <p className={`${LEAD} mb-8 max-w-[65ch]`}>{CONVERSATIONS_INTRO}</p>
            {conversationsRead.failed && (
              <p role="status" className="mb-4 font-inter text-body text-error">
                {LOAD_FAILED_MESSAGE}
              </p>
            )}
            </div>
            <ul className={booklets.shelf}>
              {conversationEntries.map((entry) => (
                <li key={entry.href}>
                  <ShelfReport entry={entry} />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
