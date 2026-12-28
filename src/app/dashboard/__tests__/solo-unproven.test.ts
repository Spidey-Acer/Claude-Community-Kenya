// An account with no proven email keeps its ordinary dashboard while a solo
// event is coming, plus one card that reads the same for every such account.

import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import DashboardPage from "../page"

const cohort = "impact-lab-season-finale-2026-12"
vi.hoisted(() => { process.env.REQUIRE_EMAIL_VERIFICATION = "true" })
const state = vi.hoisted(() => ({ emailVerified: true, window: "not_open", guestReads: 0 }))
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "u1", email: "a@example.test" } }) }))
vi.mock("@/lib/prisma", () => {
  const user = () => ({
    id: "u1", email: "a@example.test", firstName: "A", lastName: "B", phone: null, imageUrl: null, role: "MEMBER",
    active: true, emailVerified: state.emailVerified, emailConfirmedAt: null, createdAt: new Date("2026-01-01"),
  })
  const model = { findUnique: async () => user(), findMany: async () => [] }
  const eventGuest = { findUnique: async () => { state.guestReads++; return { approvalStatus: "approved" } }, findMany: async () => [] }
  return { prisma: new Proxy({}, { get: (_t, name) => (name === "eventGuest" ? eventGuest : model) }) }
})
vi.mock("@/lib/data", () => ({
  getBlogPosts: async () => [],
  getUpcomingEvents: async () => [
    { id: "e1", slug: "finale", title: "Season Finale", date: "2026-12-31", time: "5 PM", city: "Nairobi", venue: "Hall", status: "registration-open", cardOpen: true },
  ],
}))
vi.mock("@/lib/showcase/queries", () => ({ getShowcasePosts: async () => ({ items: [], total: 0 }) }))
vi.mock("next/navigation", () => ({ useRouter: () => ({}), redirect: () => {} }))
vi.mock("@/lib/impact-lab/event-store", () => ({
  resolveMemberEvents: async () => [], openRegistrationEvent: async () => null,
  linkedCohortForPublicEvent: async () => cohort, getEventByCohort: async () => ({ cohort, status: "LIVE" }),
}))
vi.mock("@/lib/impact-lab/short-entry", () => ({
  loadEntryRun: async () => ({ id: "run", closeAt: null, teams: [] }),
  entryState: () => state.window,
}))
vi.mock("../SignOutButton", () => ({ SignOutButton: () => null }))
vi.mock("../VerifyEmailBanner", () => ({ VerifyEmailBanner: ({ title }: { title?: string }) => title ?? "Verify your email" }))
vi.mock("../ProfileEditor", () => ({ ProfileEditor: () => null }))

beforeEach(() => {
  Object.assign(state, { emailVerified: true, window: "not_open", guestReads: 0 })
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-12-30T12:00:00+03:00"))
})
afterEach(() => vi.useRealTimers())

const render = async () => renderToStaticMarkup(createElement("div", null, await DashboardPage()))
const CARD = "Coming to the Season Finale? Confirm your email to see your card and entry form."

describe("the dashboard before an address is proven", () => {
  it("keeps the ordinary next step and event, with one card to confirm", async () => {
    const html = await render()
    expect(html).toContain(CARD)
    expect(html).toContain('href="/verify-email?callbackUrl=/dashboard/card"')
    expect(html).toContain("Finish your profile")
    expect(html).toContain("Next event for you")
    expect(html).not.toContain("Confirm your email first")
    expect(html).not.toContain("We do not hold a registration")
    // The guest list is never read, so nothing here can depend on it.
    expect(state.guestReads).toBe(0)
  })

  it("keeps the entry page within reach while entries are open", async () => {
    state.window = "open"
    expect(await render()).toContain(`href="/enter/${cohort}"`)
  })

  it("still puts the confirm step first for a new account that has not verified", async () => {
    state.emailVerified = false
    const html = await render()
    expect(html).toContain("Confirm your email first")
    expect(html).not.toContain(CARD)
  })
})
