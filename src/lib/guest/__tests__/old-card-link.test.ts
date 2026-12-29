// The card link already sent to guests: it now leads to the dashboard card
// page, through sign-in when needed, and says nothing about any address.

import { existsSync } from "node:fs"
import { describe, expect, it } from "vitest"
import AttendingPage from "@/app/events/[slug]/attending/page"
import { gateDecision } from "@/lib/route-gate"

describe("/events/<slug>/attending", () => {
  it("redirects to the card page", () => {
    expect(() => AttendingPage()).toThrow(expect.objectContaining({ digest: expect.stringContaining("/dashboard/card;") }))
  })

  it("has a card page to land on", () => {
    expect(existsSync("src/app/dashboard/card/page.tsx")).toBe(true)
  })

  it("sends a signed-out visitor to sign in, keeping the card page as the way back", () => {
    const decision = gateDecision("/dashboard/card", null, "https://www.claudekenya.org/dashboard/card")
    expect(decision.kind === "redirect" && decision.location.search).toBe("?callbackUrl=%2Fdashboard%2Fcard")
  })

  it("no longer answers whether an address is on the list", () => {
    expect(existsSync("src/app/api/events/[slug]/attending/lookup/route.ts")).toBe(false)
  })
})
