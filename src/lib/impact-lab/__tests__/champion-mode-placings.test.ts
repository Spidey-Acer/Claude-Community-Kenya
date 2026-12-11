/**
 * Champion mode (founder ruling, 4 Dec 2026): "the only placings anywhere are
 * the champion and one winner per track." Every surface a team, the public or
 * an admin preview can read is checked against one fixture where score ranks
 * 2 and 3 exist and one track has four scored teams, and a podium-mode
 * control proves the old labels still appear where they belong.
 */

import { describe, expect, it } from "vitest"
import { impactLabResultsEmail } from "@/lib/email"
import { yourTeamStandingLine } from "@/app/dashboard/impact-lab/resultsViewCopy"
import { announcementHeadline } from "../announcement-headline"
import { groupFor } from "../card-admin"
import { finalPlacingLabel, type ExportTeam } from "../exports/export-data"
import { IMPACT_LAB_RUBRIC } from "../judging/judging"
import { cardHeadline, cardHonours, overallRunnersUp, placementFor, toPublicResultCard, isChampion } from "../results/result-card"
import { buildWinnerCards } from "../results/results-cards"
import { buildMemberPayload, type ResultsSnapshot } from "../results/results"

const EVENT = "Impact Lab: Health"

/**
 * Kilimo has four scored teams: k1 (champion, track winner), k2 (rank 2),
 * k4 (rank 4), k6 (rank 6). Elimu's winner e3 is third by score; e5 is fifth.
 */
const CHAMPION: ResultsSnapshot = {
  publishedAt: "2026-12-04T10:00:00.000Z",
  announcementMode: "champion",
  overall: [{ rank: 1, teamId: "k1", projectName: "Shamba Bot" }],
  trackWinners: [
    { track: "Kilimo", teamId: "k1", projectName: "Shamba Bot", basis: "announced" },
    { track: "Elimu", teamId: "e3", projectName: "Mwalimu AI", basis: "announced" },
  ],
  ranking: [
    { rank: 1, teamId: "k1", projectName: "Shamba Bot", track: "Kilimo", average: 90, basis: "announced" },
    { rank: 2, teamId: "k2", projectName: "Soko Link", track: "Kilimo", average: 88, basis: "demo" },
    { rank: 3, teamId: "e3", projectName: "Mwalimu AI", track: "Elimu", average: 86, basis: "announced" },
    { rank: 4, teamId: "k4", projectName: "Mifugo Hub", track: "Kilimo", average: 80, basis: "demo" },
    { rank: 5, teamId: "e5", projectName: "Kitabu", track: "Elimu", average: 70, basis: "demo" },
    { rank: 6, teamId: "k6", projectName: "Maji Watch", track: "Kilimo", average: 60, basis: "demo" },
  ],
  perTeam: {},
  unranked: [],
}
const PODIUM: ResultsSnapshot = {
  ...CHAMPION,
  announcementMode: "podium",
  overall: [
    { rank: 1, teamId: "k1", projectName: "Shamba Bot" },
    { rank: 2, teamId: "k2", projectName: "Soko Link" },
    { rank: 3, teamId: "e3", projectName: "Mwalimu AI" },
  ],
}

/** Copy a reader sees: tags stripped, so class names like "text-secondary" are not mistaken for words. */
const visibleText = (html: string) => html.replace(/<[^>]*>/g, " ")
const FORBIDDEN = /runner-up|runners-up|\bsecond\b|\bthird\b|\b\d+(st|nd|rd|th)\b|of \d+ overall/i

function emailFor(snapshot: ResultsSnapshot, teamId: string) {
  const row = snapshot.ranking.find((r) => r.teamId === teamId)!
  const email = impactLabResultsEmail({
    fullName: "Wanjiru",
    projectName: row.projectName,
    teamName: "Table 1",
    teamId,
    table: 1,
    eventName: EVENT,
    placement: placementFor(snapshot, teamId),
    champion: isChampion(snapshot, teamId),
    announcementMode: snapshot.announcementMode,
    rank: row.rank,
    rankedCount: snapshot.ranking.length,
    criterionAverages: { impact: 4, demo: 4, claude: 4, clarity: 4, presentation: 4 },
    low: 70,
    high: 90,
    basis: "demo",
    overall: snapshot.overall,
    trackWinners: snapshot.trackWinners,
    dashboardUrl: "https://example.test/dashboard/impact-lab",
    rubric: IMPACT_LAB_RUBRIC,
  })
  return { subject: email.subject, text: visibleText(email.html) }
}

function cardFor(snapshot: ResultsSnapshot, teamId: string) {
  const row = snapshot.ranking.find((r) => r.teamId === teamId)!
  return toPublicResultCard({
    eventName: EVENT,
    eventDates: "Fri 4 Dec 2026",
    projectName: row.projectName,
    placement: placementFor(snapshot, teamId)!,
    champion: isChampion(snapshot, teamId),
    memberFullNames: [],
  })
}

const BELOW_WINNERS = ["k2", "k4", "k6", "e5"]

describe("champion mode: email", () => {
  it("no team below its track winner is told runner-up, second, third, an ordinal or 'of N overall'", () => {
    for (const teamId of BELOW_WINNERS) {
      const { subject, text } = emailFor(CHAMPION, teamId)
      expect(`${subject} ${text}`, teamId).not.toMatch(FORBIDDEN)
    }
  })

  it("the champion and each track winner are still named, with a plain headline", () => {
    const champion = emailFor(CHAMPION, "k1")
    expect(champion.text).toContain("CHAMPION")
    expect(`${champion.subject} ${champion.text}`).not.toMatch(FORBIDDEN)
    const trackWinner = emailFor(CHAMPION, "e3")
    expect(trackWinner.subject).toBe(`You won the Elimu track at ${EVENT}`)
    expect(trackWinner.text).toContain("ELIMU WINNER")
    expect(`${trackWinner.subject} ${trackWinner.text}`).not.toMatch(FORBIDDEN)
  })

  it("the winners strip lists the champion and one winner per track, nobody else", () => {
    const { text } = emailFor(CHAMPION, "k4")
    expect(text).toContain("CHAMPION")
    expect(text).toContain("KILIMO WINNER")
    expect(text).toContain("ELIMU WINNER")
    expect(text).not.toMatch(/SECOND OVERALL|THIRD OVERALL|RUNNER-UP/)
  })

  it("podium mode keeps the old labels", () => {
    const second = emailFor(PODIUM, "k2")
    expect(second.subject).toBe(`Runner-up in Kilimo at ${EVENT}`)
    expect(second.text).toContain("2nd of 6 overall")
    expect(second.text).toContain("RUNNER-UP")
  })
})

describe("champion mode: result card and public page", () => {
  it("a non-winner's card prints no placing, rank or honour beyond built", () => {
    for (const teamId of BELOW_WINNERS) {
      const card = cardFor(CHAMPION, teamId)
      expect(card.overallRank, teamId).toBeNull()
      expect(card.title).toBe("Built")
      const lines = cardHonours(card).flatMap((h) => [h.placingLine, h.label, h.subline ?? "", cardHeadline(card, h)])
      expect(lines.join(" "), teamId).not.toMatch(FORBIDDEN)
    }
  })

  it("the champion and a track winner keep their cards", () => {
    expect(cardHonours(cardFor(CHAMPION, "k1")).map((h) => h.placingLine)).toEqual(["CHAMPION", "KILIMO WINNER"])
    expect(cardHonours(cardFor(CHAMPION, "e3")).map((h) => h.placingLine)).toEqual(["ELIMU WINNER"])
  })

  it("podium mode keeps second overall and runner-up cards", () => {
    expect(cardHonours(cardFor(PODIUM, "k2")).map((h) => h.placingLine)).toEqual(["SECOND OVERALL"])
    expect(cardHonours(cardFor(PODIUM, "k2"))[0].subline).toBe("Runner-up in Kilimo")
  })
})

describe("champion mode: admin cards tab, winners row, dashboard, preview sentence, export", () => {
  it("cards tab grouping has only champion, winner and built", () => {
    const groups = ["k1", "k2", "k4", "k6", "e3", "e5"].map((id) => groupFor(cardFor(CHAMPION, id)))
    expect(groups).toEqual(["champion", "built", "built", "built", "winner", "built"])
    expect(groupFor(cardFor(PODIUM, "k2"))).toBe("runner-up")
  })

  it("overallRunnersUp is empty in champion mode and still lists ranks 2 and 3 in podium mode", () => {
    expect(overallRunnersUp(CHAMPION)).toEqual([])
    expect(overallRunnersUp(PODIUM).map((r) => r.rank)).toEqual([2, 3])
  })

  it("the winners cards hold the champion on the overall row and one card per track", () => {
    const cards = buildWinnerCards(CHAMPION, EVENT, () => null)
    expect(cards.podium.map((c) => c.caption)).toEqual(["Champion"])
    expect(cards.tracks.map((c) => c.caption)).toEqual(["Elimu winner", "Kilimo winner"])
  })

  it("dashboard standing line is empty in champion mode and unchanged in podium mode", () => {
    const trackRow = { trackPosition: 2, trackOf: 4, track: "Kilimo" }
    expect(yourTeamStandingLine({ mode: "champion", hasCard: true, rank: 2, ofRanked: 6, trackRow })).toBeNull()
    expect(yourTeamStandingLine({ mode: "podium", hasCard: true, rank: 2, ofRanked: 6, trackRow })).toBe("2nd of 6 overall · 2nd of 4 in Kilimo")
  })

  it("the preview sentence names only Champion and Winner of the track", () => {
    const sentences = ["k1", "e3", ...BELOW_WINNERS].map((id) => announcementHeadline(placementFor(CHAMPION, id), "champion"))
    expect(sentences.slice(0, 2)).toEqual(["Champion.", "Winner of the Elimu track."])
    for (const sentence of sentences) expect(sentence).not.toMatch(FORBIDDEN)
    expect(announcementHeadline(placementFor(PODIUM, "k2"), "podium")).toBe("Runner-up — 2nd overall.")
  })

  it("export Final placing shows only Champion and Track winner; Score rank stays numeric data", () => {
    const team = (isChampionTeam: boolean, isTrackWinner: boolean, finalRank: number): Pick<ExportTeam, "isChampion" | "isTrackWinner" | "finalRank"> => ({
      isChampion: isChampionTeam,
      isTrackWinner,
      finalRank,
    })
    expect(finalPlacingLabel(team(true, true, 1), "champion")).toBe("Champion")
    expect(finalPlacingLabel(team(false, true, 3), "champion")).toBe("Track winner")
    expect(finalPlacingLabel(team(false, false, 2), "champion")).toBe("-")
    expect(finalPlacingLabel(team(false, false, 2), "podium")).toBe(2)
  })
})

describe("member results payload (GET /api/impact-lab/results)", () => {
  const scores = { rank: 2, criterionAverages: { impact: 4.5 }, low: 70, high: 90, basis: "demo" as const }
  const withCards = (base: ResultsSnapshot): ResultsSnapshot => ({ ...base, perTeam: { k2: scores } })
  const review = { judgeNotes: [{ judgeName: "Amina", text: "Sharp demo." }], review: "A strong build." }

  it("champion mode sends no rank, trackPosition or trackOf with a number, but keeps winners, scores and review", () => {
    const payload = buildMemberPayload(withCards(CHAMPION), "k2", review)
    expect(payload.results?.ranking).toEqual([])
    // The only rank left is the champion's own, in `overall`.
    const numeric = [...JSON.stringify(payload).matchAll(/"(rank|trackPosition|trackOf)":(\d+)/g)].map((m) => `${m[1]}:${m[2]}`)
    expect(numeric).toEqual(["rank:1"])
    expect(payload.results?.overall.map((w) => w.projectName)).toEqual(["Shamba Bot"])
    expect(payload.results?.trackWinners).toHaveLength(2)
    expect(payload.yourTeam?.card).toEqual({ criterionAverages: { impact: 4.5 }, low: 70, high: 90, basis: "demo" })
    expect(payload.yourTeam?.judgeNotes).toHaveLength(1)
    expect(payload.yourTeam?.review?.text).toBe("A strong build.")
  })

  it("podium mode is unchanged: full ranking with track positions and the viewer's rank", () => {
    const payload = buildMemberPayload(withCards(PODIUM), "k2")
    expect(payload.results?.ranking).toHaveLength(6)
    expect(payload.results?.ranking[1]).toMatchObject({ teamId: "k2", rank: 2, trackPosition: 2, trackOf: 4 })
    expect(payload.yourTeam?.card).toEqual(scores)
  })
})
