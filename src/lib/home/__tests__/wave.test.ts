import { describe, expect, it } from "vitest"
import { wavePath } from "../wave"

describe("one period of the home wave", () => {
  it("meets the next copy at the same height, even on a fractional mask", () => {
    expect(wavePath(1, .08, .25)).toMatch(/^M0 0\.16C.* 1 0\.16$/)
    expect(wavePath(1200, 25, -.25, 60)).toMatch(/^M0 35C.* 1200 35$/)
    expect(wavePath(342, 44, 1.2)).toBe(wavePath(342, 44, .2))
  })
  it("controls amplitude independently of width and supports a straight edge", () => {
    expect(wavePath(100, 10)).toContain("25 20C")
    expect(wavePath(100, 10)).toContain("75 0C")
    expect(wavePath(320, 0)).toMatch(/^M0 0(C[\d.]+ 0 [\d.]+ 0 [\d.]+ 0){8}$/)
  })
  it.each([[0, 3], [1, -1], [NaN, 3], [100, Infinity]])("rejects invalid dimensions %s, %s", (w, a) => {
    expect(() => wavePath(w, a)).toThrow(RangeError)
  })
})
