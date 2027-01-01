import { describe, expect, it } from "vitest"
import {
  ballotProblem,
  extractVote,
  onBallot,
  picksNeeded,
  sameNameGroups,
  tally,
  votePhase,
  voteMailTargets,
  voteOpensAt,
  voteTie,
  NUDGE_GAP_MS,
  type PeerVote,
} from "../peer-vote"

const openAt = "2030-01-01T10:00:00.000Z"
const closeAt = "2030-01-02T17:00:00.000Z"
const at = openAt
const vote = (ballots: Record<string, string[]>, excluded: string[] = []): PeerVote => ({
  openAt,
  closeAt,
  excluded,
  needsProof: true,
  shared: {},
  mailed: {},
  ballots: Object.fromEntries(Object.entries(ballots).map(([id, picks]) => [id, { picks, at }])),
})
const ids = ["a", "b", "c", "d", "e"]
const proven = (list: string[]) => list.map((teamId) => ({ teamId, hasProof: true }))

describe("extractVote", () => {
  it("is null until both times are set", () => {
    expect(extractVote(null)).toBeNull()
    expect(extractVote({ teams: [] })).toBeNull()
    expect(extractVote({ vote: { openAt } })).toBeNull()
    expect(extractVote({ vote: { openAt, closeAt: "soon" } })).toBeNull()
  })

  it("keeps what it can read and drops the rest", () => {
    const stored = {
      openAt,
      closeAt,
      ballots: { a: { picks: ["b", "c", "d"], at }, b: { picks: "c", at }, c: null },
      shared: { a: true, b: false, c: "yes" },
      excluded: "a",
      mailed: { a: { invite: at, reminder: "later" }, b: "yes" },
    }
    expect(extractVote({ vote: stored })).toEqual({
      openAt,
      closeAt,
      ballots: { a: { picks: ["b", "c", "d"], at } },
      shared: { a: true, b: false },
      excluded: [],
      needsProof: true,
      mailed: { a: { invite: at } },
    })
  })
})

describe("votePhase", () => {
  it("opens on the opening time and is closed from the closing time", () => {
    const phase = (iso: string) => votePhase({ openAt, closeAt }, new Date(iso))
    expect(phase("2030-01-01T09:59:59.999Z")).toBe("before")
    expect(phase(openAt)).toBe("open")
    expect(phase("2030-01-02T16:59:59.999Z")).toBe("open")
    expect(phase(closeAt)).toBe("closed")
  })
})

describe("ballotProblem", () => {
  const problem = (picks: string[], voter = "a", ballot = ids) => ballotProblem(voter, picks, ballot, 3)

  it("accepts three different builds that are not the voter's own", () => {
    expect(problem(["b", "c", "d"])).toBeNull()
  })

  it("refuses the voter's own build in any place", () => {
    expect(problem(["b", "a", "c"])).toMatch(/your own/)
    expect(problem(["a", "b", "c"])).toMatch(/your own/)
  })

  it("refuses the same build twice, too few, too many and builds not on the ballot", () => {
    expect(problem(["b", "b", "c"])).toMatch(/different build/)
    expect(problem(["b"])).toMatch(/Pick 3/)
    expect(problem([])).toMatch(/Pick 3/)
    expect(problem(["b", "c", "d", "e"])).toMatch(/Pick 3/)
    expect(problem(["b", "c", "zz"])).toMatch(/no longer on the ballot/)
  })

  it("refuses someone with no entry, or whose entry was left off", () => {
    expect(problem(["b", "c", "d"], "stranger")).toMatch(/not on the ballot/)
    expect(problem(["b", "c", "d"], "a", onBallot(proven(ids), { excluded: ["a"], needsProof: true }))).toMatch(/not on the ballot/)
  })
})

describe("onBallot", () => {
  const entered = [{ teamId: "a", hasProof: true }, { teamId: "b", hasProof: false }, { teamId: "c", hasProof: true }]
  it("takes entries with proof that were not left off, or all of those when proof is not asked for", () => {
    expect(onBallot(entered, { excluded: ["c"], needsProof: true })).toEqual(["a"])
    expect(onBallot(entered, { excluded: ["c"], needsProof: false })).toEqual(["a", "b"])
  })
})

describe("voteOpensAt", () => {
  it("waits for entries to close, and never opens while they have no closing time", () => {
    const later = "2030-01-01T17:00:00.000Z"
    expect(voteOpensAt({ openAt }, new Date(later))).toBe(later)
    expect(voteOpensAt({ openAt }, new Date("2029-12-31T00:00:00Z"))).toBe(openAt)
    expect(voteOpensAt({ openAt }, null)).toBeNull()
  })
})

describe("picksNeeded", () => {
  it("is one per place, or every other entry when there are fewer", () => {
    expect(picksNeeded(3, 40)).toBe(3)
    expect(picksNeeded(3, 3)).toBe(2)
    expect(picksNeeded(3, 1)).toBe(0)
    expect(picksNeeded(3, 0)).toBe(0)
  })
})

describe("tally", () => {
  const points = [3, 2, 1]

  it("adds the points for each place, best first, and lists entries nobody picked", () => {
    const table = tally(vote({ a: ["b", "c", "d"], b: ["c", "d", "a"], c: ["b", "d", "a"] }), ids, points)
    expect(table.map((r) => [r.teamId, r.points, r.places])).toEqual([
      ["b", 6, [2, 0, 0]],
      ["c", 5, [1, 1, 0]],
      ["d", 5, [0, 2, 1]],
      ["a", 2, [0, 0, 2]],
      ["e", 0, [0, 0, 0]],
    ])
  })

  it("counts neither votes for an entry left off nor its builder's ballot", () => {
    const v = vote({ a: ["b", "c", "d"], b: ["c", "d", "a"] }, ["b"])
    const table = tally(v, onBallot(proven(ids), v), points)
    expect(table.map((r) => [r.teamId, r.points])).toEqual([["c", 2], ["d", 1], ["a", 0], ["e", 0]])
  })

  it("never counts a vote for yourself, even one written straight into the data", () => {
    expect(tally(vote({ a: ["a", "b", "c"] }), ids, points).find((r) => r.teamId === "a")?.points).toBe(0)
  })
})

describe("voteTie", () => {
  const row = (teamId: string, points: number) => ({ teamId, points, places: [0, 0, 0] })
  it("names everyone level at the top, and nobody before the first vote", () => {
    expect(voteTie([row("a", 5), row("b", 5), row("c", 4)])).toEqual(["a", "b"])
    expect(voteTie([row("a", 5), row("b", 4)])).toEqual([])
    expect(voteTie([row("a", 0), row("b", 0)])).toEqual([])
    expect(voteTie([])).toEqual([])
  })
})

describe("sameNameGroups", () => {
  it("finds the same names in another order, case or accent, or with the number a repeat is given, and nothing looser", () => {
    const named = (names: string[]) => names.map((name, i) => ({ teamId: String(i), name }))
    expect(sameNameGroups(named(["Made Up", "up  MADE", "Madé Up", "Made Up 2", "Made Other", "Made"]))).toEqual([["0", "1", "2", "3"]])
    expect(sameNameGroups(named(["", "  "]))).toEqual([])
  })
})

describe("voteMailTargets", () => {
  const now = new Date("2030-01-01T18:00:00.000Z")
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()
  const entered = [...proven(["a", "b", "c", "d"]), { teamId: "e", hasProof: false }]

  it("sends the first email once to everyone on the ballot", () => {
    const v = { ...vote({ a: ["b", "c", "d"] }), mailed: { b: { invite: ago(1000) }, c: { reminder: ago(1000) } } }
    expect(voteMailTargets("invite", v, entered, now)).toEqual(["a", "c", "d"])
  })

  it("asks for more on every entry, with proof or not, but not one left off", () => {
    const v = { ...vote({}, ["a"]), mailed: { b: { finish: ago(1000) } } }
    expect(voteMailTargets("finish", v, entered, now)).toEqual(["c", "d", "e"])
  })

  it("nudges once whoever still has something missing, hours after their first email", () => {
    const due = { finish: ago(NUDGE_GAP_MS) }
    const mailed = { a: due, b: due, c: { finish: ago(NUDGE_GAP_MS - 1) }, e: due }
    const v = { ...vote({}), shared: { a: true }, mailed }
    // a has done both, c only just heard, d entered after the first email went and needs only this one.
    expect(voteMailTargets("nudge", v, entered, now)).toEqual(["b", "d", "e"])
    expect(voteMailTargets("nudge", { ...v, mailed: { ...mailed, b: { ...due, nudge: ago(1) } } }, entered, now)).toEqual(["d", "e"])
  })

  it("never asks for the same things again in the first email after a nudge", () => {
    const v = { ...vote({}), mailed: { a: { nudge: ago(1000) }, b: { finish: ago(1000) } } }
    expect(voteMailTargets("finish", v, entered, now)).toEqual(["c", "d", "e"])
  })

  it("takes a no for an answer", () => {
    const due = { finish: ago(NUDGE_GAP_MS) }
    const v = { ...vote({}), shared: { a: false, b: false, c: false, d: false, e: false }, mailed: { a: due, e: due } }
    expect(voteMailTargets("nudge", v, entered, now)).toEqual(["e"])
    expect(voteMailTargets("nudge", { ...v, needsProof: false }, entered, now)).toEqual([])
  })

  it("reminds only those who have not voted, and only ever once", () => {
    const v = { ...vote({ a: ["b", "c", "d"] }), mailed: { b: { reminder: ago(1) }, c: { reminder: ago(10 * NUDGE_GAP_MS) } } }
    expect(voteMailTargets("reminder", v, entered, now)).toEqual(["d"])
  })
})
