/** A solo event's public result pages exist for announced winners only, without a track. */
import { beforeEach, describe, expect, it, vi } from "vitest"

const findRuns = vi.hoisted(() => vi.fn())
vi.mock("@/lib/prisma", () => ({
  prisma: { impactLabMatchRun: { findMany: findRuns }, impactLabParticipant: { findMany: async () => [] } },
}))
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("../event-store", () => ({ getEventByCohort: vi.fn(async () => ({ name: "Season Finale", dates: "31 Dec" })) }))

import { SEASON_FINALE_COHORT } from "../event-format"
import { findResultCardBySlug } from "../result-card-store"
import { cardHeadline, cardHonours, resultCardSlug } from "../result-card"

const ids = ["a", "b", "c", "d"]
const run = (overall: string[]) => ({
  id: "run", cohort: SEASON_FINALE_COHORT,
  result: { teams: ids.map((id) => ({ id, name: id, memberIds: [id] })) },
  resultsSnapshot: {
    publishedAt: "2027-01-01T03:00:00.000Z",
    overall: overall.map((teamId, i) => ({ rank: i + 1, teamId, projectName: `Build ${teamId}` })),
    trackWinners: [{ track: "Solo builds", teamId: "a", projectName: "Build a", basis: "score" }],
    ranking: ids.map((teamId, i) => ({ rank: i + 1, teamId, projectName: `Build ${teamId}`, track: "Solo builds", average: 90 - i, basis: "demo" })),
    perTeam: {},
  },
})
const card = (teamId: string) => findResultCardBySlug(resultCardSlug("run", teamId, "test-secret"))

beforeEach(() => {
  process.env.AUTH_SECRET = "test-secret"
  findRuns.mockResolvedValue([run(["a", "b", "c"])])
})

describe("solo result pages", () => {
  it.each([["a", "WINNER", "Winner"], ["b", "SECOND PLACE", "Second place"], ["c", "THIRD PLACE", "Third place"]])(
    "%s reads %s, with no track",
    async (id, line, words) => {
      const found = (await card(id))!
      expect(cardHonours(found).map((h) => h.placingLine)).toEqual([line])
      expect(cardHeadline(found)).toBe(`${words} ${id === "a" ? "of" : "at"} Season Finale: Build ${id}`)
      expect(JSON.stringify([cardHonours(found), cardHeadline(found), found.track])).not.toMatch(/solo/i)
    },
  )
  it("has no page for anyone who was not announced", async () => {
    expect(await card("d")).toBeNull()
    findRuns.mockResolvedValue([run([])])
    expect(await card("a")).toBeNull()
  })
})
