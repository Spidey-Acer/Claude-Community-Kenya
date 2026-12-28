// A sold-out event is still an event people are going to: it stays listed, its
// card stays open, and nothing asks anyone to register.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { buildBandCopy } from "@/components/karibu/band-copy"
import { findCardEvent } from "@/lib/member/guest-night"
import { getEventBySlug, getNextEvent, getUpcomingEvents } from "@/lib/data"

const db = vi.hoisted(() => ({ findMany: vi.fn(), findUnique: vi.fn() }))
vi.mock("@/lib/prisma", () => ({
  prisma: { event: { findMany: db.findMany, findUnique: db.findUnique } },
}))

vi.mock("@/lib/impact-lab/event-store", () => ({ linkedCohortForPublicEvent: async () => null }))

const row = (status: string) => ({
  slug: "finale",
  id: "e1",
  title: "Season Finale",
  date: new Date("2026-12-31"),
  time: "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT",
  venue: "Hall",
  city: "Nairobi",
  type: "HACKATHON",
  status,
  description: "",
  lumaUrl: "https://example.test/luma",
  registrationUrl: "https://example.test/register",
})

const serve = (status: string) => {
  db.findMany.mockImplementation(async ({ where }: { where?: { status: { in: string[] } } }) =>
    !where || where.status.in.includes(status) ? [row(status)] : [],
  )
  db.findUnique.mockResolvedValue(row(status))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-12-20T12:00:00+03:00"))
})
afterEach(() => vi.useRealTimers())

describe("a sold-out event", () => {
  beforeEach(() => serve("SOLD_OUT"))

  it("stays upcoming and next, with no registration link", async () => {
    const [event] = await getUpcomingEvents()
    expect(event).toMatchObject({ slug: "finale", status: "sold-out" })
    expect(event.registrationUrl).toBeUndefined()
    expect(event.lumaUrl).toBeUndefined()
    expect((await getNextEvent())?.slug).toBe("finale")
  })

  it("is named sold out by the band, which asks nobody to save a seat", async () => {
    const copy = buildBandCopy({ latestPastEvent: null, teamsSubmitted: null, citiesActive: [], nextEvent: await getNextEvent() })
    expect(copy.text).toContain("Sold out")
    expect(copy.linkText).not.toBe("Save your seat")
  })

  it("keeps its card open", async () => {
    expect((await getEventBySlug("finale"))?.cardOpen).toBe(true)
    expect((await findCardEvent())?.slug).toBe("finale")
  })
})

describe.each(["CANCELLED", "COMPLETED"])("a %s event", (status) => {
  beforeEach(() => serve(status))

  it("has no open card", async () => {
    expect(await getUpcomingEvents()).toEqual([])
    expect((await getEventBySlug("finale"))?.cardOpen ?? false).toBe(false)
    expect(await findCardEvent()).toBeNull()
  })
})
