import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Event } from "@/lib/types"
import { eventAction, filterEvents, groupByMonth, splitEvents } from "../event-list"

/** Minimal valid event; each test overrides only what it cares about. */
function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    slug: "event",
    title: "Event",
    date: "2026-12-12",
    time: "10:00",
    venue: "Venue",
    city: "Nairobi",
    type: "meetup",
    status: "upcoming",
    description: "",
    ...overrides,
  }
}

describe("event-list", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // 2026-12-01 09:00 in Nairobi (06:00 UTC)
    vi.setSystemTime(new Date("2026-12-01T06:00:00Z"))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  describe("splitEvents", () => {
    it("returns empty lists for an empty list", () => {
      expect(splitEvents([])).toEqual({ upcoming: [], past: [] })
    })

    it("sorts upcoming soonest first and past newest first", () => {
      const a = makeEvent({ slug: "a", date: "2026-12-20" })
      const b = makeEvent({ slug: "b", date: "2026-12-05" })
      const c = makeEvent({ slug: "c", date: "2026-10-01", status: "completed" })
      const d = makeEvent({ slug: "d", date: "2026-11-15", status: "completed" })
      const { upcoming, past } = splitEvents([a, c, b, d])
      expect(upcoming.map((e) => e.slug)).toEqual(["b", "a"])
      expect(past.map((e) => e.slug)).toEqual(["d", "c"])
    })

    it("puts everything in past when there is no upcoming event", () => {
      const { upcoming, past } = splitEvents([
        makeEvent({ slug: "x", date: "2026-01-01", status: "completed" }),
      ])
      expect(upcoming).toEqual([])
      expect(past).toHaveLength(1)
    })

    it("decides past by date, not by status alone", () => {
      const stale = makeEvent({ date: "2026-11-01", status: "registration-open" })
      expect(splitEvents([stale]).past).toEqual([stale])
    })

    it("treats a completed status as past even with a future date", () => {
      const odd = makeEvent({ date: "2026-12-30", status: "completed" })
      expect(splitEvents([odd]).past).toEqual([odd])
    })

    it("keeps an event dated today in upcoming", () => {
      const today = makeEvent({ date: "2026-12-01" })
      expect(splitEvents([today]).upcoming).toEqual([today])
    })

    it("keeps two invalid dates in past in input order (no NaN comparator)", () => {
      const one = makeEvent({ slug: "one", date: "bad-1" })
      const two = makeEvent({ slug: "two", date: "bad-2" })
      const good = makeEvent({ slug: "good", date: "2026-11-01", status: "completed" })
      const { past } = splitEvents([one, two, good])
      expect(past.map((e) => e.slug)).toEqual(["good", "one", "two"])
    })

    it("keeps an invalid date in past without throwing", () => {
      const bad = makeEvent({ date: "not-a-date" })
      const good = makeEvent({ slug: "good", date: "2026-11-01", status: "completed" })
      const { past } = splitEvents([bad, good])
      expect(past.map((e) => e.slug)).toEqual(["good", "event"])
    })
  })

  describe("groupByMonth", () => {
    it("returns an empty array for no events", () => {
      expect(groupByMonth([])).toEqual([])
    })

    it("groups in order with Nairobi month labels", () => {
      const nov2 = makeEvent({ slug: "n2", date: "2026-11-20" })
      const nov1 = makeEvent({ slug: "n1", date: "2026-11-02" })
      const oct = makeEvent({ slug: "o", date: "2026-10-31" })
      expect(groupByMonth([nov2, nov1, oct])).toEqual([
        { key: "2026-11", label: "November 2026", events: [nov2, nov1] },
        { key: "2026-10", label: "October 2026", events: [oct] },
      ])
    })

    it("puts an invalid date in an Undated group instead of throwing", () => {
      const bad = makeEvent({ date: "nope" })
      expect(groupByMonth([bad])).toEqual([
        { key: "undated", label: "Undated", events: [bad] },
      ])
    })
  })

  describe("filterEvents", () => {
    const nairobi = makeEvent({ slug: "n", city: "Nairobi", type: "meetup" })
    const mombasa = makeEvent({ slug: "m", city: "Mombasa", type: "workshop" })
    const all = [nairobi, mombasa]

    it("matches everything for all/all", () => {
      expect(filterEvents(all, { city: "all", type: "all" })).toEqual(all)
    })

    it("filters by city case-insensitively", () => {
      expect(filterEvents(all, { city: "mombasa", type: "all" })).toEqual([mombasa])
    })

    it("filters by type", () => {
      expect(filterEvents(all, { city: "all", type: "meetup" })).toEqual([nairobi])
    })

    it("combines city and type, and can match nothing", () => {
      expect(filterEvents(all, { city: "Nairobi", type: "workshop" })).toEqual([])
    })
  })

  describe("eventAction", () => {
    it("is register for an upcoming event with a Luma link", () => {
      expect(eventAction(makeEvent({ lumaUrl: "https://luma.com/x" }))).toBe("register")
    })

    it("is register for registration-open with a registration URL", () => {
      const event = makeEvent({ status: "registration-open", registrationUrl: "https://x.test" })
      expect(eventAction(event)).toBe("register")
    })

    it("is none when open but there is no link", () => {
      expect(eventAction(makeEvent({ status: "registration-open" }))).toBe("none")
    })

    it("is sold-out for a future sold-out event", () => {
      expect(eventAction(makeEvent({ status: "sold-out" }))).toBe("sold-out")
    })

    it("is ended when registration-open but the date has passed", () => {
      const event = makeEvent({
        status: "registration-open",
        date: "2026-11-01",
        lumaUrl: "https://luma.com/x",
      })
      expect(eventAction(event)).toBe("ended")
    })

    it("is ended for a past sold-out event", () => {
      expect(eventAction(makeEvent({ status: "sold-out", date: "2026-11-01" }))).toBe("ended")
    })

    it("is ended for a completed event", () => {
      expect(eventAction(makeEvent({ status: "completed" }))).toBe("ended")
    })

    it("stays open for an event today", () => {
      const event = makeEvent({ date: "2026-12-01", lumaUrl: "https://luma.com/x" })
      expect(eventAction(event)).toBe("register")
    })

    it("is ended for an invalid date, matching splitEvents", () => {
      expect(eventAction(makeEvent({ date: "nope", lumaUrl: "https://luma.com/x" }))).toBe("ended")
    })
  })
})
