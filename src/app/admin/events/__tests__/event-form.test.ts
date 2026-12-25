import { describe, expect, it } from "vitest"
import { cleanEventUpdate } from "@/lib/admin/events"
import { overnightWarning, toBody, toForm, validateEvent, type EventRecord } from "../event-form"

const stored: EventRecord = {
  id: "e1", title: "Sample meetup", description: "A made-up evening of demos", fullDescription: "Long text",
  date: "2027-01-05T15:00:00.000Z", time: "6 PM", venue: "Hub", city: "Nairobi", type: "MEETUP", status: "UPCOMING",
  host: "Someone", partnerOrg: "Venue org", registrationUrl: "https://example.org/r", lumaUrl: "https://luma.com/abc",
  posterUrl: "https://example.org/p.png", featured: false, attendeeCount: 40, capacity: 80,
  highlights: [], agenda: [], audiences: [], intents: [],
}

describe("event date on save", () => {
  it("leaves the stored instant alone when the day is unchanged", () => {
    expect(toBody(toForm(stored), stored).date).toBeUndefined()
  })
  it("keeps the time of day when the day changes", () => {
    expect(toBody({ ...toForm(stored), date: "2027-01-08" }, stored).date).toBe("2027-01-08T15:00:00.000Z")
  })
  it("shows the Nairobi day of a Nairobi midnight", () => {
    expect(toForm({ ...stored, date: "2027-01-04T21:00:00.000Z" }).date).toBe("2027-01-05")
  })
})

describe("cleared event fields", () => {
  const cleared = { ...toForm(stored), fullDescription: "", host: "", partnerOrg: "", registrationUrl: "", lumaUrl: "", posterUrl: "", attendeeCount: "", capacity: "" }
  it("reach the database as null", () => {
    const parsed = cleanEventUpdate(JSON.parse(JSON.stringify(toBody(cleared, stored))))
    expect(parsed.success).toBe(true)
    expect(parsed.data).toMatchObject({ fullDescription: null, host: null, partnerOrg: null, registrationUrl: null, lumaUrl: null, posterUrl: null, attendeeCount: null, capacity: null })
  })
  it("are cleared by an empty string too, and a field left out stays out", () => {
    const parsed = cleanEventUpdate({ host: "", lumaUrl: "" })
    expect(parsed.data).toEqual({ host: null, lumaUrl: null })
  })
  it("are left out of a new event", () => {
    const body = JSON.parse(JSON.stringify(toBody({ ...cleared, date: "2027-01-05" })))
    expect(body).not.toHaveProperty("host")
    expect(body).not.toHaveProperty("capacity")
    expect(body.date).toBe("2027-01-05T00:00:00.000Z")
  })
})

describe("overnight time text", () => {
  it("warns when the site would end it at midnight", () => {
    expect(overnightWarning("2026-12-31", "8 PM - 6 AM")).toContain("Fri 1 Jan")
    expect(overnightWarning("2026-12-31", "18:00 - 02:00")).not.toBeNull()
  })
  it("is quiet for a named later end, a same-day range and an end at midnight", () => {
    expect(overnightWarning("2026-12-31", "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT")).toBeNull()
    expect(overnightWarning("2026-12-31", "2:00 PM - 5:00 PM")).toBeNull()
    expect(overnightWarning("2026-12-31", "6 PM - 12 AM")).toBeNull()
  })
})

describe("event validation", () => {
  it("names each field that would be refused", () => {
    expect(Object.keys(validateEvent({ ...toForm(), lumaUrl: "luma.com" })).sort()).toEqual(["city", "date", "description", "lumaUrl", "time", "title", "venue"])
  })
})
