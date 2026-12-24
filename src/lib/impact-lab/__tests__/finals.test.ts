import { describe, expect, it } from "vitest"
import { computeShortlist, extractFinals, nextFinalist, pitchOrder, topTie } from "../finals"
import type { TeamStanding } from "../judging"

const row = (teamId: string, average: number, judgeCount = 3) =>
  ({ teamId, average, judgeCount }) as TeamStanding
const all = (table: TeamStanding[]) => new Set(table.map((r) => r.teamId))
const noShuffle = (max: number) => max - 1

describe("computeShortlist", () => {
  const table = [row("a", 90), row("b", 80), row("c", 70), row("d", 70), row("e", 60)]

  it("takes the best N", () => {
    expect(computeShortlist(table, all(table), 2)).toEqual(["a", "b"])
  })

  it("lets everyone level with the last place through", () => {
    expect(computeShortlist(table, all(table), 3)).toEqual(["a", "b", "c", "d"])
  })

  it("takes everyone when there are fewer than N", () => {
    expect(computeShortlist(table, all(table), 15)).toEqual(["a", "b", "c", "d", "e"])
  })

  it("leaves out people with no saved entry or no score", () => {
    const withGaps = [row("ghost", 99), row("unread", 0, 0), ...table]
    expect(computeShortlist(withGaps, all([row("unread", 0), ...table]), 1)).toEqual(["a"])
  })

  it("is empty before anyone has scored", () => {
    expect(computeShortlist([], new Set(["a"]), 15)).toEqual([])
  })
})

describe("pitchOrder", () => {
  it("keeps places already given and adds new people after them", () => {
    expect(pitchOrder(["c", "a", "b"], ["b", "c", "z"], noShuffle)).toEqual(["c", "b", "z"])
  })

  it("holds everyone exactly once, however it is shuffled", () => {
    const chosen = Array.from({ length: 15 }, (_, i) => `t${i}`)
    const order = pitchOrder([], [...chosen, "t0"], () => 0)
    expect([...order].sort()).toEqual([...chosen].sort())
    expect(order).not.toEqual(chosen)
  })
})

describe("nextFinalist", () => {
  it("walks the list and then stops", () => {
    expect(nextFinalist(["a", "b"], null)).toBe("a")
    expect(nextFinalist(["a", "b"], "a")).toBe("b")
    expect(nextFinalist(["a", "b"], "b")).toBeNull()
    expect(nextFinalist([], null)).toBeNull()
  })
})

describe("topTie", () => {
  it("names only finalists level at the top", () => {
    expect(topTie([row("x", 95), row("a", 90), row("b", 90), row("c", 80)], ["a", "b", "c"])).toEqual(["a", "b"])
  })

  it("is empty when one person leads", () => {
    expect(topTie([row("a", 90), row("b", 89)], ["a", "b"])).toEqual([])
  })
})

describe("extractFinals", () => {
  it("reads a stored list and refuses anything malformed", () => {
    const finals = { order: ["a"], lockedAt: "2026-12-31T19:00:00.000Z" }
    expect(extractFinals({ finals })).toEqual(finals)
    for (const bad of [null, {}, { finals: null }, { finals: { order: [1], lockedAt: "x" } }, { finals: { order: ["a"] } }]) {
      expect(extractFinals(bad)).toBeNull()
    }
  })
})
