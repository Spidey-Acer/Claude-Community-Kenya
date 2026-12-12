/**
 * Publish readiness. Every block here is something the Health Lab
 * (28 Nov 2026) reached the publish screen with and nothing caught:
 * shared team names, no winners picked, teams ranked on one judge, exact
 * ties broken by string order, and a recipient count typed into the screen.
 */

import { describe, expect, it } from "vitest"
import type { TeamStanding } from "../../judging/judging"
import { checkPublishReadiness, type ReadinessInput } from "../publish-readiness"
import { buildRanking, type ResultsInput } from "../results"

function standing(teamId: string, average: number, judgeCount = 3): TeamStanding {
  return { teamId, average, judgeCount, criterionAverages: {}, criterionJudgeCounts: {} }
}

const TEAMS = [
  { id: "team-1", name: "Records 1", memberIds: ["p1", "p2"] },
  { id: "team-2", name: "Records 2", memberIds: ["p3"] },
  { id: "team-4", name: "Clinical 1", memberIds: ["p4", "p5"] },
  { id: "team-9", name: "Clinical 2", memberIds: ["p6"] },
  { id: "team-15", name: "Records 3", memberIds: ["p7"] },
  { id: "team-20", name: "Front desk 1", memberIds: ["p8"] },
]

const META = new Map<string, { projectName: string; track: string }>([
  ["team-1", { projectName: "One", track: "Records" }],
  ["team-2", { projectName: "Two", track: "Records" }],
  ["team-4", { projectName: "Four", track: "Clinical" }],
  ["team-9", { projectName: "Nine", track: "Clinical" }],
  ["team-15", { projectName: "Fifteen", track: "Records" }],
])

function results(overrides: Partial<ResultsInput> = {}): ResultsInput {
  return {
    publishedAt: "2026-12-04T00:00:00.000Z",
    announcementMode: "tracks",
    announcedTeamIds: ["team-1", "team-4"],
    standings: [
      standing("team-1", 80.8),
      standing("team-2", 66.3),
      standing("team-4", 55.0),
      standing("team-9", 40.0),
      standing("team-15", 38.8),
    ],
    teams: META,
    writeupOnly: new Set(),
    range: new Map(),
    ...overrides,
  }
}

function input(overrides: Partial<ReadinessInput> = {}, resultOverrides: Partial<ResultsInput> = {}): ReadinessInput {
  return {
    teams: TEAMS,
    submittedTeamIds: new Set(["team-1", "team-2", "team-4", "team-9", "team-15"]),
    scoredTeamIds: new Set(["team-1", "team-2", "team-4", "team-9", "team-15"]),
    results: results(resultOverrides),
    eventHasTracks: true,
    eventName: "Health Lab",
    allowUnscored: false,
    ...overrides,
  }
}

const codes = (r: ReturnType<typeof checkPublishReadiness>) => r.issues.map((i) => i.code)

describe("checkPublishReadiness", () => {
  it("passes a clean run", () => {
    const report = checkPublishReadiness(input())
    expect(report.issues).toEqual([])
    expect(report.ready).toBe(true)
  })

  it("blocks shared team names, with no way to acknowledge them", () => {
    const teams = TEAMS.map((t) => (t.id === "team-15" ? { ...t, name: "Records 1" } : t))
    const report = checkPublishReadiness(input({ teams }))
    const issue = report.issues.find((i) => i.code === "DUPLICATE_TEAM_NAMES")
    expect(issue?.teamIds).toEqual(["team-1", "team-15"])
    expect(issue?.ack).toBeUndefined()
    expect(report.ready).toBe(false)
  })

  it("blocks no winners until confirmNoWinners is sent", () => {
    const blocked = checkPublishReadiness(input({}, { announcedTeamIds: [] }))
    expect(codes(blocked)).toContain("NO_WINNERS")
    expect(blocked.ready).toBe(false)

    const confirmed = checkPublishReadiness(input({ acks: { confirmNoWinners: true } }, { announcedTeamIds: [] }))
    expect(confirmed.issues.find((i) => i.code === "NO_WINNERS")?.acknowledged).toBe(true)
    expect(confirmed.ready).toBe(true)
  })

  it("blocks teams ranked on fewer than two judges until acknowledged", () => {
    const standings = results().standings.map((s) => (s.teamId === "team-15" ? { ...s, judgeCount: 1 } : s))
    const blocked = checkPublishReadiness(input({}, { standings }))
    const issue = blocked.issues.find((i) => i.code === "UNDER_JUDGED")
    expect(issue?.teamIds).toEqual(["team-15"])
    expect(blocked.ready).toBe(false)
    expect(checkPublishReadiness(input({ acks: { acknowledgeUnderJudged: true } }, { standings })).ready).toBe(true)
  })

  it("honours a custom judge minimum", () => {
    expect(codes(checkPublishReadiness(input({ minJudges: 4 })))).toContain("UNDER_JUDGED")
  })

  it("blocks a tie that decides a printed placing, and only warns on one that does not", () => {
    // team-2 and team-9 tie: team-2 is runner-up in Records, so the tie decides a placing.
    const decides = results().standings.map((s) => (s.teamId === "team-9" ? { ...s, average: 66.3 } : s))
    const report = checkPublishReadiness(input({}, { standings: decides }))
    const tie = report.issues.find((i) => i.code === "TIES")
    expect(tie?.level).toBe("block")
    expect(tie?.ack).toBe("acknowledgeTies")
    expect(tie?.teamIds).toEqual(["team-2", "team-9"])

    // Add enough teams below the podium that a tie at the bottom decides nothing.
    const many = new Map(META)
    const extra = ["team-30", "team-31", "team-32", "team-33"]
    for (const id of extra) many.set(id, { projectName: `P${id}`, track: "Records" })
    const bottomTie = [
      ...results().standings,
      standing("team-30", 30),
      standing("team-31", 29),
      standing("team-32", 10),
      standing("team-33", 10),
    ]
    const teams = [...TEAMS, ...extra.map((id) => ({ id, name: `N ${id}`, memberIds: [] }))]
    const submitted = new Set([...input().submittedTeamIds, ...extra])
    const warn = checkPublishReadiness(
      input({ teams, submittedTeamIds: submitted, scoredTeamIds: submitted }, { standings: bottomTie, teams: many })
    )
    expect(warn.issues.find((i) => i.code === "TIES")?.level).toBe("warn")
    expect(warn.ready).toBe(true)
  })

  it("breaks an exact tie by numeric team id, so team-9 ranks above team-15", () => {
    const ranking = buildRanking(
      results({
        announcedTeamIds: [],
        standings: [standing("team-15", 56.3), standing("team-9", 56.3)],
      })
    )
    expect(ranking.map((r) => r.teamId)).toEqual(["team-9", "team-15"])
  })

  it("keeps the unscored-team refusal, and lets allowUnscored through", () => {
    const scored = new Set(["team-1", "team-2", "team-4", "team-9"])
    const standings = results().standings.filter((s) => s.teamId !== "team-15")
    expect(codes(checkPublishReadiness(input({ scoredTeamIds: scored }, { standings })))).toContain("UNSCORED_TEAMS")
    const allowed = checkPublishReadiness(
      input({ scoredTeamIds: scored, allowUnscored: true }, { standings, unrankedTeamIds: ["team-15"] })
    )
    expect(codes(allowed)).not.toContain("UNSCORED_TEAMS")
    // The unranked team gets a participant card but no email.
    expect(allowed.cards.find((c) => c.teamId === "team-15")?.title).toBe("Participant")
    expect(allowed.recipientParticipantIds).not.toContain("p7")
  })

  it("counts recipients as members of submitted, ranked teams only", () => {
    const report = checkPublishReadiness(input())
    // team-20 never submitted, so p8 gets nothing.
    expect(report.recipientParticipantIds).toEqual(["p1", "p2", "p3", "p4", "p5", "p6", "p7"])
  })

  describe("cards and certificates", () => {
    it("previews every card's title and headline", () => {
      const report = checkPublishReadiness(input())
      const one = report.cards.find((c) => c.teamId === "team-1")
      expect(one).toMatchObject({ projectName: "One", track: "Records", title: "Winner", teamName: "Records 1" })
      expect(one?.headlines).toContain("Winner in Records: One")
      const two = report.cards.find((c) => c.teamId === "team-2")
      expect(two?.title).toBe("Runner-up")
    })

    it("blocks a card that would print a team id instead of a project name", () => {
      // Scored but never submitted: the snapshot falls back to the raw id.
      const report = checkPublishReadiness(
        input({}, { standings: [...results().standings, standing("team-20", 20)] })
      )
      const issue = report.issues.find((i) => i.code === "CARD_MISSING_PROJECT_NAME")
      expect(issue?.teamIds).toEqual(["team-20"])
    })

    it("blocks a card with no track when the event has tracks", () => {
      const meta = new Map(META)
      meta.set("team-9", { projectName: "Nine", track: "Unassigned" })
      expect(codes(checkPublishReadiness(input({}, { teams: meta })))).toContain("CARD_UNKNOWN_TRACK")
      expect(codes(checkPublishReadiness(input({ eventHasTracks: false }, { teams: meta })))).not.toContain(
        "CARD_UNKNOWN_TRACK"
      )
    })

    it("blocks two teams with the same project name", () => {
      const meta = new Map(META)
      meta.set("team-9", { projectName: "four", track: "Clinical" })
      const issue = checkPublishReadiness(input({}, { teams: meta })).issues.find(
        (i) => i.code === "DUPLICATE_PROJECT_NAMES"
      )
      expect(issue?.teamIds).toEqual(["team-4", "team-9"])
    })
  })
})
