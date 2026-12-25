/** The list readers behind the tools, each read at most once a minute. */
import { getBlogPosts, getEvents, getPublishedGuides } from "@/lib/data"
import { formatForCohort } from "@/lib/impact-lab/event-format"
import { linkedCohortForPublicEvent } from "@/lib/impact-lab/event-store"
import { findPublicEventResults, findPublicRecap, listPublishedRecapCohorts } from "@/lib/impact-lab/public-recap-store"
import { prisma } from "@/lib/prisma"
import { getShowcasePosts } from "@/lib/showcase/queries"
import { cached } from "./cache"

export const MAX_PROJECTS = 200

export const readEvents = cached(() => getEvents())
export const readArticles = cached(() => getBlogPosts())
export const readGuides = cached(() => getPublishedGuides())
export const readShowcase = cached(async () => (await getShowcasePosts({ sort: "recent", limit: MAX_PROJECTS })).items)

/** The event reader folds "cancelled" into "ended", so ask which ones were called off. */
export const readCancelledSlugs = cached(async () => {
  const rows = await prisma.event.findMany({ where: { status: "CANCELLED" }, select: { slug: true } })
  return new Set(rows.map((row) => row.slug))
})

/** Every cohort with published results, newest first. */
export const readPublished = cached(() => listPublishedRecapCohorts())

/** Exactly what each public recap page prints, newest first. Private nights are not offered. */
export const readRecaps = cached(async () => {
  const published = await readPublished()
  const cohorts = [...new Set(published.map((c) => c.cohort))].filter((c) => !formatForCohort(c).privateEntries)
  const recaps = await Promise.all(cohorts.map(async (cohort) => ({ cohort, recap: await findPublicRecap(cohort) })))
  return recaps.flatMap(({ cohort, recap }) => (recap ? [{ cohort, recap }] : []))
})

/** Event slug to Impact Lab cohort, by the same resolver and the same hackathon-only rule as the event page. */
export const readEventCohorts = cached(async () => {
  const hackathons = (await readEvents()).filter((e) => e.type === "hackathon")
  const links = await Promise.all(
    hackathons.map(async (e) => [e.slug, e.id ? await linkedCohortForPublicEvent(e.id, e.slug, e.title) : null] as const),
  )
  return new Map(links)
})

/**
 * Private nights whose public event page shows winners, newest first. Only
 * where that page is: no project, track or cohort leaves this reader's users.
 */
export const readPrivateWinnerPages = cached(async () => {
  const published = await readPublished()
  const cohorts = [...new Set(published.map((c) => c.cohort))].filter((c) => formatForCohort(c).privateEntries)
  if (cohorts.length === 0) return []
  const links = [...(await readEventCohorts())]
  const events = await readEvents()
  const pages = await Promise.all(
    cohorts.map(async (cohort) => {
      const slug = links.find(([, linked]) => linked === cohort)?.[0]
      const title = events.find((e) => e.slug === slug)?.title
      if (!slug || title === undefined) return null
      const results = await findPublicEventResults(cohort).catch(() => null)
      return results && results.podium.length + results.tracks.length > 0 ? { cohort, slug, title } : null
    }),
  )
  return pages.filter((p) => p !== null)
})
