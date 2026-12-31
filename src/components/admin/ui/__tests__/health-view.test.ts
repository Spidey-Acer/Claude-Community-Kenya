import { describe, expect, it } from "vitest"
import type { JobHealth, SiteHealth } from "@/lib/ops/site-health"
import { healthView } from "../health-view"

const job = (over: Partial<JobHealth> = {}): JobHealth => ({ job: "gallery-bundles", schedule: "30 3 * * *", state: "not run yet", late: false, lastRun: null, lastSuccess: null, ...over })
const site = (over: Partial<SiteHealth> = {}): SiteHealth => ({
  status: "well", reasons: [], version: { commit: "abcdef1234" }, database: { reachable: true, latencyMs: 12 },
  migrations: { waitingCount: 0, failedCount: 0 }, jobs: [job()], ...over,
})
const ran = (state: "ok" | "failed", late = false) =>
  job({ state, late, lastRun: { startedAt: "2026-12-27T03:30:00Z", finishedAt: "2026-12-27T03:30:02.500Z", state, counts: {}, errorClass: state === "failed" ? "PrismaClientKnownRequestError P2002" : null, errorMessage: "secret detail" } })

describe("site health view", () => {
  it("says so while no run is recorded", () => {
    const view = healthView(site())
    expect(view.note).toBe("No run recorded yet. The first is due tonight.")
    expect(view.jobs[0]).toMatchObject({ lamp: "none", word: "Not run yet" })
    expect(view.checks.map((c) => c.word)).toEqual(["Fine", "Fine", "Fine"])
  })

  it("gives a run its time, result and length", () => {
    const view = healthView(site({ jobs: [ran("ok"), job()] }))
    expect(view.note).toBeNull()
    expect(view.jobs[0]).toMatchObject({ lamp: "fine", word: "Fine", result: "ok", length: "2.5 s", share: 1 })
    expect(view.jobs[0].last).toContain("06:30")
  })

  it("lights a failed run red with the error class only", () => {
    const view = healthView(site({ jobs: [ran("failed")] }))
    expect(view.jobs[0]).toMatchObject({ lamp: "down", word: "Down", result: "failed: PrismaClientKnownRequestError P2002" })
    expect(JSON.stringify(view)).not.toContain("secret detail")
    expect(view.checks[2]).toMatchObject({ lamp: "down", detail: "1 of 1 need a look." })
  })

  it("lights a late job orange", () => {
    expect(healthView(site({ jobs: [ran("ok", true)] })).jobs[0]).toMatchObject({ lamp: "look", word: "Look at it" })
  })

  it("does not fail on an unreadable history, unread migrations or no database", () => {
    const blind = healthView(site({ jobs: [], migrations: null }))
    expect(blind.checks[1]).toMatchObject({ lamp: "look", detail: "Their status cannot be read." })
    expect(blind.checks[2]).toMatchObject({ lamp: "look", detail: "The job history cannot be read." })
    const down = healthView(site({ database: { reachable: false, latencyMs: null }, migrations: null, jobs: [] }))
    expect(down.checks).toEqual([{ name: "Database", lamp: "down", word: "Down", detail: "It cannot be reached." }])
  })
})
