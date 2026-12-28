/**
 * Impact Lab public recap — the database-backed lookup.
 *
 * One function, shared by the public page and its OG image, so the two can
 * never disagree about which run a cohort names or whether it is public yet.
 * The privacy rules (what a `PublicRecap` may hold) live in `public-recap.ts`;
 * this file only reads and counts.
 */

import { prisma } from "@/lib/prisma"
import { eventDayEAT } from "@/lib/event-dates"
import { formatForCohort } from "./event-format"
import { validCohort } from "./event-lifecycle"
import { getEventByCohort, linkedCohortForPublicEvent } from "./event-store"
import { extractFrozenTeams } from "./member"
import {
  championFromSnapshot,
  publicCheckedIn,
  publicRecapTracks,
  trackWinnersFromSnapshot,
  type PublicRecap,
} from "./public-recap"
import { isResultsSnapshot } from "./results"
import { buildEventResults, type EventResults } from "./event-results"
import { resultCardPath, resultCardSecret, resultCardSlug } from "./result-card"

/** The public `Event` fields this page may read — never the full row. */
interface LinkedPublicEvent {
  slug: string
  venue: string
  city: string
}

/**
 * The public `Event` behind a cohort, or null when none resolves.
 *
 * There is no FK from `ImpactLabEvent` to the public `Event` table in the
 * direction this page needs; the resolver only goes the other way (public
 * event → cohort). A hackathon's event list is small, so this asks it once
 * per public HACKATHON event and keeps the one that answers with this
 * cohort, rather than adding a second link column.
 *
 * Strict on purpose: with the LIVE fallback, every unlinked hackathon
 * "resolves" to whichever cohort is running, so the first row the query
 * returned would be adopted as this cohort's venue, city and event link.
 */
async function findLinkedPublicEvent(cohort: string): Promise<LinkedPublicEvent | null> {
  const candidates = await prisma.event.findMany({
    where: { type: "HACKATHON" },
    select: { id: true, slug: true, title: true, venue: true, city: true },
  })
  for (const candidate of candidates) {
    const matched = await linkedCohortForPublicEvent(candidate.id, candidate.slug, candidate.title)
    if (matched === cohort) return candidate
  }
  return null
}

/**
 * The public recap for `cohort`, or null for anything that must 404: a
 * malformed cohort slug, no final run, a run whose results are not
 * published, or a stored snapshot that fails its shape check.
 */
export async function findPublicRecap(cohortInput: string): Promise<PublicRecap | null> {
  const cohort = validCohort(cohortInput)
  if (!cohort) return null

  const [run, impactLabEvent] = await Promise.all([
    prisma.impactLabMatchRun.findFirst({
      where: { cohort, isFinal: true, resultsPublishedAt: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { id: true, result: true, resultsSnapshot: true, checkedInRecorded: true },
    }),
    getEventByCohort(cohort),
  ])
  if (!run || !impactLabEvent) return null
  if (!isResultsSnapshot(run.resultsSnapshot)) return null
  const snapshot = run.resultsSnapshot

  const teams = extractFrozenTeams(run.result) ?? []

  const [checkedInSite, projectsSubmitted, judgeRows, publicEvent] = await Promise.all([
    prisma.impactLabParticipant.count({ where: { cohort, checkedInAt: { not: null } } }),
    prisma.impactLabSubmission.count({ where: { runId: run.id } }),
    // Distinct judge emails, live sheets only — mirrors export-data.ts's
    // `summary.judges`. Score values themselves never leave this query.
    prisma.impactLabScore.findMany({
      where: { runId: run.id, writeupOnly: false },
      select: { judgeEmail: true },
      distinct: ["judgeEmail"],
    }),
    findLinkedPublicEvent(cohort),
  ])

  // `run.checkedInRecorded` is the organiser's own door count (e.g. read off
  // Luma) — set today via `PATCH /api/admin/impact-lab/runs/[id]` with
  // `{ checkedInRecorded }` (see that route's `handleSetCheckedIn`), the same
  // stored value every export falls back to. Null means no door count was
  // ever recorded; the site's own self-service count is used instead,
  // honestly labelled — see `publicCheckedIn`.
  const { checkedIn, checkedInIsRecorded } = publicCheckedIn(checkedInSite, run.checkedInRecorded)

  return {
    cohort,
    publishedAt: snapshot.publishedAt,
    event: {
      name: impactLabEvent.name,
      dates: impactLabEvent.dates,
      venue: publicEvent?.venue ?? null,
      city: publicEvent?.city ?? null,
      eventHref: publicEvent ? `/events/${publicEvent.slug}` : null,
    },
    numbers: {
      checkedIn,
      checkedInIsRecorded,
      teamsFormed: teams.length,
      projectsSubmitted,
      judges: judgeRows.length,
      tracksCount: impactLabEvent.tracks.length,
    },
    tracks: publicRecapTracks(impactLabEvent.tracks),
    champion: championFromSnapshot(snapshot),
    trackWinners: trackWinnersFromSnapshot(snapshot, Boolean(formatForCohort(cohort).shortEntry)),
  }
}

/**
 * Whether a cohort has a published recap worth linking to. Cheaper than
 * `findPublicRecap` for a caller (the event page) that only needs a boolean
 * to decide whether to render a link, not the recap itself.
 */
export async function hasPublishedRecap(cohortInput: string): Promise<boolean> {
  const cohort = validCohort(cohortInput)
  if (!cohort) return false
  const count = await prisma.impactLabMatchRun.count({
    where: { cohort, isFinal: true, resultsPublishedAt: { not: null } },
  })
  return count > 0
}

/**
 * The winners section for a public event page, or null when the cohort has
 * no final run with published results (or the stored snapshot fails its
 * shape check). Card links are relative paths signed with the site secret;
 * without one, `buildEventResults` renders captions only.
 */
export async function findPublicEventResults(cohortInput: string): Promise<EventResults | null> {
  const cohort = validCohort(cohortInput)
  if (!cohort) return null

  const [run, impactLabEvent] = await Promise.all([
    prisma.impactLabMatchRun.findFirst({
      where: { cohort, isFinal: true, resultsPublishedAt: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { id: true, resultsSnapshot: true },
    }),
    getEventByCohort(cohort),
  ])
  if (!run || !isResultsSnapshot(run.resultsSnapshot)) return null

  const secret = resultCardSecret()
  const cardPathFor = (teamId: string) =>
    secret ? resultCardPath(resultCardSlug(run.id, teamId, secret)) : null
  const solo = Boolean(formatForCohort(cohort).shortEntry)
  return buildEventResults(run.resultsSnapshot, impactLabEvent?.name ?? cohort, cardPathFor, solo)
}

/** The public event a cohort ran at, by the links `linkedCohortForPublicEvent` reads. */
async function eventDayFor(cohort: string, lab: Awaited<ReturnType<typeof getEventByCohort>>): Promise<string | undefined> {
  const links = [
    lab?.publicEventId && { id: lab.publicEventId },
    lab?.conversationsEventId && { id: lab.conversationsEventId },
    { slug: cohort },
    lab?.name && { title: { equals: lab.name.trim(), mode: "insensitive" as const } },
  ]
  for (const where of links) {
    if (!where) continue
    const event = await prisma.event.findFirst({ where, select: { date: true } })
    if (event) return eventDayEAT(event.date)
  }
  return undefined
}

/** Every cohort with a published recap, for the `/reports` index — newest first. */
export async function listPublishedRecapCohorts(): Promise<
  { cohort: string; eventName: string; publishedAt: string; eventDate?: string }[]
> {
  const runs = await prisma.impactLabMatchRun.findMany({
    where: { isFinal: true, resultsPublishedAt: { not: null } },
    orderBy: { resultsPublishedAt: "desc" },
    select: { cohort: true, resultsPublishedAt: true },
  })
  const results: { cohort: string; eventName: string; publishedAt: string; eventDate?: string }[] = []
  for (const run of runs) {
    const event = await getEventByCohort(run.cohort)
    results.push({
      cohort: run.cohort,
      eventName: event?.name ?? run.cohort,
      publishedAt: (run.resultsPublishedAt as Date).toISOString(),
      eventDate: await eventDayFor(run.cohort, event),
    })
  }
  return results
}
