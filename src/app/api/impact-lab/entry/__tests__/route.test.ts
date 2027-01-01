// Who may open, take over or save a short entry. The database layer is mocked;
// the codes and the signed cookie are real, since they are what is being tested.

import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const NIGHT = "impact-lab-season-finale-2026-12"
let cookie: string | undefined

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (cookie ? { value: cookie } : undefined) }) }))
const account = vi.hoisted(() => ({ findUnique: vi.fn() }))
vi.mock("@/lib/prisma", () => ({ prisma: { user: account } }))
vi.mock("@/lib/auth-helpers", () => ({ getSessionUserId: vi.fn(async () => null) }))
vi.mock("@/lib/guest/guest-status", () => ({ loadGuestStatus: vi.fn(async () => "not-listed") }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn(async () => ({ success: true })) }))
vi.mock("@/lib/impact-lab/event-store", () => ({ getEventByCohort: vi.fn() }))
vi.mock("@/lib/impact-lab/short-entry", async (original) => ({
  ...(await original<typeof import("@/lib/impact-lab/short-entry")>()),
  loadEntryRun: vi.fn(async () => null),
  loadEntry: vi.fn(),
  findBuilder: vi.fn(async () => null),
  findBuilderById: vi.fn(async () => ({ id: "p1", name: "Test Builder", email: "a@example.com", entryKey: null })),
  createBuilder: vi.fn(async () => "p1"),
  claimBuilder: vi.fn(async () => "key"),
  rotateKey: vi.fn(async () => "key2"),
  renameSoloTeam: vi.fn(async () => {}),
  takeOverBuilder: vi.fn(async () => "key"),
  saveEntry: vi.fn(async (_c, _p, _e, answers) => ({ ...answers, updatedAt: "now" })),
}))

import { getSessionUserId } from "@/lib/auth-helpers"
import { loadGuestStatus } from "@/lib/guest/guest-status"
import { rateLimit } from "@/lib/rate-limit"
import { editCode, encodeEntrySession, eventCode } from "@/lib/impact-lab/entry-access"
import { getEventByCohort } from "@/lib/impact-lab/event-store"
import { claimBuilder, createBuilder, findBuilder, loadEntry, loadEntryRun, renameSoloTeam, saveEntry } from "@/lib/impact-lab/short-entry"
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
  vi.mocked(getSessionUserId).mockResolvedValue(null)
  vi.mocked(loadGuestStatus).mockResolvedValue("not-listed")
  vi.mocked(findBuilder).mockResolvedValue(null)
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
    vi.mocked(claimBuilder).mockResolvedValueOnce(null)
    const response = await PUT(request("PUT", join()))
    expect(response.status).toBe(409)
    expect(response.cookies.get("il_entry")).toBeUndefined()
  })

  it("opens an entry on another phone with its edit code only", async () => {
    vi.mocked(findBuilder).mockResolvedValue("p1")
    const email = "a@example.com"
    expect((await PUT(request("PUT", { email, editCode: "AAAAAA" }))).status).toBe(401)
    expect((await PUT(request("PUT", { email, editCode: editCode(NIGHT, "p1", null) }))).status).toBe(200)
  })

  it("stops someone guessing edit codes", async () => {
    vi.mocked(rateLimit).mockResolvedValueOnce({ success: true } as never).mockResolvedValueOnce({ success: false } as never)
    expect((await PUT(request("PUT", { email: "a@example.com", editCode: "AAAAAA" }))).status).toBe(429)
  })
})

describe("saving", () => {
  it("needs the cookie, and saves only that person's entry", async () => {
    expect((await POST(request("POST", answers))).status).toBe(401)
    cookie = encodeEntrySession(NIGHT, "p1", null)
    expect((await POST(request("POST", answers))).status).toBe(200)
    expect(vi.mocked(saveEntry).mock.calls[0].slice(0, 3)).toEqual([NIGHT, "p1", "a@example.com"])
  })

  it.each(["DRAFT", "CLOSED"])("is refused while the event is %s", async (status) => {
    given(status)
    cookie = encodeEntrySession(NIGHT, "p1", null)
    expect((await POST(request("POST", answers))).status).toBe(403)
    expect(saveEntry).not.toHaveBeenCalled()
  })

  it("is refused before the opening time, and says when that is", async () => {
    const openAt = new Date(Date.now() + 60_000)
    vi.mocked(loadEntryRun).mockResolvedValue({ id: "r1", openAt, closeAt: null, teams: [], winner: null, vote: null })
    cookie = encodeEntrySession(NIGHT, "p1", null)
    expect((await POST(request("POST", answers))).status).toBe(403)
    expect((await PUT(request("PUT", { name: "Test Builder", email: "a@example.com", eventCode: eventCode(NIGHT) }))).status).toBe(403)
    expect(saveEntry).not.toHaveBeenCalled()
    expect(createBuilder).not.toHaveBeenCalled()
    const read = await GET(new NextRequest(`http://localhost/api/impact-lab/entry?cohort=${NIGHT}`))
    expect(await read.json()).toMatchObject({ state: "not_open", openAt: openAt.toISOString() })
    vi.mocked(loadEntryRun).mockResolvedValue(null)
  })

  it("names the fields that need work", async () => {
    cookie = encodeEntrySession(NIGHT, "p1", null)
    const response = await POST(request("POST", { ...answers, story: "" }))
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ fields: { story: "This one needs an answer." } })
  })

  it("does not exist for an event without a short form", async () => {
    expect((await POST(request("POST", answers, "impact-lab-nairobi-2026-07"))).status).toBe(404)
  })
})

describe("a signed-in guest", () => {
  const read = async () => (await GET(new NextRequest(`http://localhost/api/impact-lab/entry?cohort=${NIGHT}`))).json()
  const signedIn = (status: "guest" | "not-listed" | "confirm-email" = "guest") => {
    vi.mocked(getSessionUserId).mockResolvedValue("u1")
    vi.mocked(loadGuestStatus).mockResolvedValue(status)
    account.findUnique.mockResolvedValue({ firstName: "Guest", lastName: "Person", email: "Guest@example.test", active: true, emailConfirmedAt: new Date() })
  }
  beforeEach(() => {
    vi.mocked(getEventByCohort).mockResolvedValue({ cohort: NIGHT, status: "LIVE", publicEventId: "e1" } as never)
  })

  it("finds name and email filled in, with no cookie set", async () => {
    signedIn()
    expect(await read()).toMatchObject({ account: true, mine: { name: "Guest Person", email: "guest@example.test", entry: null } })
    expect(loadGuestStatus).toHaveBeenCalledWith("u1", "e1")
    expect(createBuilder).not.toHaveBeenCalled()
  })

  it("saves with no event code, under the account's own name and email", async () => {
    signedIn()
    const response = await POST(request("POST", { ...answers, email: "other@example.test" }))
    expect(response.status).toBe(200)
    expect(createBuilder).toHaveBeenCalledWith(NIGHT, { name: "Guest Person", email: "guest@example.test" })
    expect(vi.mocked(saveEntry).mock.calls[0][2]).toBe("a@example.com")
  })

  it("opens the entry already saved under their own email", async () => {
    signedIn()
    vi.mocked(findBuilder).mockResolvedValue("p1")
    vi.mocked(loadEntry).mockResolvedValue({ name: "Test Builder", email: "guest@example.test", entry: answers } as never)
    expect(await read()).toMatchObject({ account: true, mine: { entry: answers } })
    expect(findBuilder).toHaveBeenCalledWith(NIGHT, "guest@example.test")
    expect((await POST(request("POST", answers))).status).toBe(200)
    expect(createBuilder).not.toHaveBeenCalled()
  })

  it("registers nobody for an entry that cannot save", async () => {
    signedIn()
    expect((await POST(request("POST", { ...answers, story: "" }))).status).toBe(400)
    expect(createBuilder).not.toHaveBeenCalled()
  })

  it("wins over a cookie this phone holds for another email", async () => {
    signedIn()
    cookie = encodeEntrySession(NIGHT, "p1", null)
    const body = await read()
    expect(body.account).toBe(true)
    expect(body.mine.email).toBe("guest@example.test")
  })

  it.each(["not-listed", "confirm-email"] as const)("treats %s like anyone with no account", async (status) => {
    signedIn(status)
    expect((await read()).mine).toBeNull()
    expect((await POST(request("POST", answers))).status).toBe(401)
    expect(createBuilder).not.toHaveBeenCalled()
  })

  it("keeps the form working when the guest check fails", async () => {
    signedIn()
    vi.mocked(loadGuestStatus).mockRejectedValue(new Error("down"))
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {})
    expect(await read()).toMatchObject({ success: true, mine: null })
    expect((await PUT(request("PUT", { name: "Test Builder", email: "a@example.com", eventCode: eventCode(NIGHT) }))).status).toBe(200)
    quiet.mockRestore()
  })
})

// What the admin field stores for 17:00 on Thursday in Nairobi (see the runs route test).
it("opens at 17:00 Nairobi: refused at 16:59:59, accepted at 17:00:00", async () => {
  const openAt = new Date("2026-12-31T17:00:00+03:00")
  expect(openAt.toISOString()).toBe("2026-12-31T14:00:00.000Z")
  vi.mocked(loadEntryRun).mockResolvedValue({ id: "r1", openAt, closeAt: null, teams: [], winner: null, vote: null })
  vi.useFakeTimers({ toFake: ["Date"] })
  try {
    vi.setSystemTime(new Date("2026-12-31T16:59:59+03:00"))
    cookie = encodeEntrySession(NIGHT, "p1", null)
    expect((await POST(request("POST", answers))).status).toBe(403)
    vi.setSystemTime(new Date("2026-12-31T17:00:00+03:00"))
    expect((await POST(request("POST", answers))).status).toBe(200)
  } finally {
    vi.useRealTimers()
    vi.mocked(loadEntryRun).mockResolvedValue(null)
  }
})

it("after publishing, sends the winner beside a builder's own entry, with no rank or score", async () => {
  const winner = { name: "Other Builder", projectName: "Chama Tracker" }
  vi.mocked(loadEntryRun).mockResolvedValue({ id: "r1", openAt: null, closeAt: new Date(0), teams: [], winner, vote: null })
  given("LIVE", answers)
  cookie = encodeEntrySession(NIGHT, "p1", null)
  const body = await (await GET(new NextRequest(`http://localhost/api/impact-lab/entry?cohort=${NIGHT}`))).json()
  expect(body).toMatchObject({ state: "closed", winner, mine: { entry: answers } })
  expect(JSON.stringify(body)).not.toMatch(/rank|score|average/i)
  vi.mocked(loadEntryRun).mockResolvedValue(null)
})

describe("wrong event codes", () => {
  const join = (code: string) => PUT(request("PUT", { name: "Test Builder", email: "a@example.com", eventCode: code }))
  const counted = () => vi.mocked(rateLimit).mock.calls.filter(([, config]) => config.name === "impact-lab-entry-wrong-code")

  it("are counted on their own, 300 in 10 minutes", async () => {
    expect((await join("000000")).status).toBe(401)
    expect(counted().map(([, c]) => [c.maxRequests, c.windowInSeconds])).toEqual([[300, 600]])
  })

  it("never counts a right code", async () => {
    await join(eventCode(NIGHT))
    expect(counted()).toEqual([])
  })

  it("are turned away once the count is spent", async () => {
    vi.mocked(rateLimit).mockImplementation(async (_r, config) => ({ success: config.name !== "impact-lab-entry-wrong-code" }) as never)
    expect((await join("000000")).status).toBe(429)
    expect((await join(eventCode(NIGHT))).status).toBe(200)
    vi.mocked(rateLimit).mockImplementation(async () => ({ success: true }) as never)
  })
})

it("tells the form which account is signed in, guest or not", async () => {
  vi.mocked(getSessionUserId).mockResolvedValue("u1")
  account.findUnique.mockResolvedValue({ firstName: "Some", lastName: "One", email: "some@example.test", active: true, emailConfirmedAt: new Date() })
  const body = await (await GET(new NextRequest(`http://localhost/api/impact-lab/entry?cohort=${NIGHT}`))).json()
  expect(body.signedInAs).toBe("some@example.test")
})

it("says an account holds the entry, so no edit code is needed", async () => {
  vi.mocked(getSessionUserId).mockResolvedValue("u1")
  account.findUnique.mockResolvedValue({ firstName: "Test", lastName: "Builder", email: "a@example.com", active: true, emailConfirmedAt: new Date() })
  cookie = encodeEntrySession(NIGHT, "p1", null)
  expect((await (await POST(request("POST", answers))).json()).account).toBe(true)
  const joined = await PUT(request("PUT", { name: "Test Builder", email: "a@example.com", eventCode: eventCode(NIGHT) }))
  expect((await joined.json()).account).toBe(true)
})

it("tells someone whose email was opened elsewhere that they can also sign in", async () => {
  cookie = encodeEntrySession(NIGHT, "p1", "an older key")
  const response = await POST(request("POST", answers))
  expect((await response.json()).error).toMatch(/join again, or sign in to your account/)
})

it("says a code works once when it refuses one", async () => {
  vi.mocked(findBuilder).mockResolvedValue("p1")
  const response = await PUT(request("PUT", { email: "a@example.com", editCode: "AAAAAA" }))
  expect((await response.json()).error).toContain("A code works once. Use the newest one, or ask an organiser.")
})

it("tells a reloaded page that its entry was opened on another device", async () => {
  cookie = encodeEntrySession(NIGHT, "p1", "an older key")
  const body = await (await GET(new NextRequest(`http://localhost/api/impact-lab/entry?cohort=${NIGHT}`))).json()
  expect(body).toMatchObject({ mine: null, openedElsewhere: true })
})

it("still answers that the entry was saved when renaming the team fails", async () => {
  vi.mocked(getSessionUserId).mockResolvedValue("u1")
  account.findUnique.mockResolvedValue({ firstName: "Test", lastName: "Builder", email: "a@example.com", active: true, emailConfirmedAt: new Date() })
  vi.mocked(findBuilder).mockResolvedValue("p1")
  vi.mocked(loadEntry).mockResolvedValue({ name: "Test Builder", email: "a@example.com", entry: answers } as never)
  vi.mocked(renameSoloTeam).mockRejectedValueOnce(new Error("lock timeout"))
  const logged = vi.spyOn(console, "error").mockImplementation(() => {})
  const response = await POST(request("POST", answers))
  expect(response.status).toBe(200)
  expect((await response.json()).success).toBe(true)
  expect(logged).toHaveBeenCalled()
  logged.mockRestore()
})

it("does not tell a phone to join again when an entry is already saved", async () => {
  given("LIVE", answers)
  cookie = encodeEntrySession(NIGHT, "p1", "an older key")
  const body = await (await POST(request("POST", answers))).json()
  expect(body.code).toBe("OPENED_ELSEWHERE")
  expect(body.error).toBe(
    "Your entry was opened on another device. What you typed here is still on this phone. Open it with the newest edit code, sign in, or ask an organiser."
  )
})
