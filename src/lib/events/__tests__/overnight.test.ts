import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { buildBandCopy } from "@/components/karibu/band-copy"
import { getLatestPastEvent, getNextEvent, getUpcomingEvents } from "@/lib/data"
import { eventEnd, isEventOnNow, isEventPast } from "@/lib/event-dates"
import { seasonProgress } from "@/lib/home/home-data"
import { eventSummary } from "@/lib/mcp/tools/events"
import { listEvents } from "@/lib/mcp/tools/list-events"
import type { Event } from "@/lib/types"
import { eventAction, splitEvents } from "../event-list"

const db = vi.hoisted(() => ({ findMany: vi.fn() }))
vi.mock("@/lib/prisma", () => ({ prisma: { event: db } }))

const FINALE = "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT"
const HEALTH_LAB = "5 PM Sat 28 Nov to 8 AM Sun 29 Nov EAT"
const nairobi = (local: string) => new Date(`${local}:00+03:00`)
const at = (local: string) => vi.setSystemTime(nairobi(local))

/** The five moments around a night that starts on `day`. */
const night = (day: string, next: string, after: string) =>
  [`${day}T23:59`, `${next}T00:01`, `${next}T07:59`, `${next}T08:00`, `${after}T12:00`]

const event = (date: string, time: string): Event => ({
  slug: "finale",
  title: "Season Finale",
  date,
  time,
  venue: "Hall",
  city: "Nairobi",
  type: "hackathon",
  status: "registration-open",
  description: "",
  lumaUrl: "https://example.test/luma",
})

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  db.findMany.mockReset()
})

describe("eventEnd", () => {
  it.each([
    ["2026-12-31", FINALE, "2027-01-01T08:00"],
    ["2026-11-28", HEALTH_LAB, "2026-11-29T08:00"],
    ["2026-12-30", "8 PM Wed 30 Dec to 12 PM Fri 1 Jan EAT", "2027-01-01T12:00"],
    ["2026-12-31", "10 PM to 12:30 AM 1 Jan", "2027-01-01T00:30"],
  ])("reads the end of %s, %s", (date, time, end) => {
    expect(eventEnd(date, time)).toEqual(nairobi(end))
  })

  it.each([
    ["no text", undefined],
    ["unreadable", "All night, bring snacks"],
    ["no such hour", "5 PM to 18 AM Fri 1 Jan"],
    ["three days later", "5 PM Thu 31 Dec to 8 AM Sun 3 Jan EAT"],
    ["an earlier day", "5 PM to 8 AM Wed 30 Dec"],
  ])("ends with its day for %s", (_name, time) => {
    expect(eventEnd("2026-12-31", time)).toEqual(nairobi("2027-01-01T00:00"))
  })

  it.each([
    ["5 PM to 8 PM EAT", "2026-12-31T20:00"],
    ["5 PM Thu 31 Dec to 11 PM Thu 31 Dec EAT", "2026-12-31T23:00"],
  ])("ends %s on its own day", (time, end) => {
    expect(eventEnd("2026-12-31", time)).toEqual(nairobi(end))
  })

  it("is null for a date that cannot be read", () => {
    expect(eventEnd("soon", FINALE)).toBeNull()
    expect(isEventPast("soon", FINALE)).toBe(false)
  })
})

describe.each([
  ["the Finale, across the year", "2026-12-31", FINALE, night("2026-12-31", "2027-01-01", "2027-01-02")],
  ["the Health Lab", "2026-11-28", HEALTH_LAB, night("2026-11-28", "2026-11-29", "2026-11-30")],
])("%s", (_name, date, time, moments) => {
  it.each(moments.map((moment, i) => [moment, i <= 2, i >= 3] as const))("at %s", (moment, onNow, over) => {
    at(moment)
    expect(isEventOnNow(date, time)).toBe(onNow)
    expect(isEventPast(date, time)).toBe(over)
    const shown = event(date, time)
    expect(eventAction(shown)).toBe(over ? "ended" : onNow ? "on-now" : "register")
    expect(splitEvents([shown]).upcoming).toHaveLength(over ? 0 : 1)
    expect(seasonProgress([shown], moment.slice(0, 10)).ahead).toHaveLength(over ? 0 : 1)
    expect(eventSummary(shown, new Set())).toMatchObject({
      status: over ? "ended" : onNow ? "on-now" : "open",
      registrationOpen: !over && !onNow,
    })
  })
})

describe.each([
  ["a same-day text", "5 PM to 8 PM EAT", 0],
  ["unreadable text", "All night, bring snacks", 1],
])("%s ends on its own day", (_name, time, firstOver) => {
  it.each(night("2026-12-31", "2027-01-01", "2027-01-02").map((moment, i) => [moment, i >= firstOver] as const))("at %s", (moment, over) => {
    at(moment)
    expect(isEventPast("2026-12-31", time)).toBe(over)
    expect(isEventOnNow("2026-12-31", time)).toBe(false)
  })
})

it("never calls a completed event on now", () => {
  at("2027-01-01T00:01")
  expect(eventAction({ ...event("2026-12-31", FINALE), status: "completed" })).toBe("ended")
})

describe("database reads through the night", () => {
  const row = (slug: string, date: string, time: string) => ({
    ...event(date, time),
    slug,
    type: "HACKATHON",
    status: "REGISTRATION_OPEN",
    date: new Date(date),
    registrationUrl: "https://example.test/register",
  })
  const finale = row("finale", "2026-12-31", FINALE)
  const meetup = row("meetup", "2026-12-31", "2 PM")
  const later = row("later", "2027-01-09", "2 PM")
  type Query = { where?: { status?: unknown; date?: { gte?: Date; lt?: Date } }; orderBy?: { date: string } }
  const serve = (rows: ReturnType<typeof row>[]) =>
    db.findMany.mockImplementation(async ({ where, orderBy }: Query = {}) => {
      const found = where?.status === "CANCELLED" ? [] : rows.filter(
        (r) => (!where?.date?.gte || r.date >= where.date.gte) && (!where?.date?.lt || r.date < where.date.lt),
      )
      return orderBy?.date === "desc" ? found.reverse() : found
    })

  beforeEach(() => {
    serve([meetup, finale, later])
  })

  it("keeps last night's event next, without its registration links", async () => {
    at("2027-01-01T00:01")
    const upcoming = await getUpcomingEvents()
    expect(upcoming.map((e) => e.slug)).toEqual(["finale", "later"])
    expect(upcoming[0].registrationUrl).toBeUndefined()
    expect(upcoming[0].lumaUrl).toBeUndefined()
    expect((await getNextEvent())?.slug).toBe("finale")
    expect((await getLatestPastEvent())?.slug).toBe("meetup")
    const listed = await listEvents.run({ when: "upcoming", limit: 20 })
    expect(listed).toMatchObject({ events: [{ slug: "finale", status: "on-now", registrationOpen: false }, { slug: "later" }] })
    expect(listEvents.description).toContain("on-now")
  })

  it("lets it go at its end", async () => {
    at("2027-01-01T08:00")
    expect((await getNextEvent())?.slug).toBe("later")
    expect((await getLatestPastEvent())?.slug).toBe("finale")
  })

  it("still finds an event two days after its date", async () => {
    serve([row("long", "2026-12-30", "8 PM to 12 PM Fri 1 Jan")])
    at("2027-01-01T11:00")
    expect((await getNextEvent())?.slug).toBe("long")
  })
})

describe("the band", () => {
  const input = { latestPastEvent: null, teamsSubmitted: null, citiesActive: [] }
  it("says On now instead of asking to save a seat", () => {
    at("2027-01-01T00:01")
    const copy = buildBandCopy({ ...input, nextEvent: event("2026-12-31", FINALE) })
    expect(copy.text).toMatch(/^On now: /)
    expect(copy.linkText).not.toBe("Save your seat")
  })
  it("is unchanged before the start", () => {
    at("2026-12-31T16:59")
    expect(buildBandCopy({ ...input, nextEvent: event("2026-12-31", FINALE) }).linkText).toBe("Save your seat")
  })
})

describe("the band during the night", () => {
  it("puts the event that is on before the one that finished that afternoon", () => {
    at("2027-01-01T00:01")
    const copy = buildBandCopy({
      latestPastEvent: { slug: "meetup", title: "Afternoon meetup", date: "2026-12-31" },
      teamsSubmitted: null,
      citiesActive: [],
      nextEvent: event("2026-12-31", FINALE),
    })
    expect(copy.text).toMatch(/^On now: /)
  })
})
