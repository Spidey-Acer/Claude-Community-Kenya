/** A solo event's recap, event-page winners and connector answer name announced people only. */
import { beforeEach, describe, expect, it, vi } from "vitest"

const findRun = vi.hoisted(() => vi.fn())
vi.mock("@/lib/prisma", () => ({
  prisma: {
    impactLabMatchRun: { findFirst: findRun },
    impactLabParticipant: { count: async () => 0 },
    impactLabSubmission: { count: async () => 0 },
    impactLabScore: { findMany: async () => [] },
    event: { findMany: async () => [] },
  },
}))
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("../event-store", () => ({
  getEventByCohort: async () => ({ name: "Season Finale", dates: "31 Dec", tracks: [] }),
  linkedCohortForPublicEvent: async () => null,
}))

import { SEASON_FINALE_COHORT as FINALE, formatForCohort } from "../event-format"
import { findPublicEventResults, findPublicRecap } from "../public-recap-store"

const trackWinner = (teamId: string, basis: "score" | "announced") => ({ track: "Solo builds", teamId, projectName: `Build ${teamId}`, basis })
const run = (overall: string[], basis: "score" | "announced") => ({
  id: "run", result: { teams: [] }, checkedInRecorded: null,
  resultsSnapshot: {
    publishedAt: "2027-01-01T03:00:00.000Z",
    overall: overall.map((teamId, i) => ({ rank: i + 1, teamId, projectName: `Build ${teamId}` })),
    trackWinners: [trackWinner("z", basis)],
    ranking: ["a", "z"].map((teamId, i) => ({ rank: i + 1, teamId, projectName: `Build ${teamId}`, track: "Solo builds", average: 90 - i, basis: "demo" })),
    perTeam: {},
    commendations: { a: "Clear and kind.", z: "Nobody announced this." },
  },
})

beforeEach(() => {
  process.env.AUTH_SECRET = "test-secret"
})

describe("a solo event with only a score-chosen track winner", () => {
  beforeEach(() => findRun.mockResolvedValue(run([], "score")))

  it("names nobody on the recap", async () => {
    const recap = await findPublicRecap(FINALE)
    expect(recap?.champion).toBeNull()
    expect(recap?.trackWinners).toEqual([])
  })
  it("names nobody on the event page", async () => {
    const results = await findPublicEventResults(FINALE)
    expect(results).toMatchObject({ podium: [], tracks: [], commendations: [] })
  })
})

describe("a solo event with one announced winner", () => {
  beforeEach(() => findRun.mockResolvedValue(run(["a"], "score")))

  it("shows that winner alone on the recap", async () => {
    const recap = await findPublicRecap(FINALE)
    expect(recap?.champion).toEqual({ projectName: "Build a" })
    expect(recap?.trackWinners).toEqual([])
    expect(JSON.stringify(recap)).not.toMatch(/Build z|average|score/i)
  })
  it("shows that winner once on the event page, with their commendation only", async () => {
    const results = (await findPublicEventResults(FINALE))!
    expect(results.podium.map((c) => [c.caption, c.projectName])).toEqual([["Winner", "Build a"]])
    expect(results.tracks).toEqual([])
    expect(results.commendations).toEqual([{ projectName: "Build a", text: "Clear and kind." }])
    expect(results.solo).toBe(true)
  })
  it("is a private night, so the connector tool only points at the event page", () => {
    expect(formatForCohort(FINALE).privateEntries).toBe(true)
  })
})
