import { beforeEach, describe, expect, it, vi } from "vitest"
import { recapDate } from "@/lib/dates"
import { listPublishedRecapCohorts } from "@/lib/impact-lab/public-recap-store"

const db = vi.hoisted(() => ({ runs: vi.fn(), lab: vi.fn(), event: vi.fn() }))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    impactLabMatchRun: { findMany: db.runs },
    impactLabEvent: { findUnique: db.lab },
    event: { findUnique: db.event, findFirst: db.event },
  },
}))

beforeEach(() => {
  db.runs.mockResolvedValue([{ cohort: "health", resultsPublishedAt: new Date("2026-12-07T10:00:00Z") }])
  db.lab.mockResolvedValue({ cohort: "health", name: "Health Lab", publicEventId: "e1", conversationsEventId: null, organisation: { name: "CCK" } })
  db.event.mockReset()
})

describe("a recap's date", () => {
  it("is the day its event ran, in Nairobi", async () => {
    db.event.mockResolvedValue({ date: new Date("2026-11-27T21:00:00Z") })
    expect((await listPublishedRecapCohorts())[0]).toMatchObject({ eventDate: "2026-11-28" })
    expect(recapDate("2026-11-28", "2026-12-07T10:00:00.000Z")).toBe("28 November 2026")
  })

  it("says Published when no event can be found", async () => {
    db.event.mockResolvedValue(null)
    expect((await listPublishedRecapCohorts())[0].eventDate).toBeUndefined()
    expect(recapDate(undefined, "2026-12-07T10:00:00.000Z")).toBe("Published 7 December 2026")
  })
})
