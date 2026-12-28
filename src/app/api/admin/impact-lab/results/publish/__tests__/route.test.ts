// The dry run of publish, for two builds with one name: a solo event goes
// ahead, a team event is still refused.

import { NextRequest } from "next/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => {
  const tx = {
    $queryRaw: vi.fn(),
    impactLabMatchRun: { findUnique: vi.fn(async () => ({ id: "r1", result: {}, resultsPublishedAt: null })) },
    impactLabParticipant: { findMany: vi.fn(async () => []) },
  }
  return {
    prisma: {
      impactLabMatchRun: { findFirst: vi.fn(async () => ({ id: "r1" })) },
      $transaction: (work: (db: typeof tx) => unknown) => work(tx),
    },
  }
})
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rbac", () => ({ checkApiPermission: vi.fn(async () => ({ authorized: true, user: { id: "u1" } })) }))
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn(async () => ({ success: true })) }))
vi.mock("@/lib/audit-log", () => ({ logAudit: vi.fn(), getRequestMetadata: vi.fn() }))
vi.mock("@/lib/impact-lab/event-store", () => ({
  getEventByCohort: vi.fn(async () => ({ name: "Night", tracks: [] })),
  resolveAdminCohort: vi.fn(),
}))
vi.mock("@/lib/impact-lab/rubric-store", () => ({
  resolveRubric: vi.fn(async () => ({})),
  RubricReadError: class extends Error {},
  RUBRIC_UNREADABLE: {},
}))
vi.mock("@/lib/impact-lab/results-input", () => ({
  looksLikePerTrackWinners: () => false,
  buildResultsInputFromRun: vi.fn(async () => ({
    input: {
      standings: ["t1", "t2"].map((teamId, i) => ({
        teamId, average: 80 - i, judgeCount: 3, criterionAverages: {}, criterionJudgeCounts: {},
      })),
      teams: new Map(["t1", "t2"].map((id) => [id, { projectName: "Chama Tracker", track: "Solo builds" }])),
      writeupOnly: new Set(),
      range: new Map(),
    },
    teams: [
      { id: "t1", name: "Amani Test", memberIds: ["p1"] },
      { id: "t2", name: "Baraka Test", memberIds: ["p2"] },
    ],
    teamIds: new Set(["t1", "t2"]),
    submittedTeamIds: new Set(["t1", "t2"]),
    scoredTeamIds: new Set(["t1", "t2"]),
    displayName: (id: string) => id,
  })),
}))

import { POST } from "../route"

const check = async (cohort: string) => {
  const body = { cohort, announcedTeamIds: ["t1"], dryRun: true }
  const response = await POST(
    new NextRequest("http://localhost/api/admin/impact-lab/results/publish", { method: "POST", body: JSON.stringify(body) })
  )
  return (await response.json()).data.readiness
}

describe("publish check with two builds of one name", () => {
  it("goes ahead at a solo event, telling them apart", async () => {
    const readiness = await check("impact-lab-season-finale-2026-12")
    expect(readiness.issues).toEqual([])
    expect(readiness.cards.map((c: { projectName: string }) => c.projectName)).toEqual([
      "Chama Tracker \u00b7 Amani T.",
      "Chama Tracker \u00b7 Baraka T.",
    ])
  })

  it("is still refused at a team event", async () => {
    const readiness = await check("impact-lab-nairobi-2026-07")
    expect(readiness.ready).toBe(false)
    expect(readiness.issues.map((i: { code: string }) => i.code)).toContain("DUPLICATE_PROJECT_NAMES")
  })
})
