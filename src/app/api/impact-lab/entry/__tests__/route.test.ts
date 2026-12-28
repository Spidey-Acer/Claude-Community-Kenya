// Who may open, take over or save a short entry. The database layer is mocked;
// the codes and the signed cookie are real, since they are what is being tested.

import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const NIGHT = "impact-lab-season-finale-2026-12"
let cookie: string | undefined

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (cookie ? { value: cookie } : undefined) }) }))
vi.mock("@/lib/prisma", () => ({ prisma: {} }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn(async () => ({ success: true })) }))
vi.mock("@/lib/impact-lab/event-store", () => ({ getEventByCohort: vi.fn() }))
vi.mock("@/lib/impact-lab/short-entry", async (original) => ({
  ...(await original<typeof import("@/lib/impact-lab/short-entry")>()),
  loadEntryRun: vi.fn(async () => null),
  loadEntry: vi.fn(),
  findBuilder: vi.fn(async () => null),
  findBuilderById: vi.fn(async () => ({ id: "p1", name: "Test Builder", email: "a@example.com" })),
  createBuilder: vi.fn(async () => "p1"),
  saveEntry: vi.fn(async (_c, _p, _e, answers) => ({ ...answers, updatedAt: "now" })),
}))

import { rateLimit } from "@/lib/rate-limit"
import { editCode, encodeEntrySession, eventCode } from "@/lib/impact-lab/entry-access"
import { getEventByCohort } from "@/lib/impact-lab/event-store"
import { createBuilder, findBuilder, loadEntry, loadEntryRun, saveEntry } from "@/lib/impact-lab/short-entry"
import { GET, POST, PUT } from "../route"

const answers = { projectName: "Diary", story: "a", fix: "b", workflow: "c", works: "d" }
const request = (method: string, body: unknown, cohort = NIGHT) =>
  new NextRequest(`http://localhost/api/impact-lab/entry?cohort=${cohort}`, { method, body: JSON.stringify(body) })
const given = (status: string, entry: unknown = null) => {
  vi.mocked(getEventByCohort).mockResolvedValue({ cohort: NIGHT, status, tracks: [] } as never)
  vi.mocked(loadEntry).mockResolvedValue({ name: "Test Builder", email: "a@example.com", entry } as never)
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv("AUTH_SECRET", "test-secret")
  cookie = undefined
  given("LIVE")
})

describe("signing in", () => {
  const join = () => ({ name: "Test Builder", email: "A@example.com", eventCode: eventCode(NIGHT) })

  it("registers a new builder with the event code and sets a cookie", async () => {
    const response = await PUT(request("PUT", join()))
    expect(response.status).toBe(200)
    expect(createBuilder).toHaveBeenCalledWith(NIGHT, { name: "Test Builder", email: "a@example.com" })
    expect(response.cookies.get("il_entry")?.httpOnly).toBe(true)
  })

  it("refuses a wrong event code without registering anyone", async () => {
    expect((await PUT(request("PUT", { ...join(), eventCode: "000000" }))).status).toBe(401)
    expect(createBuilder).not.toHaveBeenCalled()
  })

  it("does not hand someone's saved entry to whoever knows their email", async () => {
    given("LIVE", answers)
    vi.mocked(findBuilder).mockResolvedValue("p1")
    const response = await PUT(request("PUT", join()))
    expect(response.status).toBe(409)
    expect(response.cookies.get("il_entry")).toBeUndefined()
  })

  it("opens an entry on another phone with its edit code only", async () => {
    vi.mocked(findBuilder).mockResolvedValue("p1")
    const email = "a@example.com"
    expect((await PUT(request("PUT", { email, editCode: "AAAAAA" }))).status).toBe(401)
    expect((await PUT(request("PUT", { email, editCode: editCode(NIGHT, email) }))).status).toBe(200)
  })

  it("stops someone guessing edit codes", async () => {
    vi.mocked(rateLimit).mockResolvedValueOnce({ success: true } as never).mockResolvedValueOnce({ success: false } as never)
    expect((await PUT(request("PUT", { email: "a@example.com", editCode: "AAAAAA" }))).status).toBe(429)
  })
})

describe("saving", () => {
  it("needs the cookie, and saves only that person's entry", async () => {
    expect((await POST(request("POST", answers))).status).toBe(401)
    cookie = encodeEntrySession(NIGHT, "p1")
    expect((await POST(request("POST", answers))).status).toBe(200)
    expect(vi.mocked(saveEntry).mock.calls[0].slice(0, 3)).toEqual([NIGHT, "p1", "a@example.com"])
  })

  it.each(["DRAFT", "CLOSED"])("is refused while the event is %s", async (status) => {
    given(status)
    cookie = encodeEntrySession(NIGHT, "p1")
    expect((await POST(request("POST", answers))).status).toBe(403)
    expect(saveEntry).not.toHaveBeenCalled()
  })

  it("is refused before the opening time, and says when that is", async () => {
    const openAt = new Date(Date.now() + 60_000)
    vi.mocked(loadEntryRun).mockResolvedValue({ id: "r1", openAt, closeAt: null, teams: [] })
    cookie = encodeEntrySession(NIGHT, "p1")
    expect((await POST(request("POST", answers))).status).toBe(403)
    expect((await PUT(request("PUT", { name: "Test Builder", email: "a@example.com", eventCode: eventCode(NIGHT) }))).status).toBe(403)
    expect(saveEntry).not.toHaveBeenCalled()
    expect(createBuilder).not.toHaveBeenCalled()
    const read = await GET(new NextRequest(`http://localhost/api/impact-lab/entry?cohort=${NIGHT}`))
    expect(await read.json()).toMatchObject({ state: "not_open", openAt: openAt.toISOString() })
    vi.mocked(loadEntryRun).mockResolvedValue(null)
  })

  it("names the fields that need work", async () => {
    cookie = encodeEntrySession(NIGHT, "p1")
    const response = await POST(request("POST", { ...answers, story: "" }))
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ fields: { story: "This one needs an answer." } })
  })

  it("does not exist for an event without a short form", async () => {
    expect((await POST(request("POST", answers, "impact-lab-nairobi-2026-07"))).status).toBe(404)
  })
})
