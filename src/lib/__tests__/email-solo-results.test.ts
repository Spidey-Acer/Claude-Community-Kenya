/** A solo event's results mail names a place only for announced people, and never a score. */
import { describe, expect, it } from "vitest"
import { impactLabResultsEmail } from "../email"
import { announcementHeadline } from "@/lib/impact-lab/announcement-headline"
import { namedWinners } from "@/lib/impact-lab/announced-winners"
import { IMPACT_LAB_RUBRIC } from "@/lib/impact-lab/judging"
import type { Placement } from "@/lib/impact-lab/result-card"

const winners = [{ teamId: "a", rank: 1, name: "Amani Test", projectName: "Build A" }]
const second: Placement = { kind: "ranked", track: "Solo builds", position: 2, of: 51, overallRank: 2, announced: false }

const build = (teamId: string, list = winners) =>
  impactLabResultsEmail({
    fullName: "Wanjiru", projectName: "Build B", teamName: "Wanjiru", table: null, teamId, eventName: "Season Finale",
    placement: second, rank: 7, rankedCount: 51, criterionAverages: { impact: 4.6 }, low: 71.5, high: 88, basis: "demo",
    overall: [{ rank: 1, teamId: "a", projectName: "Build A" }],
    trackWinners: [{ track: "Solo builds", teamId: "a", projectName: "Build A", basis: "announced" }],
    dashboardUrl: "https://example.test/dashboard/impact-lab",
    shareUrl: `https://example.test/impact-lab/results/${teamId}`,
    rubric: IMPACT_LAB_RUBRIC, solo: { winners: list },
  })
const NOTHING = /runner|2nd|7th|of 51|overall|solo builds|71\.5|88\.0|4\.6|score|third|second/i
const words = (html: string) => html.replace(/<[^>]*>/g, " ")

describe("the solo results mail", () => {
  it("thanks everybody else and names only the winner", () => {
    const { subject, html } = build("b")
    expect(subject).toBe("Results are in for Season Finale")
    expect(words(html)).toContain("Thank you for your entry")
    expect(words(html)).toContain("Amani Test")
    expect(words(html)).toContain("Build A")
    expect(html).toContain('href="https://example.test/dashboard/impact-lab"')
    expect(words(html)).not.toMatch(NOTHING)
    expect(html).not.toContain("/impact-lab/results/")
  })
  it("tells an announced winner, and links their page", () => {
    const { subject, html } = build("a")
    expect(subject).toBe("Winner of Season Finale")
    expect(html).toContain("https://example.test/impact-lab/results/a")
    expect(words(html)).not.toMatch(/solo builds|of 51|71\.5/i)
  })
  it("words second and third place for announced people", () => {
    const three = [winners[0], { teamId: "b", rank: 2, name: "Baraka Test", projectName: "Build B" }, { teamId: "c", rank: 3, name: "C Test", projectName: "Build C" }]
    expect(build("b", three).subject).toBe("Second place at Season Finale")
    expect(build("c", three).subject).toBe("Third place at Season Finale")
  })
  it("names nobody where nobody was announced", () => {
    const { subject, html } = build("b", [])
    expect(subject).toBe("Results are in for Season Finale")
    expect(words(html)).not.toMatch(/winner|Amani/i)
  })
  it("takes names from the frozen roster", () => {
    const snapshot = { overall: [{ rank: 1, teamId: "a", projectName: "Build A" }], trackWinners: [] }
    expect(namedWinners(snapshot, [{ id: "a", name: "Amani Test" }])).toEqual(winners)
  })
})

describe("the organiser's headline for a solo event", () => {
  it("names a place only when announced", () => {
    expect(announcementHeadline(second, "podium", { place: null })).toBe("Results are in, with no place stated.")
    expect(announcementHeadline(second, "podium", { place: 2 })).toBe("Second place.")
    expect(announcementHeadline(second, "tracks", { place: 1 })).toBe("Winner.")
  })
})
