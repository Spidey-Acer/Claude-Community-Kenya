// The form keeps time by `now`, so `state` must have been judged at that same moment.

import { NextRequest } from "next/server"
import { afterEach, expect, it, vi } from "vitest"

const NIGHT = "impact-lab-season-finale-2026-12"
const OPEN_AT = new Date("2026-12-31T14:00:00.000Z")

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }))
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: vi.fn() } } }))
// Looking up the account takes a second, over the opening time.
vi.mock("@/lib/auth-helpers", () => ({
  getSessionUserId: vi.fn(async () => {
    vi.setSystemTime(Date.now() + 1000)
    return null
  }),
}))
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn(async () => ({ success: true })) }))
vi.mock("@/lib/impact-lab/event-store", () => ({ getEventByCohort: vi.fn(async () => ({ status: "LIVE" })) }))
vi.mock("@/lib/impact-lab/short-entry", async (original) => ({
  ...(await original<typeof import("@/lib/impact-lab/short-entry")>()),
  loadEntryRun: vi.fn(async () => ({ id: "r1", openAt: OPEN_AT, closeAt: null, teams: [], winner: null, vote: null })),
}))

import { GET } from "../route"

afterEach(() => vi.useRealTimers())

it("answers with the state and the time of one moment", async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(OPEN_AT.getTime() - 500)
  const body = await (await GET(new NextRequest(`http://localhost/api/impact-lab/entry?cohort=${NIGHT}`))).json()
  expect(body.state).toBe("not_open")
  expect(Date.parse(body.now)).toBeLessThan(OPEN_AT.getTime())
})
