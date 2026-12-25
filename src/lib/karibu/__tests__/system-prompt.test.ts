import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const db = vi.hoisted(() => ({ events: vi.fn() }))
vi.mock("@/lib/prisma", () => ({
  prisma: { event: { findMany: db.events }, blogPost: { findMany: vi.fn(async () => []) } },
}))
vi.mock("@/lib/social-links", () => ({ getSocialLinks: vi.fn(async () => ({})) }))

const finale = {
  slug: "finale",
  title: "Season Finale",
  date: new Date("2026-12-31"),
  time: "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT",
  venue: "Hall",
  city: "Nairobi",
  type: "HACKATHON",
  status: "REGISTRATION_OPEN",
  description: "",
  audiences: [],
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.resetModules()
  db.events.mockImplementation(async ({ where }: { where: { date?: { gte?: Date } } }) =>
    [finale].filter((row) => !where.date?.gte || row.date >= where.date.gte),
  )
})
afterEach(() => vi.useRealTimers())

const prompt = async (local: string) => {
  vi.setSystemTime(new Date(`${local}:00+03:00`))
  return (await import("../system-prompt")).buildKaribuPrompt()
}

describe("the onboarding prompt", () => {
  it("knows of today's event", async () => {
    const text = await prompt("2026-12-31T15:00")
    expect(text).toContain('"Season Finale"')
    expect(text).toContain("2026-12-31")
    expect(text).not.toContain("on now")
  })

  it("says on now during the night", async () => {
    expect(await prompt("2027-01-01T02:00")).toMatch(/"Season Finale".*on now/)
  })
})

describe("a sold-out event in the onboarding prompt", () => {
  it("is said to be sold out", async () => {
    db.events.mockResolvedValue([{ ...finale, status: "SOLD_OUT" }])
    expect(await prompt("2026-12-20T12:00")).toMatch(/"Season Finale".*sold out/)
  })
})
