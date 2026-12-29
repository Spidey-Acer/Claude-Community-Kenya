// After publishing, the entry page names the announced winner and nothing else.

import { describe, expect, it, vi } from "vitest"

const db = vi.hoisted(() => ({ findFirst: vi.fn() }))
vi.mock("@/lib/prisma", () => ({ prisma: { impactLabMatchRun: { findFirst: db.findFirst } } }))

import { loadEntryRun } from "../short-entry"

const result = {
  teams: [
    { id: "t1", name: "Amani Test", memberIds: ["p1"] },
    { id: "t2", name: "Baraka Test", memberIds: ["p2"] },
  ],
}
const row = (id: string, projectName: string, rank: number) => ({ rank, teamId: id, projectName, track: "Solo builds" })
const snapshot = (overrides: object) => ({
  overall: [],
  trackWinners: [],
  ranking: [row("t1", "Shamba diary", 1), row("t2", "Chama Tracker", 2)],
  perTeam: {},
  ...overrides,
})
const winnerOf = async (published: object | null, at: Date | null = new Date()) => {
  db.findFirst.mockResolvedValue({ id: "r1", result, resultsPublishedAt: at, resultsSnapshot: published })
  return (await loadEntryRun("c"))?.winner
}

describe("the winner on the entry page", () => {
  it("is the announced first place, not the top score", async () => {
    const overall = [{ rank: 1, teamId: "t2", projectName: "Chama Tracker" }]
    expect(await winnerOf(snapshot({ overall }))).toEqual({ name: "Baraka Test", projectName: "Chama Tracker" })
  })

  it("is the announced track winner when there is no overall place", async () => {
    const trackWinners = [{ ...row("t2", "Chama Tracker", 2), basis: "announced" }]
    expect(await winnerOf(snapshot({ trackWinners }))).toEqual({ name: "Baraka Test", projectName: "Chama Tracker" })
  })

  it("is nobody when the announcement named nobody", async () => {
    const trackWinners = [{ ...row("t1", "Shamba diary", 1), basis: "score" }]
    expect(await winnerOf(snapshot({ trackWinners }))).toBeNull()
  })

  it("is nobody before publishing", async () => {
    expect(await winnerOf(null, null)).toBeNull()
  })
})
