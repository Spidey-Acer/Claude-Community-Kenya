// The "Impact Labs" tab: at a solo event a place is what was announced, never
// what the scores alone would give. Made-up people only.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { soloPlaceWords } from "@/lib/impact-lab/result-card"

const SOLO = "impact-lab-season-finale-2026-12"
const ids = ["t1", "t2", "t3"]
const state = vi.hoisted(() => ({ me: "p2", snapshot: {} as unknown }))

vi.mock("@/lib/impact-lab/event-store", () => ({
  resolveMemberEvents: async () => [{ cohort: SOLO, name: "Finale", status: "LIVE", publicEventId: null, participantId: state.me }],
}))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    event: { findMany: async () => [] },
    impactLabParticipant: { findMany: async () => [] },
    impactLabMatchRun: {
      findMany: async () => [{
        id: "r", cohort: SOLO, submissionsCloseAt: null, resultsPublishedAt: new Date(), resultsSnapshot: state.snapshot,
        result: { teams: ids.map((id, i) => ({ id, name: `Person ${i + 1}`, memberIds: [`p${i + 1}`], track: "Solo builds" })) },
      }],
    },
    impactLabSubmission: { findMany: async () => [] },
  },
}))

import { loadLabs } from "@/lib/member/labs"
import type { Account } from "@/lib/member/account"

const winner = (rank: number) => ({ rank, teamId: `t${rank}`, projectName: `Build ${rank}` })
const snapshot = (announcementMode: string, overall: object[], basis: "announced" | "score") => ({
  publishedAt: "2026-12-31T20:00:00.000Z", announcementMode, overall, unranked: [], commendations: {}, perTeam: {},
  trackWinners: [{ track: "Solo builds", teamId: "t1", projectName: "Build 1", basis }],
  ranking: ids.map((teamId, i) => ({ rank: i + 1, teamId, projectName: `Build ${i + 1}`, track: "Solo builds", total: 90 - i, average: 90 - i, basis: "score" })),
})
const mine = async (me: string) => {
  state.me = me
  const [lab] = await loadLabs({ id: "u", email: `${me}@example.test`, emailVerified: true, emailConfirmedAt: new Date() } as Account)
  return { result: lab.result, card: Boolean(lab.cardPath) }
}
const NOTHING = { result: null, card: false }

beforeEach(() => vi.stubEnv("AUTH_SECRET", "test-secret"))

describe.each(["podium", "champion", "tracks"])("a solo event announced as %s", (mode) => {
  it("names no place for a second-placed entrant who was not announced", async () => {
    state.snapshot = snapshot(mode, [winner(1)], "announced")
    expect(await mine("p2")).toEqual(NOTHING)
    expect(await mine("p1")).toEqual({ result: soloPlaceWords(1), card: true })
  })

  it("names nothing for the top scorer when nobody was announced", async () => {
    state.snapshot = snapshot(mode, [], "score")
    expect(await mine("p1")).toEqual(NOTHING)
  })

  it("names an announced second place", async () => {
    state.snapshot = snapshot(mode, [winner(1), winner(2)], "announced")
    expect(await mine("p2")).toEqual({ result: soloPlaceWords(2), card: true })
  })
})
