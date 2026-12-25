// Holds what the event routes save, audit and refresh. Real rbac, CSRF,
// sanitising, slugs and audit writer; only the session and database are mocked.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const db = vi.hoisted(() => ({
  event: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  auditLog: { create: vi.fn() },
}))

vi.mock("@/auth", () => ({
  auth: async () => ({ user: { id: "u1", name: "Staff", email: "staff@example.org", role: "ADMIN" } }),
}))
vi.mock("next/headers", () => ({ headers: async () => new Headers() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock("@/lib/prisma", () => ({ prisma: db }))

import { revalidatePath, revalidateTag } from "next/cache"
import { generateCsrfToken } from "@/lib/csrf"
import { POST } from "../route"
import { DELETE, PATCH } from "../[id]/route"

const context = { params: Promise.resolve({ id: "evt-1" }) }

function request(method: string, body?: unknown) {
  return new NextRequest("http://localhost/api/admin/events", {
    method,
    headers: { "content-type": "application/json", "x-csrf-token": generateCsrfToken(), "user-agent": "vitest" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  })
}

const event = {
  title: "  <b>Claude</b>   Meetup & Demos ",
  description: "  An <i>evening</i>   of demos  ",
  fullDescription: "Line one\r\n\r\n\r\n\r\n<em>Line two</em>",
  date: "2027-01-05T15:00:00.000Z",
  time: " 6 PM ",
  venue: "<span>Hub</span>",
  city: " Nairobi ",
  type: "MEETUP",
  status: "UPCOMING",
  lumaUrl: "https://luma.com/abc",
  host: "",
  highlights: [" <b>Demo</b> "],
  agenda: ["<b>Talk</b>"],
  unknown: "dropped",
}

const audit = () => db.auditLog.create.mock.calls[0][0].data

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ now: new Date("2026-12-25T00:00:00.000Z") })
  db.event.create.mockImplementation(async ({ data }) => ({ id: "evt-1", ...data }))
  db.event.update.mockImplementation(async ({ data }) => ({ id: "evt-1", ...data }))
  db.event.findUnique.mockResolvedValue({ id: "evt-1", title: "Old title" })
  db.auditLog.create.mockResolvedValue({})
})
afterEach(() => {
  vi.useRealTimers()
  expect(revalidatePath).not.toHaveBeenCalled()
  expect(revalidateTag).not.toHaveBeenCalled()
})

describe("create", () => {
  it("saves the cleaned values with a slug, and audits the cleaned title", async () => {
    const response = await POST(request("POST", event))
    expect(response.status).toBe(201)
    const { data } = db.event.create.mock.calls[0][0]
    expect(data).toEqual({
      title: "Claude Meetup & Demos",
      description: "An evening of demos",
      fullDescription: "Line one\n\nLine two",
      date: new Date(event.date),
      time: "6 PM",
      venue: "Hub",
      city: "Nairobi",
      type: "MEETUP",
      status: "UPCOMING",
      lumaUrl: "https://luma.com/abc",
      host: undefined,
      highlights: ["Demo"],
      agenda: ["Talk"],
      featured: false,
      slug: `claude-meetup-demos-${Date.now().toString(36)}`,
    })
    expect(await response.json()).toMatchObject({ success: true, data: { id: "evt-1" } })
    expect(audit()).toMatchObject({
      userId: "u1", userName: "Staff", userEmail: "staff@example.org",
      action: "CREATE", entity: "Event", entityId: "evt-1",
      changes: { title: "Claude Meetup & Demos" }, userAgent: "vitest",
    })
  })

  it("answers 201 when the audit write fails", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {})
    db.auditLog.create.mockRejectedValueOnce(new Error("down"))
    expect((await POST(request("POST", event))).status).toBe(201)
  })

  it.each([["not json", "Invalid request body"], [{}, "Validation failed"]])("refuses %j", async (body, error) => {
    const response = await POST(request("POST", body))
    expect(response.status).toBe(400)
    expect((await response.json()).error).toBe(error)
    expect(db.event.create).not.toHaveBeenCalled()
  })
})

describe("update", () => {
  it("cleans text, leaves highlights and agenda as sent, keeps the slug", async () => {
    const response = await PATCH(
      request("PATCH", { title: " <b>New</b>  name ", highlights: [" <b>x</b> "], posterUrl: null, date: event.date }),
      context,
    )
    expect(response.status).toBe(200)
    expect(db.event.update).toHaveBeenCalledWith({
      where: { id: "evt-1" },
      data: { title: "New name", highlights: [" <b>x</b> "], posterUrl: null, date: new Date(event.date) },
    })
    expect(audit()).toMatchObject({ action: "UPDATE", entity: "Event", entityId: "evt-1" })
    expect(audit().changes).toEqual({
      title: { old: "Old title", new: "New name" },
      highlights: { old: null, new: [" <b>x</b> "] },
      date: { old: null, new: event.date },
    })
  })

  it("audits only what changed, and cuts long text with its full length noted", async () => {
    db.event.findUnique.mockResolvedValueOnce({
      id: "evt-1", title: "Same", date: new Date(event.date), agenda: ["Talk"], fullDescription: "a".repeat(2500),
    })
    const fullDescription = "b".repeat(1999) + "\u{1F600}" + "c".repeat(100)
    await PATCH(request("PATCH", { title: "Same", date: event.date, agenda: ["Talk"], fullDescription }), context)
    expect(audit().changes).toEqual({
      fullDescription: {
        old: { text: "a".repeat(2000), length: 2500 },
        // Cut one short rather than splitting the emoji.
        new: { text: "b".repeat(1999), length: fullDescription.length },
      },
    })
  })

  it("saves and audits well-formed text, nested values included", async () => {
    db.event.findUnique.mockResolvedValueOnce({ id: "evt-1", title: "Old \uD800", agenda: ["\uDC00"] })
    await PATCH(request("PATCH", { title: "New \uD800 name", agenda: ["a\uD800", "\u{1F600}"] }), context)
    const expected = { title: "New \uFFFD name", agenda: ["a\uFFFD", "\u{1F600}"] }
    expect(db.event.update.mock.calls[0][0].data).toEqual(expected)
    expect(audit().changes).toEqual({
      title: { old: "Old \uFFFD", new: expected.title },
      agenda: { old: ["\uFFFD"], new: expected.agenda },
    })
  })

  it("audits a deleted event's title well formed", async () => {
    db.event.findUnique.mockResolvedValueOnce({ id: "evt-1", title: "Old \uD800" })
    await DELETE(request("DELETE"), context)
    expect(audit().changes).toEqual({ title: "Old \uFFFD" })
  })

  it("leaves changes out when nothing changed", async () => {
    db.event.findUnique.mockResolvedValueOnce({ id: "evt-1", title: "Same" })
    await PATCH(request("PATCH", { title: "Same" }), context)
    expect(audit().changes).toBeUndefined()
  })

  it.each([
    ["title", "<b></b><i></i>"],
    ["title", "<em>ab</em>"],
    ["description", "<p></p><br/><br/>"],
  ])("refuses a %s that cleans down too short: %s", async (field, value) => {
    for (const response of [
      await PATCH(request("PATCH", { [field]: value }), context),
      await POST(request("POST", { ...event, [field]: value })),
    ]) {
      expect(response.status).toBe(400)
      const body = await response.json()
      expect(body.error).toBe("Validation failed")
      expect(body.details).toMatchObject([{ code: "too_small", path: [field] }])
    }
    expect(db.event.update).not.toHaveBeenCalled()
    expect(db.event.create).not.toHaveBeenCalled()
  })

  it("answers 404 for an unknown event", async () => {
    db.event.findUnique.mockResolvedValueOnce(null)
    const response = await PATCH(request("PATCH", { featured: true }), context)
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ success: false, error: "Not found" })
    expect(db.event.update).not.toHaveBeenCalled()
  })
})

describe("delete", () => {
  it("deletes the row once, leaving linked rows to the database, and audits the old title", async () => {
    const response = await DELETE(request("DELETE"), context)
    expect(await response.json()).toEqual({ success: true, message: "Event deleted" })
    expect(db.event.delete).toHaveBeenCalledExactlyOnceWith({ where: { id: "evt-1" } })
    expect(audit()).toMatchObject({ action: "DELETE", entity: "Event", entityId: "evt-1", changes: { title: "Old title" } })
  })

  it("answers 404 for an unknown event", async () => {
    db.event.findUnique.mockResolvedValueOnce(null)
    expect((await DELETE(request("DELETE"), context)).status).toBe(404)
    expect(db.event.delete).not.toHaveBeenCalled()
    expect(db.auditLog.create).not.toHaveBeenCalled()
  })
})
