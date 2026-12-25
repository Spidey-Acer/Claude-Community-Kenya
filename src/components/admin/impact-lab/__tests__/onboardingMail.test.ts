import { describe, expect, it } from "vitest"
import { onboardingBody, onboardingConfirmation } from "../onboardingMail"

describe("onboarding group mail", () => {
  it("posts the event, so the server cannot fall back to its default one", () => {
    expect(onboardingBody("impact-lab-2026-12", "first")).toEqual({
      cohort: "impact-lab-2026-12",
      type: "onboarding",
      group: "first",
    })
  })
  it("names the event and the number of people", () => {
    const text = onboardingConfirmation("impact-lab-2026-12", "Season Finale", "second", 99)
    expect(text).toContain("Season Finale (impact-lab-2026-12)")
    expect(text).toContain("49 of 99 people")
  })
})
