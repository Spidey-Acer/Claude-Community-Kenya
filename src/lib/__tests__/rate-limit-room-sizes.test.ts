import { describe, expect, it } from "vitest"
import { RateLimits } from "@/lib/rate-limit"

// Sized for a room of 100 people sharing one address.
describe("room-sized limits", () => {
  it.each([
    ["JOIN", 150, 86400],
    ["CONTACT", 30, 3600],
    ["NEWSLETTER", 60, 60],
    ["REPORT", 20, 3600],
    ["JUDGE_ASSIST", 10, 60],
    ["DEMO_REQUEST", 30, 86400],
    ["IDEA_SUBMIT", 30, 86400],
    ["COMMUNITY_SUBMIT", 30, 86400],
    ["SPEAKER_APPLY", 30, 86400],
    ["VOLUNTEER_APPLY", 30, 86400],
    ["QUESTION_SUBMIT", 400, 86400],
    ["CONTRIBUTION_SUBMIT", 400, 86400],
    ["MEMBER_ACTION", 1200, 60],
  ])("%s allows %i per %i seconds", (name, maxRequests, windowInSeconds) => {
    expect(Object.entries(RateLimits).find(([key]) => key === name)?.[1]).toMatchObject({
      maxRequests,
      windowInSeconds,
    })
  })
})
