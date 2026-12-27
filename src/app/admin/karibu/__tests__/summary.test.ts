import { describe, expect, it } from "vitest"
import { headline, stages } from "../summary"

const now = new Date("2026-12-27T09:00:00+03:00")

describe("the Karibu screen's words", () => {
  it("says plainly that nobody has started for a while", () => {
    expect(headline([], now)).toBe("No one has started the welcome questions yet.")
    expect(headline([{ day: "2026-05-10", started: 2 }, { day: "2026-05-11", started: 3 }], now)).toBe("No one has started the welcome questions since 11 May 2026.")
    expect(headline([{ day: "2026-12-27", started: 2 }], now)).toBe("2 people have started the welcome questions today.")
    expect(headline([{ day: "2026-12-27", started: 1 }], now)).toBe("1 person has started the welcome questions today.")
    expect(headline([{ day: "2026-12-24", started: 1 }], now)).toBe("The welcome questions were last started on 24 December 2026.")
  })
  it("writes what was lost between the stages", () => {
    expect(stages({ started: 5, finished: 4, skipped: 1, joined: 0 }).map((s) => [s.label, s.value, s.gap])).toEqual([
      ["Started", 5, undefined],
      ["Finished", 4, "1 skipped"],
      ["Joined afterwards", 0, "4 did not apply"],
    ])
    expect(stages({ started: 6, finished: 3, skipped: 1, joined: 3 }).map((s) => s.gap)).toEqual([undefined, "1 skipped, 2 left midway", ""])
    expect(stages({ started: 0, finished: 0, skipped: 0, joined: 0 }).map((s) => s.gap)).toEqual([undefined, "", ""])
  })
})
