import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { checkApiPermission } from "@/lib/rbac"
import { rateLimit, RateLimits } from "@/lib/rate-limit"
import { validCohort } from "@/lib/impact-lab/event-lifecycle"
import { extractFinals, nextFinalist } from "@/lib/impact-lab/finals"
import { readJudgeSession } from "@/lib/impact-lab/judge-access"
import { extractFrozenTeams } from "@/lib/impact-lab/member"
import { loadPitchTimer } from "@/lib/impact-lab/pitch-timer-store"
import { extractOnStage } from "@/lib/impact-lab/roster"

/** One finalist as the room sees them. Name and project only, by design. */
export interface StagePerson {
  name: string
  projectName: string | null
}

/**
 * What the projector shows: who is up, who is next, and the shared clock.
 *
 * Polled by one laptop. It selects the project name and nothing else a
 * builder typed, so the stage screen has no way to show a private answer.
 * Same two doors as the rest of judging.
 */
export async function GET(request: NextRequest) {
  if (!(await readJudgeSession())) {
    const check = await checkApiPermission("impact-lab", "view")
    if (!check.authorized) return check.response
  }
  const rl = await rateLimit(request, RateLimits.MEMBER_ACTION)
  if (!rl.success) {
    return NextResponse.json({ success: false, error: "Too many requests." }, { status: 429, headers: rl.headers })
  }
  const cohort = validCohort(request.nextUrl.searchParams.get("cohort"))
  if (!cohort) return NextResponse.json({ success: false, error: "Name an event." }, { status: 400 })

  const [run, timer] = await Promise.all([
    prisma.impactLabMatchRun.findFirst({
      where: { cohort, isFinal: true },
      orderBy: { createdAt: "desc" },
      select: { id: true, result: true },
    }),
    loadPitchTimer(cohort),
  ])
  const order = extractFinals(run?.result)?.order ?? []
  const currentId = extractOnStage(run?.result)?.teamId ?? null
  const nextId = nextFinalist(order, currentId)
  const shown = [currentId, nextId].filter((id): id is string => id !== null)
  const projects = run
    ? await prisma.impactLabSubmission.findMany({
        where: { runId: run.id, teamId: { in: shown } },
        select: { teamId: true, projectName: true },
      })
    : []

  const teams = extractFrozenTeams(run?.result) ?? []
  const person = (id: string | null): StagePerson | null => {
    const team = id ? teams.find((t) => t.id === id) : undefined
    if (!team) return null
    return { name: team.name, projectName: projects.find((p) => p.teamId === id)?.projectName ?? null }
  }
  const at = currentId ? order.indexOf(currentId) : -1

  return NextResponse.json({
    success: true,
    timer,
    current: person(currentId),
    next: person(nextId),
    /** 1-based place in the pitch order, or null when nobody on the list is up. */
    position: at === -1 ? null : at + 1,
    total: order.length,
  })
}
