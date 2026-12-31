import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const db = vi.hoisted(() => ({ session: vi.fn(), wishes: vi.fn(), create: vi.fn() }))
vi.mock("@/lib/prisma", () => ({
  prisma: { eventQuestionSession: { findFirst: db.session }, eventQuestion: { findMany: db.wishes, create: db.create } },
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }), RateLimits: {} }))

import { GET, POST } from "../route"

const post = (body: unknown) =>
  POST(new NextRequest("http://localhost/api/new-year/wishes", { method: "POST", body: JSON.stringify(body) }))

beforeEach(() => {
  vi.clearAllMocks()
  db.session.mockResolvedValue({ id: "s", isOpen: true })
})

describe("GET wishes", () => {
  it("asks for approved wishes only", async () => {
    db.wishes.mockResolvedValue([{ id: "1", body: "Ship more &amp; rest", submitterName: "Asha" }])
    const response = await GET()
    expect(await response.json()).toEqual({ open: true, wishes: [{ id: "1", text: "Ship more & rest", name: "Asha" }] })
    expect(db.wishes.mock.calls[0][0].where.status).toEqual({ in: ["APPROVED", "FEATURED"] })
  })

  it("is closed and empty until an organiser opens it", async () => {
    db.session.mockResolvedValue(null)
    expect(await (await GET()).json()).toEqual({ open: false, wishes: [] })
    expect(db.wishes).not.toHaveBeenCalled()
  })
})

describe("POST wish", () => {
  it("saves a wish for review and never approves it", async () => {
    expect((await post({ text: "Build something Kenya needs", name: "Asha", website: "" })).status).toBe(201)
    const { data } = db.create.mock.calls[0][0]
    expect(data).toMatchObject({ sessionId: "s", body: "Build something Kenya needs", submitterName: "Asha" })
    expect(data.status).toBeUndefined()
  })

  it.each([
    ["too long", { text: "a".repeat(141), name: "Asha" }],
    ["empty once tags are gone", { text: "<b></b>", name: "Asha" }],
    ["no name", { text: "Rest more", name: " " }],
  ])("refuses a wish that is %s", async (_, body) => {
    expect((await post(body)).status).toBe(400)
    expect(db.create).not.toHaveBeenCalled()
  })

  it("strips markup", async () => {
    await post({ text: "Peace <img src=x onerror=alert(1)> for all", name: "Asha" })
    expect(db.create.mock.calls[0][0].data.body).not.toMatch(/[<>]/)
  })

  it("tells a bot it worked and saves nothing", async () => {
    expect((await post({ text: "Buy now", name: "Bot", website: "http://x.example" })).status).toBe(201)
    expect(db.create).not.toHaveBeenCalled()
  })

  it("saves nothing once wishes are closed", async () => {
    db.session.mockResolvedValue({ id: "s", isOpen: false })
    expect((await post({ text: "Rest more", name: "Asha" })).status).toBe(404)
    expect(db.create).not.toHaveBeenCalled()
  })
})
