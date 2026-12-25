import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import DashboardPage from "../page"

const user = vi.hoisted(() => ({ id: "u1", email: "a@example.test", firstName: "A", createdAt: new Date("2026-01-01") }))
vi.mock("@/auth", () => ({ auth: async () => ({ user }) }))
vi.mock("@/lib/prisma", () => {
  const model = { findUnique: async () => user, findMany: async () => [] }
  return { prisma: new Proxy({}, { get: () => model }) }
})
vi.mock("@/lib/data", () => ({
  getBlogPosts: async () => [],
  getUpcomingEvents: async () => [
    { slug: "finale", title: "Season Finale", date: "2026-12-31", time: "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT", city: "Nairobi", venue: "Hall", status: "registration-open" },
  ],
}))
vi.mock("@/lib/showcase/queries", () => ({ getShowcasePosts: async () => ({ items: [], total: 0 }) }))
vi.mock("next/navigation", () => ({ useRouter: () => ({}), redirect: () => {} }))
vi.mock("@/lib/impact-lab/event-store", () => ({ resolveMemberEvents: async () => [], openRegistrationEvent: async () => null, linkedCohortForPublicEvent: async () => null }))
vi.mock("../SignOutButton", () => ({ SignOutButton: () => null }))
vi.mock("../VerifyEmailBanner", () => ({ VerifyEmailBanner: () => null }))
vi.mock("../ProfileEditor", () => ({ ProfileEditor: () => null }))

beforeEach(() => vi.useFakeTimers({ toFake: ["Date"] }))
afterEach(() => vi.useRealTimers())

const render = async (local: string) => {
  vi.setSystemTime(new Date(`${local}:00+03:00`))
  return renderToStaticMarkup(createElement("div", null, await DashboardPage()))
}

describe("the dashboard's next event", () => {
  it("is next before the start", async () => {
    expect(await render("2026-12-31T16:59")).toContain("Next event for you")
  })

  it("says On now during the night", async () => {
    const html = await render("2027-01-01T00:01")
    expect(html).toContain("On now")
    expect(html).not.toContain("Next event for you")
  })
})
