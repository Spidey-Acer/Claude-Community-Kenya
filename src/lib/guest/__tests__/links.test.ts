// Callback paths on the sign-up, sign-in and confirmation links, and the
// room-sized sign-up limit.

import { describe, expect, it } from "vitest"
import { RateLimits } from "@/lib/rate-limit"
import { safeCallback, withCallback } from "../links"

describe("safeCallback", () => {
  it("keeps a path on this site", () => {
    expect(safeCallback("/dashboard/card")).toBe("/dashboard/card")
  })

  it.each([null, undefined, "", "https://evil.example.test/x", "//evil.example.test", "/\\evil.example.test", "javascript:alert(1)"])(
    "drops %s",
    (raw) => expect(safeCallback(raw)).toBeNull(),
  )
})

describe("withCallback", () => {
  it("adds the callback to a link, keeping what is there", () => {
    expect(withCallback("/login", "/dashboard/card")).toBe("/login?callbackUrl=%2Fdashboard%2Fcard")
    expect(withCallback("/verify-email?token=abc", "/dashboard/card")).toBe(
      "/verify-email?token=abc&callbackUrl=%2Fdashboard%2Fcard",
    )
  })

  it("leaves the link alone without a safe callback", () => {
    expect(withCallback("/login", "//evil.example.test")).toBe("/login")
    expect(withCallback("/login", null)).toBe("/login")
  })
})

describe("sign-up limit", () => {
  it("lets 150 people sign up and confirm from one address in an hour", () => {
    // /api/signup and /api/verify-email share this counter.
    expect(RateLimits.SIGNUP.maxRequests).toBeGreaterThanOrEqual(300)
    expect(RateLimits.SIGNUP.windowInSeconds).toBe(3600)
  })
})
