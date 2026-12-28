// Accounts marked verified while no mail was sent have proven nothing. At a
// solo event they see no record of the address's owner until they confirm.

import { beforeEach, describe, expect, it, vi } from "vitest"

const SOLO = "impact-lab-season-finale-2026-12"
const TEAM = "impact-lab-2026-07"

/** Accounts by id. u2 is a proven twin of u1's address in another case. */
const accounts = vi.hoisted(() => ({} as Record<string, { email: string; emailConfirmedAt: Date | null }>))
const db = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(async ({ where }: { where: { id: string } }) => accounts[where.id] ?? null),
    findFirst: vi.fn(async () => Object.values(accounts).find((a) => a.emailConfirmedAt) ?? null),
  },
  impactLabParticipant: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
  impactLabEvent: { findMany: vi.fn() },
}))
vi.mock("@/lib/prisma", () => ({ prisma: db }))

import { resolveMemberEvents } from "@/lib/impact-lab/event-store"

beforeEach(() => {
  vi.clearAllMocks()
  accounts.u1 = { email: "amina@example.test", emailConfirmedAt: null }
  accounts.u2 = { email: "Amina@example.test", emailConfirmedAt: new Date() }
  db.impactLabParticipant.findMany.mockResolvedValue([
    { id: "p-solo", cohort: SOLO },
    { id: "p-team", cohort: TEAM },
  ])
  db.impactLabEvent.findMany.mockResolvedValue(
    [SOLO, TEAM].map((cohort) => ({ cohort, status: "LIVE", createdAt: new Date(), tracks: [], organisation: { name: "CCK" } })),
  )
})

const cohorts = async (id = "u1") => (await resolveMemberEvents("amina@example.test", id)).map((e) => e.cohort).sort()

describe("an address never proven", () => {
  it("has no solo event, and keeps its team events, whatever another account on it has proven", async () => {
    expect(await cohorts()).toEqual([TEAM])
  })

  it("has both once this account is confirmed", async () => {
    accounts.u1.emailConfirmedAt = new Date()
    expect(await cohorts()).toEqual([TEAM, SOLO].sort())
  })

  it("does not take another address's proof", async () => {
    accounts.u3 = { email: "amina-x@example.test", emailConfirmedAt: new Date() }
    expect(await cohorts("u3")).toEqual([TEAM])
  })
})
