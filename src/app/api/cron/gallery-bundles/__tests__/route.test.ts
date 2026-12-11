// The nightly album-zip sweep.
//
// Auth goes through the shared rejectUnlessCron guard: no CRON_SECRET (or one
// of only spaces) is a 500, a missing or wrong header a 401, and nothing is
// read or built either way.
//
// A failing album is logged and skipped, so one broken album that sorts first
// cannot block every later run. The sweep still builds at most ONE album per
// run, to stay inside maxDuration.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/prisma", () => ({ prisma: { event: { findMany: vi.fn() } } }))
vi.mock("@/lib/gallery/bundle", () => ({
  isBundleStale: vi.fn(async () => true),
  buildEventBundle: vi.fn(),
}))

import { prisma } from "@/lib/prisma"
import { buildEventBundle } from "@/lib/gallery/bundle"
import { GET } from "../route"

const ALBUMS = [
  { id: "e1", slug: "broken-album", bundleGeneratedAt: null },
  { id: "e2", slug: "nairobi-meetup", bundleGeneratedAt: null },
  { id: "e3", slug: "mombasa-build-day", bundleGeneratedAt: null },
]

function cron(authorization?: string) {
  return GET(
    new NextRequest("http://localhost/api/cron/gallery-bundles", {
      headers: authorization ? { authorization } : {},
    }),
  )
}

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "s3cret")
  vi.mocked(prisma.event.findMany).mockResolvedValue(ALBUMS as never)
  vi.spyOn(console, "error").mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe("gallery-bundles auth", () => {
  it("returns 500 and reads nothing when CRON_SECRET is unset or only spaces", async () => {
    vi.stubEnv("CRON_SECRET", "")
    expect((await cron("Bearer ")).status).toBe(500)
    vi.stubEnv("CRON_SECRET", "   ")
    expect((await cron("Bearer    ")).status).toBe(500)
    expect(prisma.event.findMany).not.toHaveBeenCalled()
  })

  it("returns 401 and reads nothing for a missing or wrong header", async () => {
    expect((await cron()).status).toBe(401)
    expect((await cron("Bearer wrong")).status).toBe(401)
    expect((await cron("Bearer s3creX")).status).toBe(401)
    expect(prisma.event.findMany).not.toHaveBeenCalled()
  })
})

describe("gallery-bundles sweep", () => {
  it("skips a failing first album, builds the next, and builds exactly one", async () => {
    vi.mocked(buildEventBundle).mockImplementation(async (slug: string) => {
      if (slug === "broken-album") throw new Error("storage timeout")
      return { photos: 12 } as never
    })

    const res = await cron("Bearer s3cret")
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json.success).toBe(true)
    expect(json.data.rebuilt).toBe("nairobi-meetup")
    expect(vi.mocked(buildEventBundle).mock.calls.map(([slug]) => slug)).toEqual([
      "broken-album",
      "nairobi-meetup",
    ])
    expect(console.error).toHaveBeenCalled()
  })

  it("reports failure when every stale album fails", async () => {
    vi.mocked(buildEventBundle).mockRejectedValue(new Error("storage timeout"))

    const res = await cron("Bearer s3cret")
    const json = await res.json()

    expect(res.status).toBe(500)
    expect(json.success).toBe(false)
    expect(buildEventBundle).toHaveBeenCalledTimes(3)
  })
})
