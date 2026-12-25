// "Which statuses count as coming up" is written once, in event-dates.

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { POST as demoRequest } from "@/app/api/events/[slug]/demo-request/route"
import { getConversationsPageBySlug } from "@/lib/conversations/queries"
import { COMING_UP_STATUSES, isComingUp } from "@/lib/event-dates"

const db = vi.hoisted(() => ({ findUnique: vi.fn(), findFirst: vi.fn() }))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    event: { findUnique: db.findUnique, findFirst: db.findFirst },
    eventContribution: { findMany: async () => [] },
  },
}))
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }), RateLimits: {} }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))

beforeEach(() => vi.clearAllMocks())

it("counts sold out as coming up", () => {
  expect([...COMING_UP_STATUSES]).toEqual(["UPCOMING", "REGISTRATION_OPEN", "SOLD_OUT"])
  expect(["upcoming", "registration-open", "sold-out"].every(isComingUp)).toBe(true)
  expect(["completed", "ended"].some(isComingUp)).toBe(false)
})

it("takes a demo request for a sold-out event", async () => {
  db.findUnique.mockResolvedValue({ id: "e", status: "SOLD_OUT" })
  const response = await demoRequest(
    new NextRequest("http://localhost/api/events/finale/demo-request", { method: "POST", body: "{}" }),
    { params: Promise.resolve({ slug: "finale" }) },
  )
  // Past the status check: the empty body is what is refused.
  expect((await response.json()).error).not.toMatch(/upcoming events/)
})

it("lets a result banner point at a sold-out Impact Lab", async () => {
  db.findUnique.mockResolvedValue({
    id: "e", slug: "talk", title: "Talk", date: new Date("2026-01-01"), time: "2 PM", venue: "", city: "", status: "COMPLETED", lumaUrl: null,
    conversationsPage: { result: { winner: { title: "t", statement: "s" }, runnersUp: [] }, framingStats: [], tableQuestions: [], seedProblems: [], contributionsOpen: false },
  })
  db.findFirst.mockResolvedValue(null)
  await getConversationsPageBySlug("talk")
  expect(db.findFirst.mock.calls[0][0].where.status).toEqual({ in: [...COMING_UP_STATUSES] })
})

it("has no copied list left", () => {
  const root = join(process.cwd(), "src")
  const copies = (readdirSync(root, { recursive: true }) as string[])
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /\.tsx?$/.test(file) && !/__tests__|^generated\/|^lib\/event-dates\.ts$/.test(file))
    .flatMap((file) =>
      readFileSync(join(root, file), "utf8")
        .split("\n")
        // A list or a chain naming both statuses, without "completed", is a copy.
        .filter((line) => /["']upcoming["']/i.test(line) && /["']registration.open["']/i.test(line) && /\|\||\[\s*["']/.test(line) && !/completed/i.test(line))
        .map((line) => `${file}: ${line.trim()}`),
    )
  expect(copies).toEqual([])
})
