import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { getEventBySlug, getEvents } from "@/lib/data"
import { publicEventRegistration } from "@/lib/event-dates"
import { eventAction } from "../event-list"

const event = vi.hoisted(() => ({ findMany: vi.fn(), findUnique: vi.fn() }))
vi.mock("@/lib/prisma", () => ({ prisma: { event } }))

const open = {
  status: "REGISTRATION_OPEN",
  registrationUrl: "https://example.test/register",
  lumaUrl: "https://example.test/luma",
} as const

describe("public event registration in Nairobi", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // Wednesday 16 December in Kenya, still Tuesday in UTC.
    vi.setSystemTime(new Date("2026-12-15T21:05:00Z"))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("removes stale registration from the listing props and the detail page's offer URL", async () => {
    const rows = ["2026-08-29", "2026-09-02", "2026-10-24"].map((day) => ({
      ...open,
      slug: day,
      date: new Date(day),
      type: "MEETUP",
      title: "Meetup",
      description: "",
      venue: "Hall",
      city: "Nairobi",
      time: "2 PM",
    }))
    event.findMany.mockResolvedValueOnce(rows)
    event.findUnique.mockResolvedValueOnce(rows[0])
    const listing = await getEvents()
    expect(listing.map((item) => item.status)).toEqual(["ended", "ended", "ended"])
    const detail = await getEventBySlug(rows[0].slug)
    expect(detail).toEqual(listing[0])
    expect(detail?.registrationUrl).toBeUndefined()
    expect(detail?.lumaUrl).toBeUndefined()
  })

  it.each(["REGISTRATION_OPEN", "UPCOMING", "SOLD_OUT"] as const)(
    "closes yesterday's %s event without recording a completion or advertising a link",
    (status) => {
      const row = { ...open, status, date: new Date("2026-12-15T23:59:59+03:00") }
      const view = publicEventRegistration(row)
      expect(view).toEqual({ date: "2026-12-15", status: "ended" })
      expect(row.status).toBe(status)
    },
  )

  it.each(["2026-12-16", "2026-12-17"])("keeps registration for %s (today or tomorrow)", (day) => {
    expect(publicEventRegistration({ ...open, date: new Date(`${day}T00:00:00+03:00`) })).toEqual({
      ...open,
      date: day,
      status: "registration-open",
    })
  })

  it("switches off the badge and both links at midnight EAT, including for previously loaded props", () => {
    const row = { ...open, date: new Date("2026-12-15T00:00:00Z") }
    vi.setSystemTime(new Date("2026-12-15T20:59:59.999Z"))
    const loaded = {
      ...publicEventRegistration(row),
      slug: "walk",
      title: "Walk",
      venue: "Park",
      city: "Nairobi",
      time: "Evening",
      type: "conversations" as const,
      description: "",
    }
    expect(eventAction(loaded)).toBe("register")
    vi.advanceTimersByTime(1)
    expect(eventAction(loaded)).toBe("ended")
    expect(publicEventRegistration(row)).toEqual({ date: "2026-12-15", status: "ended" })
  })

  it("keeps confirmed completions distinct from expired registration", () => {
    const date = new Date("2026-11-28T17:00:00+03:00")
    expect(publicEventRegistration({ ...open, date, status: "COMPLETED" })).toEqual({
      date: "2026-11-28", status: "completed",
    })
  })

  it.each(["CANCELLED", "SOLD_OUT", "COMPLETED"] as const)("does not reopen a future %s event", (status) => {
    const view = publicEventRegistration({ ...open, date: new Date("2026-12-17T00:00:00Z"), status })
    expect(view.registrationUrl).toBeUndefined()
    expect(view.lumaUrl).toBeUndefined()
  })
})
