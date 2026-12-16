import type { Metadata } from "next"
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema"
import { ReportCover } from "@/components/karibu/ReportCover"
import type { StaticPhoto } from "@/components/karibu/photos"
import { loadPublicPhotos } from "@/lib/hidden-photos"
import { COMMUNITY_SHARE_IMAGE, SITE_CONFIG } from "@/lib/constants"
import { listPublishedConversationsReports } from "@/lib/conversations/queries"
import { listPublishedRecapCohorts } from "@/lib/impact-lab/public-recap-store"
import Link from "next/link"
import {
  Button,
  EmptyState,
  H1,
  H2_ON_DARK,
  LEAD,
  NewTabNote,
  PANEL_DARK,
  SectionHeading,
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

const LIST = "divide-y divide-sand border-y border-sand"

type ReportKind = "recap" | "conversation"

const KIND_LABEL: Record<ReportKind, string> = {
  recap: "Impact Lab recap",
  conversation: "Conversations report",
}

interface ReportEntry {
  kind: ReportKind
  healthLabCover?: StaticPhoto
  href: string
  title: string
  /** ISO date string. */
  date: string
}

/** A PDF is a file, not a page: it opens in a new tab through a plain anchor. */
function isExternal(href: string): boolean {
  return /^https?:\/\//.test(href) || /\.pdf(\?|#|$)/i.test(href)
}

/** True when the link is a PDF file, which the row marks so people know what they are opening. */
function isPdf(href: string): boolean {
  return /\.pdf(\?|#|$)/i.test(href)
}

/** "12 November 2026" for a report's ISO timestamp; the raw string when it is not a date. */
function reportDate(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  })
}

/** "Impact Lab recap, Nairobi, 12 November 2026": the kind, the place when the title carries one, the date. */
function reportMeta(entry: ReportEntry, city: string | null): string {
  return [KIND_LABEL[entry.kind], city, reportDate(entry.date)].filter(Boolean).join(", ")
}

/** The newest entry by date; entries with an unreadable date never win. */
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

/** The newest report as a dark panel, the same shape as Home's latest-report panel. */
function LatestPanel({ entry }: { entry: ReportEntry }) {
  const { title, city } = splitTitleCity(entry.title)
  return (
    <section aria-labelledby="reports-latest-heading" className={`${PANEL_DARK} grid items-center gap-5 p-5 lg:grid-cols-[1fr_360px]`}>
      <ReportCover href={entry.href} healthLabCover={entry.healthLabCover} />
      <div className="space-y-4 lg:order-first">
        <div className="space-y-1">
          <h2
            id="reports-latest-heading"
            className={`${H2_ON_DARK} break-words`}
          >
            {title}
          </h2>
          <p className="text-small text-on-panel-dark-muted">{reportMeta(entry, city)}</p>
        </div>
        <Button href={entry.href} external={isExternal(entry.href)} className="w-full sm:w-auto">
          Read the report
        </Button>
      </div>
    </section>
  )
}

/** One report as a quiet row: title, then the kind, place and date. The whole row is the link. */
function ReportRow({ entry }: { entry: ReportEntry }) {
  const { title, city } = splitTitleCity(entry.title)
  const body = (
    <>
      <ReportCover href={entry.href} healthLabCover={entry.healthLabCover} thumbnail />
      <div className="min-w-0">
        <p className="break-words font-inter text-subtitle font-semibold text-ink">{title}</p>
        <p className="font-inter text-small text-ink-soft">
          {reportMeta(entry, city)}
          {isPdf(entry.href) && <span className="ml-2 font-inter text-caption text-ink-muted">PDF</span>}
        </p>
      </div>
    </>
  )
  const rowClass =
    "flex items-center gap-4 min-h-16 py-3.5 transition-colors active:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
  return isExternal(entry.href) ? (
    <a href={entry.href} target="_blank" rel="noopener noreferrer" className={rowClass}>
      {body}
      <NewTabNote />
    </a>
  ) : (
    <Link href={entry.href} className={rowClass}>
      {body}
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
    healthLabCover: photos.healthLab[0],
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
  const latest = newestEntry([...recapEntries, ...conversationEntries])

  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "Reports" }]} />
      <div className={`${WRAP} pb-12 pt-6 lg:pt-12`}>
        <div className="space-y-12">
          <header className="space-y-4">
            <h1 className={H1}>What we published</h1>
            <p className={`${LEAD} lg:max-w-[65ch]`}>
              Write-ups and results from Impact Labs and Claude Conversations, published after each event.
            </p>
          </header>

          {latest ? <LatestPanel entry={latest} /> : null}

          <section id="impact-labs" aria-labelledby="reports-recaps-heading" className="scroll-mt-24">
            <SectionHeading id="reports-recaps-heading" title="Impact Lab recaps" />
            {recapEntries.length > 0 ? (
              <ul className={LIST}>
                {recapEntries.map((entry) => (
                  <li key={entry.href}>
                    <ReportRow entry={entry} />
                  </li>
                ))}
              </ul>
            ) : recapsRead.failed ? (
              <EmptyState title="Recaps are unavailable." body={LOAD_FAILED_MESSAGE} />
            ) : (
              <EmptyState
                title="Nothing published yet."
                body="Recaps appear here once an Impact Lab cohort publishes its results."
              />
            )}
          </section>

          <section id="conversations" aria-labelledby="reports-conversations-heading" className="scroll-mt-24">
            <SectionHeading id="reports-conversations-heading" title="Conversations reports" />
            <p className={`${LEAD} mb-4`}>{CONVERSATIONS_INTRO}</p>
            {conversationsRead.failed && (
              <p role="status" className="mb-4 font-inter text-body text-error">
                {LOAD_FAILED_MESSAGE}
              </p>
            )}
            <ul className={LIST}>
              {conversationEntries.map((entry) => (
                <li key={entry.href}>
                  <ReportRow entry={entry} />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  )
}
