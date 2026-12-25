// Results are only ever scored against a rubric that was actually read. It is
// read on the transaction's own connection (no second one while the run lock is
// held), and a failed read refuses instead of using the built-in rubric.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const db = vi.hoisted(() => {
  const run = { id: "run-1", result: { teams: [] }, resultsSnapshot: {}, resultsPublishedAt: null as Date | null }
  const tx = {
    $queryRaw: vi.fn(async () => undefined),
    impactLabMatchRun: { findUnique: vi.fn(async () => run), update: vi.fn() },
    impactLabResultsEmail: { createMany: vi.fn() },
    impactLabRubric: { findUnique: vi.fn() },
  }
  const prisma = {
    impactLabMatchRun: { findFirst: vi.fn(async () => run) },
    impactLabRubric: { findUnique: vi.fn() },
    $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  }
  return { run, tx, prisma }
})
vi.mock("@/lib/prisma", () => ({ prisma: db.prisma }))
vi.mock("@/lib/impact-lab/event-store", () => ({
  resolveAdminCohort: vi.fn(async () => "impact-lab-2026-09"),
  getEventByCohort: vi.fn(async () => null),
}))
vi.mock("@/lib/impact-lab/cohort-guard", () => ({ guardClosedCohort: vi.fn(async () => null) }))
vi.mock("@/lib/impact-lab/results", async (original) => ({
  ...(await original<typeof import("@/lib/impact-lab/results")>()),
  isResultsSnapshot: () => true,
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  RateLimits: { ADMIN: {} },
  rateLimit: vi.fn(async () => ({ success: true, headers: {} })),
}))
vi.mock("@/lib/rbac", () => ({
  checkApiPermission: vi.fn(async () => ({ authorized: true, user: { id: "u", name: "A", email: "a@b.co", role: "ADMIN" } })),
}))
vi.mock("@/lib/email", () => ({ sendEmailBatchTracked: vi.fn() }))

import { sendEmailBatchTracked } from "@/lib/email"
import { GET as preview, POST as correct } from "../route"
import { POST as publish } from "../../publish/route"
import { POST as notify } from "../../notify/route"

const body = {
  cohort: "impact-lab-2026-09",
  announcedTeamIds: ["t1"], announcedTrackWinnerIds: [], announcementMode: "podium", confirmPodium: true,
  allowUnscored: false, confirmNoWinners: false, acknowledgeUnderJudged: false, acknowledgeTies: false,
}
const post = (name: string, extra: object) =>
  new NextRequest(`http://localhost/api/admin/impact-lab/results/${name}`, {
    method: "POST", body: JSON.stringify({ ...body, ...extra }),
  })

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => undefined)
  db.run.resultsPublishedAt = null
  db.tx.impactLabRubric.findUnique.mockRejectedValue(new Error("canceling statement due to timeout"))
  db.prisma.impactLabRubric.findUnique.mockRejectedValue(new Error("canceling statement due to timeout"))
})

describe.each([
  ["publish", publish, { confirm: "PUBLISH" }, null],
  ["publish dry run", publish, { dryRun: true }, null],
  ["correct", correct, { confirm: "CORRECT" }, new Date()],
] as const)("%s", (name, POST, extra, publishedAt) => {
  it("reads the rubric through the transaction and refuses when the read fails", async () => {
    db.run.resultsPublishedAt = publishedAt
    const response = await POST(post(name.split(" ")[0], extra))
    expect(response.status).toBe(503)
    expect((await response.json()).code).toBe("RUBRIC_UNREADABLE")
    expect(db.tx.impactLabRubric.findUnique).toHaveBeenCalledTimes(1)
    expect(db.prisma.impactLabRubric.findUnique).not.toHaveBeenCalled()
    expect(db.tx.impactLabMatchRun.update).not.toHaveBeenCalled()
    expect(db.tx.impactLabResultsEmail.createMany).not.toHaveBeenCalled()
  })
})

describe("reads outside a transaction", () => {
  it.each([
    ["a test send", { testEmail: "a@b.co" }],
    ["a batch", {}],
  ])("notify refuses %s and sends nothing", async (_name, extra) => {
    db.run.resultsPublishedAt = new Date()
    const response = await notify(post("notify", extra))
    expect(response.status).toBe(503)
    expect(sendEmailBatchTracked).not.toHaveBeenCalled()
  })

  it("the correction preview refuses too", async () => {
    db.run.resultsPublishedAt = new Date()
    const response = await preview(
      new NextRequest("http://localhost/api/admin/impact-lab/results/correct?cohort=impact-lab-2026-09&announcedTeamIds=t1"),
    )
    expect(response.status).toBe(503)
  })
})
