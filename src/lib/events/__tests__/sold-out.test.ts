// A sold-out event is still an event people are going to: it stays listed, its
// card and guest lookup keep working, and nothing asks anyone to register.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { POST } from "@/app/api/events/[slug]/attending/lookup/route"
import AttendingPage from "@/app/events/[slug]/attending/page"
import { buildBandCopy } from "@/components/karibu/band-copy"
import { getNextEvent, getUpcomingEvents } from "@/lib/data"

const db = vi.hoisted(() => ({ findMany: vi.fn(), findUnique: vi.fn(), guest: vi.fn() }))
vi.mock("@/lib/prisma", () => ({
  prisma: { event: { findMany: db.findMany, findUnique: db.findUnique }, eventGuest: { findUnique: db.guest } },
}))
vi.mock("@/lib/rate-limit", () => ({ getRedisClient: () => null, rateLimit: async () => ({ success: true }) }))
vi.mock("@/lib/attending/hmac-email", () => ({
  hmacEmail: () => "hash",
  MAX_EMAIL_LENGTH: 254,
  MissingHmacKeyError: class extends Error {},
}))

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
  db.findMany.mockImplementation(async ({ where }: { where: { status: { in: string[] } } }) =>
    where.status.in.includes(status) ? [row(status)] : [],
  )
  db.findUnique.mockResolvedValue(row(status))
  db.guest.mockResolvedValue({ approvalStatus: "approved" })
}

const lookup = async () => {
  const request = new NextRequest("http://localhost/api/events/finale/attending/lookup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "a@example.test" }),
  })
  return (await POST(request, { params: Promise.resolve({ slug: "finale" }) })).json()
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

  it("keeps its attending page", async () => {
    await expect(AttendingPage({ params: Promise.resolve({ slug: "finale" }) })).resolves.toBeTruthy()
  })

  it("keeps its guest lookup", async () => {
    expect(await lookup()).toEqual({ found: true })
  })
})

describe.each(["CANCELLED", "COMPLETED"])("a %s event", (status) => {
  beforeEach(() => serve(status))

  it("has no attending page and no guest lookup", async () => {
    expect(await getUpcomingEvents()).toEqual([])
    await expect(AttendingPage({ params: Promise.resolve({ slug: "finale" }) })).rejects.toThrow()
    expect(await lookup()).toEqual({ found: false })
  })
})
