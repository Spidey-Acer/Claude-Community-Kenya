import { describe, expect, it } from "vitest"
import { STEP, takeStep } from "../steps"

const list = (n: number) => Array.from({ length: n }, (_, i) => i)

describe("takeStep", () => {
  it("shows the first 25 of a long list and counts the rest", () => {
    const step = takeStep(list(100), STEP)
    expect(step.visible).toHaveLength(25)
    expect(step.rest).toBe(75)
    expect(step.next).toBe(25)
  })

  it("offers only what is left on the last step", () => {
    expect(takeStep(list(30), STEP).next).toBe(5)
  })

  it("leaves a short list whole", () => {
    expect(takeStep(list(3), STEP)).toEqual({ visible: [0, 1, 2], rest: 0, next: 0 })
  })
})
