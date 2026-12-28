// Accounts marked verified while no mail was sent have proven nothing. At a
// solo event they see no record of the address's owner until they confirm.

import { beforeEach, describe, expect, it, vi } from "vitest"

const SOLO = "impact-lab-season-finale-2026-12"
const TEAM = "impact-lab-2026-07"

const state = vi.hoisted(() => ({ proven: false }))
const db = vi.hoisted(() => ({
  user: {
    findFirst: vi.fn(async () => (state.proven ? { email: "Amina@example.test" } : null)),
    findUnique: vi.fn(async () => ({ emailVerified: true })),
  },
  impactLabParticipant: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
  impactLabEvent: { findMany: vi.fn() },
}))
vi.mock("@/lib/prisma", () => ({ prisma: db }))

import { resolveMemberEvents } from "@/lib/impact-lab/event-store"

beforeEach(() => {
  vi.clearAllMocks()
  state.proven = false
  db.impactLabParticipant.findMany.mockResolvedValue([
    { id: "p-solo", cohort: SOLO },
    { id: "p-team", cohort: TEAM },
  ])
  db.impactLabEvent.findMany.mockResolvedValue(
    [SOLO, TEAM].map((cohort) => ({ cohort, status: "LIVE", createdAt: new Date(), tracks: [], organisation: { name: "CCK" } })),
  )
})

const cohorts = async () => (await resolveMemberEvents("amina@example.test")).map((e) => e.cohort).sort()

describe("an address never proven", () => {
  it("has no solo event, and keeps its team events", async () => {
    expect(await cohorts()).toEqual([TEAM])
  })

  it("has both once confirmed", async () => {
    state.proven = true
    expect(await cohorts()).toEqual([TEAM, SOLO].sort())
  })
})
