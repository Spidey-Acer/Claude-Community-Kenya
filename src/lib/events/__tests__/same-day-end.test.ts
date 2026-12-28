// A readable same-day end ends the event for visitors. The attending card and
// the guest lookup keep their hours: until the event's day is over.

import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { POST } from "@/app/api/events/[slug]/attending/lookup/route"
import { EventTicket } from "@/components/karibu/kit/EventTicket"
import { findCardEvent } from "@/lib/member/guest-night"
import { getEventBySlug, getLatestPastEvent, getUpcomingEvents } from "@/lib/data"
import { eventEnd, isEventOnNow, isEventPast } from "@/lib/event-dates"
import { eventAction, splitEvents } from "@/lib/events/event-list"
import { seasonProgress } from "@/lib/home/home-data"

const db = vi.hoisted(() => ({ row: {} as Record<string, unknown> }))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    event: {
      findUnique: async () => db.row,
      findMany: async ({ where }: { where?: { date?: { gte?: Date; lt?: Date } } }) => {
        const date = db.row.date as Date
        return (!where?.date?.gte || date >= where.date.gte) && (!where?.date?.lt || date < where.date.lt) ? [db.row] : []
      },
    },
    eventGuest: { findUnique: async () => ({ approvalStatus: "approved" }) },
  },
}))
vi.mock("@/lib/impact-lab/event-store", () => ({ linkedCohortForPublicEvent: async () => null }))
vi.mock("@/lib/rate-limit", () => ({ getRedisClient: () => null, rateLimit: async () => ({ success: true }) }))
vi.mock("@/lib/attending/hmac-email", () => ({
  hmacEmail: () => "hash",
  MAX_EMAIL_LENGTH: 254,
  MissingHmacKeyError: class extends Error {},
}))

const TIME = "4 PM to 7 PM EAT"

beforeEach(() => {
  db.row = {
    id: "e", slug: "meetup", title: "Meetup", date: new Date("2026-12-20"), time: TIME, venue: "Hall", city: "Nairobi",
    type: "MEETUP", status: "REGISTRATION_OPEN", description: "", registrationUrl: "https://example.test/r", lumaUrl: null,
  }
  vi.useFakeTimers({ toFake: ["Date"] })
})
afterEach(() => vi.useRealTimers())

const lookup = async () => {
  const request = new NextRequest("http://localhost/api/events/meetup/attending/lookup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "a@example.test" }),
  })
  return (await POST(request, { params: Promise.resolve({ slug: "meetup" }) })).json()
}

describe("a 4 PM to 7 PM event", () => {
  it.each([
    ["15:59", "register"],
    ["16:00", "on-now"],
    ["18:59", "on-now"],
    ["19:01", "ended"],
  ])("at %s is %s", async (clock, action) => {
    vi.setSystemTime(new Date(`2026-12-20T${clock}:00+03:00`))
    const event = (await getEventBySlug("meetup"))!
    const over = action === "ended"
    expect(eventAction(event)).toBe(action)
    expect(isEventOnNow("2026-12-20", TIME)).toBe(action === "on-now")
    expect((await getUpcomingEvents()).length).toBe(over ? 0 : 1)
    expect((await getLatestPastEvent())?.slug).toBe(over ? "meetup" : undefined)
    expect(splitEvents([event]).past.length).toBe(over ? 1 : 0)
    expect(seasonProgress([event], "2026-12-20").held.length).toBe(over ? 1 : 0)
    expect(renderToStaticMarkup(createElement(EventTicket, { event, href: "/e" })).includes("On now")).toBe(action === "on-now")
    // The card and the lookup are open all day.
    expect(event.cardOpen).toBe(true)
    expect((await findCardEvent())?.slug).toBe("meetup")
    expect(await lookup()).toEqual({ found: true })
  })

  it("closes the card and the lookup when its day is over", async () => {
    vi.setSystemTime(new Date("2026-12-21T00:00:00+03:00"))
    expect((await getEventBySlug("meetup"))!.cardOpen).toBe(false)
    expect(await findCardEvent()).toBeNull()
    expect(await lookup()).toEqual({ found: false })
  })
})

describe("the end a time text gives", () => {
  it.each([
    ["4 PM to 7 PM EAT", "19:00"],
    ["2:00 PM - 7:00 PM", "19:00"],
    ["3:00 PM -6:00 PM", "18:00"],
    ["9 AM to 6 PM EAT", "18:00"],
    ["17:00-23:30", "23:30"],
    ["5-8 pm", "20:00"],
    ["5 PM Sun 20 Dec to 11 PM Sun 20 Dec EAT", "23:00"],
  ])("ends %s at %s", (time, end) => {
    expect(eventEnd("2026-12-20", time)).toEqual(new Date(`2026-12-20T${end}:00+03:00`))
  })

  it.each([
    "4:00 PM", "All evening", "5:00 PM - 6:00 AM", "5:00 PM Saturday to 8:00 AM Sunday", "All night, till 2 AM",
    "5 PM to 10 PM Wed 23 Dec", "4 PM to 19 PM",
  ])("runs to midnight for %j", (time) => {
    vi.setSystemTime(new Date("2026-12-20T23:59:00+03:00"))
    expect(isEventPast("2026-12-20", time)).toBe(false)
    expect(eventEnd("2026-12-20", time)).toEqual(new Date("2026-12-21T00:00:00+03:00"))
  })
})
