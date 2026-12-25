import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: vi.fn(), jobRun: { findFirst: vi.fn() } } }))
vi.mock("@/lib/db/applied-migrations", () => ({ readApplied: vi.fn() }))
vi.mock("@/lib/db/migrations", async (original) => ({
  ...(await original<typeof import("@/lib/db/migrations")>()),
  loadLocalMigrations: vi.fn(),
}))

import { prisma } from "@/lib/prisma"
import { readApplied } from "@/lib/db/applied-migrations"
import { loadLocalMigrations } from "@/lib/db/migrations"
import { dueAt, getSiteHealth } from "../site-health"
import vercel from "../../../../vercel.json"

const NOW = new Date("2026-12-25T12:00:00Z")
const TODAY = new Date("2026-12-25T05:40:00Z")
const applied = { name: "1_a", checksum: "c", finishedAt: NOW, rolledBackAt: null }
const jobTable = (finishedAt: Date) => ({ ...applied, name: "20261225070000_job_runs", finishedAt })

type Row = { job: string; startedAt: Date; finishedAt: Date | null; outcome: string | null; counts: unknown; errorClass: string | null; errorMessage: string | null }
const row = (job: string, over: Partial<Row> = {}): Row => ({
  job, startedAt: TODAY, finishedAt: TODAY, outcome: "ok", counts: { deleted: 1 }, errorClass: null, errorMessage: null, ...over,
})
const names = vercel.crons.map((c) => c.path.split("/").pop()!)

function history(rows: Row[]) {
  vi.mocked(prisma.jobRun.findFirst).mockImplementation((async (args: {
    where?: { job?: string; outcome?: string }
    orderBy: { startedAt: "asc" | "desc" }
  }) => {
    const found = rows
      .filter((r) => !args.where?.job || r.job === args.where.job)
      .filter((r) => !args.where?.outcome || r.outcome === args.where.outcome)
      .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
    if (args.orderBy.startedAt === "desc") found.reverse()
    return found[0] ?? null
  }) as never)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "abc123")
  vi.mocked(prisma.$queryRaw).mockResolvedValue([] as never)
  vi.mocked(loadLocalMigrations).mockResolvedValue([{ name: "1_a", checksum: "c", sql: "" }])
  vi.mocked(readApplied).mockResolvedValue([applied])
  history(names.map((n) => row(n)))
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("dueAt", () => {
  it("is the last scheduled hour whose grace has passed", () => {
    expect(dueAt("30 3 * * *", NOW)).toEqual(new Date("2026-12-25T03:00:00Z"))
    expect(dueAt("0 3 * * *", new Date("2026-12-25T03:10:00Z"))).toEqual(new Date("2026-12-24T03:00:00Z"))
  })
  it("understands every schedule in vercel.json", () => {
    for (const { schedule } of vercel.crons) expect(dueAt(schedule, NOW)).not.toBeNull()
    expect(dueAt("*/5 * * * *", NOW)).toBeNull()
  })
})

describe("getSiteHealth", () => {
  it("says well when all is in order", async () => {
    const health = await getSiteHealth({ migrationNames: true })
    expect(health).toMatchObject({ status: "well", reasons: [], version: { commit: "abc123" }, database: { reachable: true }, migrations: { waitingCount: 0, failedCount: 0, waiting: [], failed: [] } })
    expect(health.jobs.map((j) => j.job)).toEqual(names)
    expect(health.jobs[0]).toMatchObject({ late: false, lastSuccess: TODAY.toISOString(), lastRun: { state: "ok", counts: { deleted: 1 } } })
  })

  it("says down when the database does not answer", async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValue(new Error("secret host"))
    const health = await getSiteHealth({ migrationNames: true })
    expect(health.status).toBe("down")
    expect(health.reasons).toEqual(["The database cannot be reached."])
    expect(health.jobs).toEqual([])
    expect(JSON.stringify(health)).not.toContain("secret")
  })

  it("flags waiting migrations", async () => {
    vi.mocked(readApplied).mockResolvedValue([])
    const health = await getSiteHealth({ migrationNames: true })
    expect(health.status).toBe("attention")
    expect(health.reasons).toContain("1 database migration is waiting to be applied.")
    expect(health.migrations?.waiting).toEqual(["1_a"])
  })

  it("flags failed, unfinished and late jobs, keeping the last success", async () => {
    const yesterday = new Date("2026-12-24T03:05:00Z")
    history([
      row(names[0], { outcome: "failed", errorClass: "Error", errorMessage: "x" }),
      row(names[0], { startedAt: yesterday }),
      row(names[1], { outcome: null, finishedAt: null }),
      row(names[2], { startedAt: yesterday }),
      row(names[3]),
    ])
    const health = await getSiteHealth({ migrationNames: true })
    expect(health.status).toBe("attention")
    expect(health.jobs[0]).toMatchObject({ lastRun: { state: "failed" }, lastSuccess: yesterday.toISOString() })
    expect(health.jobs[1].lastRun?.state).toBe("did not finish")
    expect(health.jobs[2].late).toBe(true)
    expect(health.jobs[4]).toMatchObject({ lastRun: null, lastSuccess: null, late: true })
    expect(health.reasons).toHaveLength(4)
  })

  it("shows a job started a few minutes ago as running", async () => {
    history(names.map((n) => row(n, { startedAt: new Date(NOW.getTime() - 60_000), finishedAt: null, outcome: null })))
    expect((await getSiteHealth({ migrationNames: true })).jobs[0].lastRun?.state).toBe("running")
  })

  it("gives a count of migrations, and no names, when names are not allowed", async () => {
    vi.mocked(readApplied).mockResolvedValue([])
    const health = await getSiteHealth({ migrationNames: false })
    expect(health.migrations).toEqual({ waitingCount: 1, failedCount: 0 })
    expect(JSON.stringify(health)).not.toContain("1_a")
  })

  it("stays well, with jobs not run yet, until the first due time passes", async () => {
    history([])
    // The table arrived at 11:00: no job has been due since.
    vi.mocked(readApplied).mockResolvedValue([applied, jobTable(new Date("2026-12-25T11:00:00Z"))])
    const health = await getSiteHealth({ migrationNames: true })
    expect(health).toMatchObject({ status: "well", reasons: [] })
    for (const job of health.jobs) expect(job).toMatchObject({ state: "not run yet", late: false, lastRun: null })
  })

  it("calls a job late once its first due time has passed without a run", async () => {
    history([])
    vi.mocked(readApplied).mockResolvedValue([applied, jobTable(new Date("2026-12-24T12:00:00Z"))])
    const health = await getSiteHealth({ migrationNames: true })
    expect(health.status).toBe("attention")
    expect(health.reasons).toHaveLength(names.length)
  })

  it("says so when the job history cannot be read", async () => {
    vi.mocked(prisma.jobRun.findFirst).mockRejectedValue(new Error("no table"))
    const health = await getSiteHealth({ migrationNames: true })
    expect(health.reasons).toContain("The job history cannot be read.")
  })
})
