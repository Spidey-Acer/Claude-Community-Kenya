/**
 * Home page data. Read the calendar once instead of loading the whole
 * season page (including per-event galleries) before the hero can paint.
 *
 * Every read fails soft. A query that throws is logged and replaced by its
 * empty value, so the page renders the section's empty-state line instead of
 * returning a 500. The pure helpers are split out so they can be tested
 * without a database.
 */

import { currentSeason, inSeason, isSeasonLive, type Season } from "@/data/seasons"
import { getBlogPosts, getEvents, getNextEvent, type BlogSummary } from "@/lib/data"
import { isOnNow } from "@/lib/events/event-list"
import { isEventPast } from "@/lib/event-dates"
import type { SeasonRecap } from "@/lib/seasons/queries"
import { getShowcasePosts, listFeaturedSubmissions, type ShowcasePostView } from "@/lib/showcase/queries"
import { prisma } from "@/lib/prisma"
import { listPublishedConversationsReports } from "@/lib/conversations/queries"
import type { PublishedConversationsReport } from "@/lib/conversations/queries"
import { listPublishedRecapCohorts } from "@/lib/impact-lab/public-recap-store"
import { faqs, type FAQ } from "@/data/faq"
import type { Event } from "@/lib/types"

export const HOME_SEASON_DATES = 3
export const HOME_FEATURED_COUNT = 3
export const HOME_FAQ_COUNT = 3
export const HOME_SEASON_HELD = 3

/** The newest published report, whichever kind it is. */
export interface LatestReport {
  title: string
  href: string
  /** True for a PDF or other off-site link, which needs a plain anchor. */
  external: boolean
  /** ISO date used for ordering and display. */
  date: string
  /** True when `date` is the day the report was published, not the event's. */
  published?: boolean
}

export interface HomeData {
  /** Undefined on read failure, null for a genuinely empty calendar. */
  nextEvent: Event | null | undefined
  season: Season
  /** False once the season has ended; Home then says "Last season". */
  seasonLive: boolean
  seasonDates: Event[]
  /** Up to HOME_SEASON_HELD season events already held, newest first. */
  seasonHeld: Event[]
  /** The newest event that has already happened, or null when none has. */
  lastEvent: Event | null
  featured: ShowcasePostView[]
  posts?: BlogSummary[]
  numbers?: HomeNumber[]
  latestReport: LatestReport | null
  faqItems: FAQ[]
}

type RecapSummary = Pick<SeasonRecap, "cohort" | "eventName" | "publishedAt" | "eventDate">

/** The next `limit` events dated `today` (YYYY-MM-DD) or later, soonest first. */
export function nextSeasonDates(events: Event[], today: string, limit: number): Event[] {
  return events
    .filter((event) => event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit)
}

/**
 * Splits events around `today` (YYYY-MM-DD): `held` is dated before today,
 * newest first; `ahead` is today or later, or still on past midnight, soonest first.
 */
export function seasonProgress(events: Event[], today: string): { held: Event[]; ahead: Event[] } {
  // Today's event stays ahead until the end its time text gives.
  const isAhead = (event: Event) =>
    event.date === today && event.time ? !isEventPast(event.date, event.time) : event.date >= today || isOnNow(event)
  const held = events.filter((event) => !isAhead(event)).sort((a, b) => b.date.localeCompare(a.date))
  const ahead = events.filter(isAhead).sort((a, b) => a.date.localeCompare(b.date))
  return { held, ahead }
}

/** The newest event dated before `today`, or null when there is none. */
export function lastFinishedEvent(events: Event[], today: string): Event | null {
  return seasonProgress(events, today).held[0] ?? null
}

/** The most recent of the published Impact Lab recaps and Conversations reports. */
export function pickLatestReport(
  recaps: RecapSummary[],
  reports: PublishedConversationsReport[],
): LatestReport | null {
  const candidates: LatestReport[] = [
    ...recaps.map((recap) => ({
      title: recap.eventName,
      href: `/impact-lab/${recap.cohort}`,
      external: false,
      date: recap.eventDate ?? recap.publishedAt,
      published: !recap.eventDate,
    })),
    ...reports.map((report) => ({
      title: report.eventTitle,
      href: report.reportUrl,
      external: true,
      date: report.eventDate,
    })),
  ].filter((candidate) => !Number.isNaN(Date.parse(candidate.date)))
  if (candidates.length === 0) return null
  return candidates.reduce((newest, candidate) =>
    Date.parse(candidate.date) > Date.parse(newest.date) ? candidate : newest,
  )
}

/** Today in Nairobi as YYYY-MM-DD, the same shape `Event.date` uses. */
export function todayInNairobi(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" })
}

/** Runs one read; on failure logs and returns the empty fallback. */
async function softRead<T>(label: string, read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read()
  } catch (error) {
    console.error(`[home] ${label} failed`, error)
    return fallback
  }
}

export type HomeNumber = { label: string; value: number }

// Only confirmed completions. Membership of different channels overlaps,
// so give the channel its own label and never sum Discord and WhatsApp.
export function homeNumbers(events: Event[], whatsapp: number | undefined, today: string): HomeNumber[] {
  const held = events.filter(event => event.status === "completed" && event.date < today)
  const cities = new Set(held.map(event => event.city.trim().toLowerCase()).filter(Boolean))
  return [
    { label: "WhatsApp members", value: whatsapp ?? 0 },
    { label: "Events held", value: held.length },
    { label: "Host cities", value: cities.size },
  ].filter(stat => stat.value > 0)
}

async function memberWork() {
  const featured = await listFeaturedSubmissions(HOME_FEATURED_COUNT)
  if (featured.length) return featured
  return (await getShowcasePosts({ sort: "recent", limit: HOME_FEATURED_COUNT })).items
}

/** Everything the Home page renders. Never throws. */
export async function loadHomeData(): Promise<HomeData> {
  const season = currentSeason()
  const [nextEvent, events, featured, recaps, reports, posts, settings] = await Promise.all([
    softRead<Event | null | undefined>("next event", getNextEvent, undefined),
    softRead("calendar", getEvents, [] as Event[]),
    softRead("featured", memberWork, [] as ShowcasePostView[]),
    softRead("recaps", listPublishedRecapCohorts, [] as RecapSummary[]),
    softRead("reports", listPublishedConversationsReports, [] as PublishedConversationsReport[]),
    softRead("blog", () => getBlogPosts({ limit: 3 }), [] as BlogSummary[]),
    softRead("membership", () => prisma.siteSettings.findUnique({
      where: { id: "default" }, select: { whatsappMembers: true },
    }), null),
  ])

  const today = todayInNairobi()
  const seasonEvents = events.filter(event => inSeason(season, new Date(event.date), event.slug))
  const { held, ahead } = seasonProgress(seasonEvents, today)
  const seasonLive = isSeasonLive(season)
  const lastEvent = lastFinishedEvent(events, today)

  return {
    nextEvent,
    season,
    seasonLive,
    seasonDates: ahead.filter((event) => event.slug !== nextEvent?.slug).slice(0, HOME_SEASON_DATES),
    seasonHeld: held.slice(0, HOME_SEASON_HELD),
    lastEvent,
    featured,
    posts,
    numbers: homeNumbers(events, settings?.whatsappMembers, today),
    latestReport: pickLatestReport(recaps, reports),
    faqItems: faqs.slice(0, HOME_FAQ_COUNT),
  }
}
