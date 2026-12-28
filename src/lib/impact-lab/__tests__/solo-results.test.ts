/** A solo event tells only what was announced: no rank, no score, no ranking. */
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }))
const findRun = vi.hoisted(() => vi.fn())
vi.mock("@/lib/prisma", () => ({ prisma: { impactLabMatchRun: { findFirst: findRun } } }))

import { ResultsView, type ResultsViewProps } from "@/app/dashboard/impact-lab/ResultsView"
import { announcedWinners } from "../announced-winners"
import { formatForCohort, SEASON_FINALE_COHORT as FINALE } from "../event-format"
import { loadEntryRun } from "../short-entry"
import { serializeRubric } from "../judging"
import { IMPACT_LAB_RUBRIC } from "../judging-rubrics"
import { buildMemberPayload, withOwnEntry, type ResultsSnapshot } from "../results"
import type { EntryView } from "../short-entry"
import { buildWinnerCards, buildYourTeamCards, soloOwnCards, soloWinnerCards } from "../results-cards"

const ids = ["a", "b", "c", "d"]
const snapshot: ResultsSnapshot = {
  publishedAt: "2027-01-01T03:00:00.000Z",
  announcementMode: "podium",
  overall: [{ rank: 1, teamId: "a", projectName: "Build A" }],
  trackWinners: [{ track: "Solo builds", teamId: "a", projectName: "Build A", basis: "announced" }],
  ranking: ids.map((teamId, i) => ({
    rank: i + 1, teamId, projectName: `Build ${teamId.toUpperCase()}`, track: "Solo builds", basis: "demo" as const, average: 90 - i,
  })),
  perTeam: Object.fromEntries(
    ids.map((teamId, i) => [teamId, { rank: i + 1, criterionAverages: { impact: 4 }, low: 70, high: 90, basis: "demo" as const }]),
  ),
  commendations: { b: "Kind to its users.", c: "Somebody else's." },
}
const notes = { judgeNotes: [{ judgeName: "Judge One", text: "Clear problem." }], review: "You ranked second." }
const urls = (id: string) => `https://example.test/r/${id}`

describe("the solo results payload", () => {
  const payload = buildMemberPayload(snapshot, "b", notes, true)

  it("carries the announced winners and nothing about anyone's place", () => {
    expect(payload.results?.overall).toEqual([{ rank: 1, teamId: "a", projectName: "Build A" }])
    expect(payload.results?.trackWinners).toEqual([])
    expect(payload.results?.ranking).toEqual([])
    expect(payload.results?.unranked).toEqual([])
    expect(payload.results?.commendations).toEqual({ b: "Kind to its users." })
  })
  it("gives the viewer their entry's name and the judges' notes, never a rank or a score", () => {
    expect(payload.yourTeam).toEqual({ teamId: "b", projectName: "Build B", judgeNotes: notes.judgeNotes, showcase: { on: false, by: null } })
    expect(JSON.stringify(payload)).not.toMatch(/average|criterion|trackPosition|"low"|You ranked/i)
  })
  it("keeps the announced track winner where no overall winner was named", () => {
    const tracks = buildMemberPayload({ ...snapshot, announcementMode: "tracks", overall: [] }, null, undefined, true)
    expect(tracks.results?.trackWinners).toHaveLength(1)
  })
  it("leaves a team event as it was", () => {
    const team = buildMemberPayload(snapshot, "b", notes)
    expect(team.results?.ranking).toHaveLength(4)
    expect(team.yourTeam?.card?.rank).toBe(2)
  })
})

describe("solo cards", () => {
  it("shows each winner once", () => {
    const cards = soloWinnerCards(snapshot, buildWinnerCards(snapshot, "Finale", urls))
    expect(cards.podium).toHaveLength(1)
    expect(cards.podium[0].caption).toBe("Winner")
    expect(cards.tracks).toEqual([])
  })
  it("gives a card of their own to announced winners only", () => {
    const own = (id: string) => soloOwnCards(snapshot, id, buildYourTeamCards(snapshot, id, "Finale", urls(id)))
    expect(own("a")?.honours).toHaveLength(1)
    // Second by score, never announced: no "Runner-up" card.
    expect(own("b")).toBeNull()
  })
})

describe("the solo results page", () => {
  const results: ResultsViewProps["results"] = {
    publishedAt: snapshot.publishedAt,
    announcementMode: "podium",
    overall: snapshot.overall,
    trackWinners: snapshot.trackWinners,
    // Even if a server sent it, the page must not show it.
    ranking: [{ rank: 2, teamId: "b", projectName: "Build B", track: "Solo builds", basis: "demo", trackPosition: 2, trackOf: 15 }],
    cards: buildWinnerCards(snapshot, "Finale", urls),
  }
  const html = renderToStaticMarkup(
    createElement(ResultsView, {
      results, cohort: FINALE, viewerHadTeam: true, rubric: serializeRubric(IMPACT_LAB_RUBRIC),
      yourTeam: { teamId: "b", projectName: "Build B", judgeNotes: notes.judgeNotes },
    }),
  )
  const words = html.replace(/<[^>]*>/g, " ")

  it("says the one true sentence", () => {
    expect(words).toContain(
      "Every entry was scored by the judges on the same four questions. The top 15 pitched, and the judges chose from there.",
    )
  })
  it("has one winner, no ranking, no track row and no panel talk", () => {
    expect(words.match(/Build A/g)).toHaveLength(1)
    expect(words).not.toMatch(/Full ranking|Track winners|Solo builds winner|of 15|discussed|Your scores|\d(st|nd|rd|th)\b/i)
  })
  it("shows the viewer their own entry and the judges' notes", () => {
    expect(words).toContain("Build B")
    expect(words).toContain("Clear problem.")
  })
})

describe("an entry that was sent and not scored", () => {
  const questions = formatForCohort(FINALE).shortEntry!.questions
  const sent = {
    projectName: "Build Z", link: "https://example.test/z", updatedAt: "2026-12-31T17:00:00.000Z",
    ...Object.fromEntries(questions.map((q) => [q.key, `answer to ${q.key}`])),
  } as unknown as EntryView
  const base = () => buildMemberPayload(snapshot, "z", undefined, true)

  it("is shown to its owner", () => {
    const own = withOwnEntry(base(), { teamId: "z", proven: true, entry: sent, questions })
    expect(own.yourTeam?.projectName).toBe("Build Z")
    expect(own.yourTeam?.entry?.answers).toHaveLength(questions.length)
  })
  it("says nothing to an account that never proved its address", () => {
    const own = withOwnEntry(buildMemberPayload(snapshot, "b", notes, true), { teamId: "b", proven: false, entry: sent, questions })
    expect(own.yourTeam).toBeUndefined()
    expect(own.viewerHadTeam).toBe(false)
  })
  it("thanks them for it, and tells only a non-sender that nothing was sent", () => {
    const page = (yourTeam: ResultsViewProps["yourTeam"]) =>
      renderToStaticMarkup(
        createElement(ResultsView, {
          results: { ...base().results!, ranking: [] }, cohort: FINALE, viewerHadTeam: true, yourTeam,
          rubric: serializeRubric(IMPACT_LAB_RUBRIC),
        }),
      )
    const html = page(withOwnEntry(base(), { teamId: "z", proven: true, entry: sent, questions }).yourTeam)
    expect(html).toContain("Thank you for your entry")
    expect(html).toContain(`answer to ${questions[0].key}`)
    expect(html).not.toContain("did not send")
    expect(page(undefined)).toContain("You did not send an entry.")
    expect(page(undefined)).not.toContain("not ranked")
  })
})

describe("a track winner that only the scores chose", () => {
  const unannounced: ResultsSnapshot = {
    ...snapshot,
    announcementMode: "tracks",
    overall: [],
    trackWinners: [{ track: "Solo builds", teamId: "a", projectName: "Build A", basis: "score" }],
  }
  const cards = buildWinnerCards(unannounced, "Finale", urls)

  it("is nobody's win in the helper, the answer or the cards", () => {
    expect(announcedWinners(unannounced)).toEqual([])
    expect(buildMemberPayload(unannounced, null, undefined, true).results?.trackWinners).toEqual([])
    expect(soloWinnerCards(unannounced, cards)).toEqual({ podium: [], tracks: [] })
    expect(soloOwnCards(unannounced, "a", buildYourTeamCards(unannounced, "a", "Finale", urls("a")))).toBeNull()
  })
  it("is not shown on the results page, even if a server sent it", () => {
    const html = renderToStaticMarkup(
      createElement(ResultsView, {
        results: {
          publishedAt: unannounced.publishedAt, announcementMode: "tracks", overall: [],
          trackWinners: unannounced.trackWinners, ranking: [], cards,
        },
        cohort: FINALE, rubric: serializeRubric(IMPACT_LAB_RUBRIC),
      }),
    )
    expect(html).not.toContain("Build A")
    expect(html).not.toContain("Winner")
  })
  it("is not named on the entry page", async () => {
    findRun.mockResolvedValue({
      id: "run", result: { teams: [{ id: "a", name: "Amani", memberIds: ["p"] }] },
      submissionsOpenAt: null, submissionsCloseAt: null, resultsPublishedAt: new Date(), resultsSnapshot: unannounced,
    })
    expect((await loadEntryRun(FINALE))?.winner).toBeNull()
  })
})
