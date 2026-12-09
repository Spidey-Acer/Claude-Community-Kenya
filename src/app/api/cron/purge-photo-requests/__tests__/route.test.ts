// The photo-request purge: fails closed without the cron secret, and its
// where clause deletes only handled photo removal requests older than 90 days.
// The where clause is applied to sample rows in memory, so the test checks
// which rows go, not just the shape of the query.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/prisma", () => ({ prisma: { contactMessage: { deleteMany: vi.fn() } } }))

import { prisma } from "@/lib/prisma"
import { GET } from "../route"
import { PHOTO_REMOVAL_SUBJECT } from "@/lib/photo-removal"
import vercel from "../../../../../../vercel.json"

const NOW = new Date("2026-12-10T04:30:00Z")
const DAY = 24 * 60 * 60 * 1000

interface Row {
  subject: string
  status: "UNREAD" | "READ" | "REPLIED" | "ARCHIVED"
  updatedAt: Date
}

interface Where {
  subject: string
  status: { in: string[] }
  updatedAt: { lt: Date }
}

function cron(authorization?: string) {
  return GET(
    new NextRequest("http://localhost/api/cron/purge-photo-requests", {
      headers: authorization ? { authorization } : {},
    }),
  )
}

/** Applies the route's where clause the way Postgres would. */
function deletes(where: Where, row: Row): boolean {
  return (
    row.subject === where.subject &&
    where.status.in.includes(row.status) &&
    row.updatedAt.getTime() < where.updatedAt.lt.getTime()
  )
}

function daysAgo(days: number): Date {
  return new Date(NOW.getTime() - days * DAY)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  vi.mocked(prisma.contactMessage.deleteMany).mockResolvedValue({ count: 2 } as never)
  vi.stubEnv("CRON_SECRET", "s3cret")
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("purge-photo-requests secret", () => {
  it("returns 500 and deletes nothing when CRON_SECRET is unset", async () => {
    vi.stubEnv("CRON_SECRET", "")
    expect((await cron("Bearer ")).status).toBe(500)
    expect(prisma.contactMessage.deleteMany).not.toHaveBeenCalled()
  })

  it("returns 500 and deletes nothing when CRON_SECRET is only whitespace", async () => {
    vi.stubEnv("CRON_SECRET", "   ")
    expect((await cron("Bearer    ")).status).toBe(500)
    expect(prisma.contactMessage.deleteMany).not.toHaveBeenCalled()
  })

  it("returns 401 and deletes nothing for a missing, wrong or same-length wrong header", async () => {
    expect((await cron()).status).toBe(401)
    expect((await cron("Bearer wrong")).status).toBe(401)
    expect((await cron("Bearer s3creX")).status).toBe(401)
    expect(prisma.contactMessage.deleteMany).not.toHaveBeenCalled()
  })

  it("with the right secret reports a count only", async () => {
    const response = await cron("Bearer s3cret")
    expect(await response.json()).toEqual({ success: true, deleted: 2 })
  })
})

describe("purge-photo-requests retention", () => {
  async function where(): Promise<Where> {
    await cron("Bearer s3cret")
    return vi.mocked(prisma.contactMessage.deleteMany).mock.calls[0][0]!.where as unknown as Where
  }

  it("deletes a handled request 91 days old and keeps one 89 days old", async () => {
    const w = await where()
    expect(deletes(w, { subject: PHOTO_REMOVAL_SUBJECT, status: "REPLIED", updatedAt: daysAgo(91) })).toBe(true)
    expect(deletes(w, { subject: PHOTO_REMOVAL_SUBJECT, status: "ARCHIVED", updatedAt: daysAgo(91) })).toBe(true)
    expect(deletes(w, { subject: PHOTO_REMOVAL_SUBJECT, status: "REPLIED", updatedAt: daysAgo(89) })).toBe(false)
  })

  it("keeps unread and read requests however old", async () => {
    const w = await where()
    expect(deletes(w, { subject: PHOTO_REMOVAL_SUBJECT, status: "UNREAD", updatedAt: daysAgo(400) })).toBe(false)
    expect(deletes(w, { subject: PHOTO_REMOVAL_SUBJECT, status: "READ", updatedAt: daysAgo(400) })).toBe(false)
  })

  it("keeps every other contact message, even handled and old", async () => {
    const w = await where()
    expect(deletes(w, { subject: "Sponsorship question", status: "ARCHIVED", updatedAt: daysAgo(400) })).toBe(false)
    expect(deletes(w, { subject: `${PHOTO_REMOVAL_SUBJECT} (follow-up)`, status: "ARCHIVED", updatedAt: daysAgo(400) })).toBe(false)
  })

  it("filters on exactly subject, status and updatedAt", async () => {
    const w = await where()
    expect(Object.keys(w).sort()).toEqual(["status", "subject", "updatedAt"])
    expect(w.status.in.sort()).toEqual(["ARCHIVED", "REPLIED"])
  })

  it("is scheduled daily in vercel.json", () => {
    expect(vercel.crons).toContainEqual({ path: "/api/cron/purge-photo-requests", schedule: "30 4 * * *" })
  })
})
