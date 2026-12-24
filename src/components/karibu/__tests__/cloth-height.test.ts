import { describe, expect, it } from "vitest"
import { CLOTH_FOLDS, clothHeight, clothReach } from "../Wave"

const steps = Array.from({ length: 25 }, (_, i) => i / 24)
const times = Array.from({ length: 60 }, (_, i) => i * 1.7)

describe("the hero cloth", () => {
  it("never moves at the pinned left edge", () => {
    for (const t of times) for (const v of steps) expect(clothHeight(0, v, t)).toBeCloseTo(0, 12)
  })
  it("stays inside its limit, which grows toward the free edge", () => {
    expect(CLOTH_FOLDS.reduce((sum, fold) => sum + fold.share, 0)).toBeCloseTo(1, 9)
    expect(clothReach(1)).toBeCloseTo(1, 9)
    for (let i = 1; i < steps.length; i++) expect(clothReach(steps[i])).toBeGreaterThan(clothReach(steps[i - 1]))
    const over = times.flatMap(t => steps.flatMap(u => steps.filter(v =>
      Math.abs(clothHeight(u, v, t)) > clothReach(u) + 1e-9)))
    expect(over).toEqual([])
  })
  it("really moves at the free edge, and slowly", () => {
    const edge = times.map(t => clothHeight(1, 0.5, t))
    expect(Math.max(...edge) - Math.min(...edge)).toBeGreaterThan(1)
    for (const t of times) expect(Math.abs(clothHeight(1, 0.5, t + 1 / 60) - clothHeight(1, 0.5, t))).toBeLessThan(0.02)
  })
})
