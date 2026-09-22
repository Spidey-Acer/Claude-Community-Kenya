/**
 * Coverage for the public event report's allowlist: `buildPublicReportInput`
 * must never carry an organiser-private fact through, must order projects
 * podium-then-track-winners-then-alphabetical, must drop an unapproved
 * review, must never print a link a team did not give, and must print a
 * team's write-up (description, review, links) only with recorded showcase
 * consent.
 */

import { describe, expect, it } from "vitest"
import {
  buildPublicReportInput,
  PUBLIC_REVIEW_PROVENANCE,
  type PublicReportEventInput,
  type PublicReportInput,
} from "../public-report-data"
import {
  buildResultsExport,
  type ExportSource,
  type SourceReview,
  type SourceSubmission,
  type SourceTeam,
} from "../export-data"
import { IMPACT_LAB_RUBRIC } from "../judging"
import { REVIEW_SIGNATURE } from "../reviews"
import type { ResultsSnapshot } from "../results"

const TRACKS = [
  { key: "kazi", label: "Kazi", description: "Work and jobs." },
  { key: "elimu", label: "Elimu", description: "Learning and schools." },
]

const EVENT: PublicReportEventInput = {
  name: "Impact Lab: AI Mashinani",
  dates: "25-26 July 2026",
  location: "Nairobi, Kenya",
  organisationName: "Claude Community Kenya",
  formatNote: "An overnight build.",
  groundRules: "Be kind. Ship something real.",
  tracks: TRACKS,
}

const CLOSING = { siteUrl: "https://www.claudekenya.org", lumaUrl: "https://luma.com/claudecommunity" }

/** A matcher-built team: `trackKey` (not the name) is what `resolveTeamTrack` trusts. */
function team(id: string, name: string, trackKey: "kazi" | "elimu"): SourceTeam {
  return {
    id,
    name,
    memberIds: [`${id}-leader`],
    leaderId: `${id}-leader`,
    trackKey,
    table: Number(id.slice(1)),
  }
}

function submission(teamId: string, projectName: string, extra: Partial<SourceSubmission> = {}): SourceSubmission {
  return {
    teamId,
    projectName,
    pitch: `${projectName} in one line.`,
    problemTackled: "A problem only judges should read about.",
    description: `${projectName} does the thing it says on the tin.`,
    worksVsMocked: "The login is mocked.",
    claudeUsage: "Claude Code wrote most of it.",
    repoUrl: `https://github.com/example/${projectName.toLowerCase()}`,
    demoUrl: null,
    videoUrl: null,
    slidesUrl: null,
    ...extra,
  }
}

/**
 * `"Table 5 · Kazi"`-style team names, an approved review only for t1, and a
 * podium of t1 (champion, also Kazi's track winner) and t3 (second overall,
 * no track win), with t2 winning Elimu on score and t4 holding no honour at
 * all - the shape every test below reads from.
 */
function baseSource(overrides: Partial<ExportSource> = {}): ExportSource {
  const snapshot: ResultsSnapshot = {
    publishedAt: "2026-09-20T21:30:00.000Z",
    announcementMode: "podium",
    overall: [
      { rank: 1, teamId: "t1", projectName: "Gleam" },
      { rank: 2, teamId: "t3", projectName: "Prism" },
    ],
    trackWinners: [
      { track: "Kazi", teamId: "t1", projectName: "Gleam", basis: "announced" },
      { track: "Elimu", teamId: "t2", projectName: "Kilimo", basis: "score" },
    ],
    ranking: [
      { rank: 1, teamId: "t1", projectName: "Gleam", track: "Kazi", average: 90, basis: "announced" },
      { rank: 2, teamId: "t3", projectName: "Prism", track: "Kazi", average: 85, basis: "announced" },
      { rank: 3, teamId: "t2", projectName: "Kilimo", track: "Elimu", average: 70, basis: "demo" },
      { rank: 4, teamId: "t4", projectName: "Zephyr", track: "Elimu", average: 40, basis: "demo" },
    ],
    perTeam: {},
  }

  const reviews: SourceReview[] = [{ teamId: "t1", text: "A genuinely useful build." }]

  return {
    cohort: "impact-lab-2026-09",
    publishedAt: null,
    snapshot,
    teams: [
      team("t1", "Table 1 · Kazi", "kazi"),
      team("t2", "Table 2 · Elimu", "elimu"),
      team("t3", "Table 3 · Kazi", "kazi"),
      team("t4", "Table 4 · Elimu", "elimu"),
      team("t5", "Table 5 · Elimu", "elimu"),
    ],
    participants: [],
    submissions: [
      submission("t1", "Gleam"),
      submission("t2", "Kilimo", { demoUrl: "https://example.com/kilimo-demo" }),
      submission("t3", "Prism"),
      submission("t4", "Zephyr"),
      // t5 formed but never submitted - must never appear in the report.
    ],
    scores: [],
    reviews,
    tracks: TRACKS,
    ...overrides,
  }
}

// t1 and t2 consent by default - every review/description/link assertion
// below reads a consented team unless a test says otherwise.
const CONSENTED = { showcase: { t1: true, t2: true } }

function build(overrides: Partial<ExportSource> = {}, rawSnapshot: unknown = CONSENTED): PublicReportInput {
  const data = buildResultsExport(baseSource(overrides), IMPACT_LAB_RUBRIC)
  return buildPublicReportInput(data, EVENT, CLOSING, rawSnapshot)
}

// ─── Allowlist walk ──────────────────────────────────────────────────────────

const FORBIDDEN_KEY = /email|score|judge|table|institution|role|checked|rank/i

/** Recursively collects every object key in a JSON-serialisable value. */
function collectKeys(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, out)
  } else if (value !== null && typeof value === "object") {
    for (const [key, v] of Object.entries(value)) {
      out.push(key)
      collectKeys(v, out)
    }
  }
  return out
}

describe("buildPublicReportInput - allowlist", () => {
  it("carries no key that could name a private organiser fact", () => {
    const input = build()
    const keys = collectKeys(input)
    const offenders = keys.filter((k) => FORBIDDEN_KEY.test(k))
    expect(offenders).toEqual([])
  })

  it("never carries a team's internal name, which encodes its table number", () => {
    const input = build()
    const json = JSON.stringify(input)
    expect(json).not.toContain("Table 1")
    expect(json).not.toContain("Table 2")
  })

  it("drops the team that formed but never submitted", () => {
    const input = build()
    expect(input.projects.map((p) => p.displayName)).not.toContain("t5")
    expect(input.projects).toHaveLength(4)
  })
})

// ─── Ordering ────────────────────────────────────────────────────────────────

describe("buildPublicReportInput - project ordering", () => {
  it("orders podium, then remaining track winners, then alphabetical", () => {
    const input = build()
    // t1 (champion, rank 1), t3 (second overall, rank 2) - the podium, in
    // rank order. Then t2, Elimu's track winner, not already seen. Then t4,
    // the only team left, alphabetically (trivially, since it's alone).
    expect(input.projects.map((p) => p.displayName)).toEqual(["Gleam", "Prism", "Kilimo", "Zephyr"])
  })

  it("gives the podium teams their honour label", () => {
    const input = build()
    const byName = new Map(input.projects.map((p) => [p.displayName, p]))
    expect(byName.get("Gleam")?.honour).toBe("Champion")
    expect(byName.get("Prism")?.honour).toBe("Second overall")
    expect(byName.get("Kilimo")?.honour).toBe("Elimu winner")
    expect(byName.get("Zephyr")?.honour).toBeNull()
  })

  it("lists every ranks-1-through-3 team on the podium highlight, in rank order", () => {
    // Rank 3 (Kilimo) was never announced as an overall placing - it is
    // Elimu's track winner by score - but the overall position itself is
    // still a printable fact here, the same precedent `results-cards.ts`'s
    // `buildWinnerCards` already sets for the public "Second/Third overall"
    // cards on the winners section of the event page.
    const input = build()
    expect(input.winners.podium.map((w) => w.placingLine)).toEqual([
      "Champion",
      "Second overall",
      "Third overall",
    ])
    expect(input.winners.podium.map((w) => w.projectName)).toEqual(["Gleam", "Prism", "Kilimo"])
  })

  it("lists one highlight per track, in track order", () => {
    const input = build()
    expect(input.winners.trackWinners.map((w) => w.placingLine)).toEqual([
      "Elimu winner",
      "Kazi winner",
    ])
  })
})

// ─── Reviews ─────────────────────────────────────────────────────────────────

describe("buildPublicReportInput - reviews", () => {
  it("carries an approved review under the community's byline and a public provenance line", () => {
    const input = build()
    const gleam = input.projects.find((p) => p.displayName === "Gleam")
    expect(gleam?.review).toEqual({
      text: "A genuinely useful build.",
      byline: REVIEW_SIGNATURE,
      provenance: PUBLIC_REVIEW_PROVENANCE,
    })
  })

  it("never says \"your submission\" - the reader is not the team", () => {
    expect(PUBLIC_REVIEW_PROVENANCE).not.toContain("your")
  })

  it("drops a team with no approved review rather than inventing one", () => {
    const input = build()
    const prism = input.projects.find((p) => p.displayName === "Prism")
    expect(prism?.review).toBeNull()
  })
})

// ─── Links ───────────────────────────────────────────────────────────────────

describe("buildPublicReportInput - links", () => {
  it("prints only the links a team actually gave", () => {
    const input = build()
    const gleam = input.projects.find((p) => p.displayName === "Gleam")
    // `submission()`'s default leaves demo/video/slides null - only the
    // repository link (always set) should print.
    expect(gleam?.links).toEqual([{ label: "Repository", url: "https://github.com/example/gleam" }])
  })

  it("adds a demo link once the team gives one, in Repository-then-Demo order", () => {
    const input = build()
    const kilimo = input.projects.find((p) => p.displayName === "Kilimo")
    expect(kilimo?.links.map((l) => l.label)).toEqual(["Repository", "Demo"])
  })

  it("never prints slides, which is not on the allowlist", () => {
    const input = build({
      submissions: [
        submission("t1", "Gleam", { slidesUrl: "https://example.com/slides" }),
        submission("t2", "Kilimo"),
        submission("t3", "Prism"),
        submission("t4", "Zephyr"),
      ],
    })
    const json = JSON.stringify(input)
    expect(json).not.toContain("slides")
  })
})

// ─── Tracks mode ─────────────────────────────────────────────────────────────

describe("buildPublicReportInput - tracks mode", () => {
  it("prints no podium highlight and no overall honour when the event had no overall podium", () => {
    const tracksSnapshot: ResultsSnapshot = {
      publishedAt: "2026-09-20T21:30:00.000Z",
      announcementMode: "tracks",
      overall: [],
      trackWinners: [
        { track: "Kazi", teamId: "t1", projectName: "Gleam", basis: "announced" },
        { track: "Elimu", teamId: "t2", projectName: "Kilimo", basis: "announced" },
      ],
      ranking: [
        { rank: 1, teamId: "t1", projectName: "Gleam", track: "Kazi", average: 90, basis: "demo" },
        { rank: 2, teamId: "t2", projectName: "Kilimo", track: "Elimu", average: 88, basis: "demo" },
        { rank: 3, teamId: "t3", projectName: "Prism", track: "Kazi", average: 85, basis: "demo" },
        { rank: 4, teamId: "t4", projectName: "Zephyr", track: "Elimu", average: 40, basis: "demo" },
      ],
      perTeam: {},
    }
    const input = build({ snapshot: tracksSnapshot })
    expect(input.winners.podium).toEqual([])
    const prism = input.projects.find((p) => p.displayName === "Prism")
    // Prism is rank 3 in this snapshot, but tracks mode has no overall
    // podium at all - "Third overall" would be a claim nobody made.
    expect(prism?.honour).toBeNull()
  })
})

// ─── Showcase consent ─────────────────────────────────────────────────────────

describe("buildPublicReportInput - showcase consent", () => {
  it("prints the write-up (description, review, links) for a consented team", () => {
    const input = build({}, { showcase: { t1: true } })
    const gleam = input.projects.find((p) => p.displayName === "Gleam")
    expect(gleam?.description).toBe("Gleam does the thing it says on the tin.")
    expect(gleam?.review).not.toBeNull()
    expect(gleam?.links).toEqual([{ label: "Repository", url: "https://github.com/example/gleam" }])
  })

  it("prints only name, track, honour, members and pitch for a team with no recorded consent", () => {
    // t2 has an approved-looking submission but no `showcase` entry at all.
    const input = build({}, { showcase: { t1: true } })
    const kilimo = input.projects.find((p) => p.displayName === "Kilimo")
    expect(kilimo).toMatchObject({
      displayName: "Kilimo",
      track: "Elimu",
      honour: "Elimu winner",
      members: [],
      pitch: "Kilimo in one line.",
      description: "",
      review: null,
      links: [],
    })
  })

  it("prints only the minimal set for every team when nothing has consented", () => {
    const input = build({}, { showcase: {} })
    for (const project of input.projects) {
      expect(project.description).toBe("")
      expect(project.review).toBeNull()
      expect(project.links).toEqual([])
    }
  })

  it("treats a missing, malformed or not-yet-typed showcase field as no consent, never as consent by default", () => {
    for (const rawSnapshot of [null, {}, { showcase: null }, { showcase: "yes" }, { showcase: { t1: "true" } }]) {
      const input = build({}, rawSnapshot)
      const gleam = input.projects.find((p) => p.displayName === "Gleam")
      expect(gleam?.description).toBe("")
      expect(gleam?.review).toBeNull()
      expect(gleam?.links).toEqual([])
    }
  })

  it("never redacts pitch, which is not the team's write-up", () => {
    const input = build({}, { showcase: {} })
    const gleam = input.projects.find((p) => p.displayName === "Gleam")
    expect(gleam?.pitch).toBe("Gleam in one line.")
  })
})
