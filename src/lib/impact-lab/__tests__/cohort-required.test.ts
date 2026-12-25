// A write that can harm the wrong event must be told which event it is for.
// Without a cohort these routes used to fall back to the default event.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { POST as notify } from "@/app/api/admin/impact-lab/notify/route"
import { POST as importParticipants } from "@/app/api/admin/impact-lab/participants/import/route"
import { POST as resultsNotify } from "@/app/api/admin/impact-lab/results/notify/route"
import { POST as publish } from "@/app/api/admin/impact-lab/results/publish/route"
import { DELETE as deleteRubric, PUT as putRubric } from "@/app/api/admin/impact-lab/rubric/route"
import { NO_COHORT } from "@/lib/impact-lab/require-cohort"

const spy = vi.hoisted(() => ({ db: vi.fn(), mail: vi.fn(), fallback: vi.fn(async () => "default-event") }))
vi.mock("@/lib/prisma", () => ({
  prisma: new Proxy({}, { get: () => new Proxy({}, { get: () => async () => (spy.db(), []) }) }),
}))
vi.mock("@/lib/rbac", () => ({
  checkApiPermission: async () => ({ authorized: true, user: { id: "u", name: "n", email: "e@example.test" } }),
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }))
vi.mock("@/lib/impact-lab/event-store", () => ({ resolveAdminCohort: spy.fallback, getEventByCohort: async () => null }))
vi.mock("@/lib/email", async (original) => ({ ...(await original<object>()), sendEmailBatch: spy.mail }))
vi.mock("@/lib/impact-lab/rubric-store", async (original) => ({
  ...(await original<object>()),
  rubricInputSchema: { safeParse: () => ({ success: true, data: {} }) },
}))

const request = (body: unknown, method = "POST") =>
  new NextRequest("http://localhost/api/admin/impact-lab", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })

beforeEach(() => vi.clearAllMocks())

describe.each([
  ["signup instructions", () => notify(request({ type: "onboarding", group: "all" }))],
  ["participant import", () => importParticipants(request({ participants: [{}], dropMissing: false }))],
  ["results mail", () => resultsNotify(request({}))],
  ["publishing results", () => publish(request({ announcedTeamIds: ["t"], announcedTrackWinnerIds: [], confirm: "PUBLISH", dryRun: false }))],
  ["saving a rubric", () => putRubric(request({ rubric: {} }, "PUT"))],
  ["removing a rubric", () => deleteRubric(request({}, "DELETE"))],
])("%s without a cohort", (_name, call) => {
  it("is refused with a plain sentence and touches nothing", async () => {
    const response = await call()
    expect(response.status).toBe(400)
    expect((await response.json()).error).toBe(NO_COHORT)
    expect(spy.fallback).not.toHaveBeenCalled()
    expect(spy.db).not.toHaveBeenCalled()
    expect(spy.mail).not.toHaveBeenCalled()
  })
})
