/**
 * The figures of the Impact Lab band, read apart from everything the tabs use.
 * Read only. `labBand` never rejects for a failed query: each figure fails alone.
 */
import { settle, type Settled } from "@/components/admin/ui/settle"
import type { Can } from "@/components/admin/ui/nav"
import { formatForCohort } from "@/lib/impact-lab/event-format"
import { prisma } from "@/lib/prisma"
import { hourPoints, type HourPoint } from "./band-math"

/** How far back "tonight" reaches for entries by hour. */
const NIGHT = 12 * 3_600_000

export interface LabBandData {
  cohort: string
  solo: boolean
  readAt: string
  people: Settled<{ registered: number; checkedIn: number }>
  entries: Settled<number>
  scored: Settled<number>
  /** Null unless the event is live and something was handed in tonight. */
  hours: Settled<HourPoint[]> | null
}

export async function labBand(cohort: string, can: Can, now: Date): Promise<LabBandData | null> {
  if (!can("impact-lab", "view")) return null
  // The same final run the Submissions and Leaderboard tabs read.
  const run = settle(
    prisma.impactLabMatchRun.findFirst({ where: { cohort, isFinal: true }, orderBy: { createdAt: "desc" }, select: { id: true } }),
  )
  const ofRun = async <T>(read: (runId: string) => Promise<T>, none: T): Promise<T> => {
    const found = await run
    if (!found.ok) throw new Error("final run not read")
    return found.value ? read(found.value.id) : none
  }

  const [people, entries, scored, hours] = await Promise.all([
    settle(
      (async () => {
        const { _count } = await prisma.impactLabParticipant.aggregate({ where: { cohort }, _count: { _all: true, checkedInAt: true } })
        return { registered: _count._all, checkedIn: _count.checkedInAt }
      })(),
    ),
    settle(ofRun((runId) => prisma.impactLabSubmission.count({ where: { runId } }), 0)),
    settle(ofRun(async (runId) => (await prisma.impactLabScore.groupBy({ by: ["teamId"], where: { runId } })).length, 0)),
    settle(
      (async () => {
        const event = await prisma.impactLabEvent.findUnique({ where: { cohort }, select: { status: true } })
        if (event?.status !== "LIVE") return []
        const since = new Date(now.getTime() - NIGHT)
        const rows = await ofRun(
          (runId) =>
            prisma.$queryRaw<{ hour: string; n: number }[]>`SELECT to_char("createdAt" + interval '3 hours', 'YYYY-MM-DD HH24') AS hour, count(*)::int AS n FROM impact_lab_submissions WHERE "runId" = ${runId} AND "createdAt" >= ${since} GROUP BY 1`,
          [],
        )
        return hourPoints(rows, now)
      })(),
    ),
  ])

  return {
    cohort,
    solo: formatForCohort(cohort).shortEntry !== null,
    readAt: now.toISOString(),
    people,
    entries,
    scored,
    hours: hours.ok && !hours.value.length ? null : hours,
  }
}
