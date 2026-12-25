/**
 * Read only: is the site well? Running version, database, waiting migrations
 * and the last run of each scheduled job in vercel.json.
 */
import { prisma } from "@/lib/prisma"
import { readApplied } from "@/lib/db/applied-migrations"
import { loadLocalMigrations, migrationStatus } from "@/lib/db/migrations"
import vercel from "../../../vercel.json"

/** How long after its scheduled time a job may still start before it counts as late. */
const LATE_GRACE_MS = 90 * 60 * 1000
const UNFINISHED_AFTER_MS = 15 * 60 * 1000
const DATABASE_TIMEOUT_MS = 5000
/** The migration that created `job_runs`: recording cannot be older than it. */
const JOB_RUNS_MIGRATION = "20261225070000_job_runs"

export type RunState = "ok" | "failed" | "skipped" | "running" | "did not finish"

export interface JobHealth {
  job: string
  schedule: string
  state: RunState | "not run yet"
  late: boolean
  lastRun: {
    startedAt: string
    finishedAt: string | null
    state: RunState
    counts: unknown
    errorClass: string | null
    errorMessage: string | null
  } | null
  lastSuccess: string | null
}

export interface SiteHealth {
  status: "well" | "attention" | "down"
  reasons: string[]
  version: { commit: string | null }
  database: { reachable: boolean; latencyMs: number | null }
  /** The names are present only when the caller may see them. */
  migrations: { waitingCount: number; failedCount: number; waiting?: string[]; failed?: string[] } | null
  jobs: JobHealth[]
}

/**
 * For a daily "M H * * *" schedule, the start of the latest scheduled hour
 * whose grace period has passed; null for any other shape. The start of the
 * hour, because Vercel may fire a daily job at any point within it.
 */
export function dueAt(schedule: string, now: Date): Date | null {
  const match = /^(\d{1,2}) (\d{1,2}) \* \* \*$/.exec(schedule)
  if (!match) return null
  const [minute, hour] = [Number(match[1]), Number(match[2])]
  const due = new Date(now)
  due.setUTCHours(hour, minute, 0, 0)
  while (due.getTime() + LATE_GRACE_MS > now.getTime()) due.setUTCDate(due.getUTCDate() - 1)
  due.setUTCMinutes(0)
  return due
}

async function pingDatabase(): Promise<SiteHealth["database"]> {
  const started = Date.now()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), DATABASE_TIMEOUT_MS)
      }),
    ])
    return { reachable: true, latencyMs: Date.now() - started }
  } catch {
    return { reachable: false, latencyMs: null }
  } finally {
    clearTimeout(timer)
  }
}

async function readMigrations() {
  try {
    const [applied, local] = await Promise.all([readApplied(), loadLocalMigrations(process.cwd())])
    if (applied === null) return null
    const { pending, failed } = migrationStatus(applied, local)
    const jobRuns = applied.find((a) => a.name === JOB_RUNS_MIGRATION && !a.rolledBackAt)
    return { waiting: pending, failed, recordingSince: jobRuns?.finishedAt ?? null }
  } catch (error) {
    console.error("[site-health] migration status failed:", error instanceof Error ? error.name : "error")
    return null
  }
}

async function readJob(
  job: string,
  schedule: string,
  recordingSince: Date | null,
  now: Date,
): Promise<JobHealth> {
  const [last, success] = await Promise.all([
    prisma.jobRun.findFirst({ where: { job }, orderBy: { startedAt: "desc" } }),
    prisma.jobRun.findFirst({ where: { job, outcome: "ok" }, orderBy: { startedAt: "desc" } }),
  ])
  const due = dueAt(schedule, now)
  // A job is late only if its time came round while runs were being recorded.
  const late =
    due !== null && recordingSince !== null && recordingSince <= due && (!last || last.startedAt < due)
  const state: RunState | null =
    last &&
    ((last.outcome as RunState | null) ??
      (now.getTime() - last.startedAt.getTime() > UNFINISHED_AFTER_MS ? "did not finish" : "running"))
  return {
    job,
    schedule,
    state: state ?? "not run yet",
    late,
    lastRun: last && {
      startedAt: last.startedAt.toISOString(),
      finishedAt: last.finishedAt?.toISOString() ?? null,
      state: state!,
      counts: last.counts,
      errorClass: last.errorClass,
      errorMessage: last.errorMessage,
    },
    lastSuccess: success?.startedAt.toISOString() ?? null,
  }
}

async function readJobs(tableSince: Date | null, now: Date): Promise<JobHealth[] | null> {
  try {
    // Without the migration's own time, the earliest recorded run stands in.
    const since =
      tableSince ?? (await prisma.jobRun.findFirst({ orderBy: { startedAt: "asc" } }))?.startedAt ?? null
    return await Promise.all(
      vercel.crons.map((c) => readJob(c.path.split("/").pop()!, c.schedule, since, now)),
    )
  } catch (error) {
    console.error("[site-health] job history failed:", error instanceof Error ? error.name : "error")
    return null
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export async function getSiteHealth({ migrationNames }: { migrationNames: boolean }): Promise<SiteHealth> {
  const now = new Date()
  const version = { commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null }
  const database = await pingDatabase()
  if (!database.reachable) {
    return { status: "down", reasons: ["The database cannot be reached."], version, database, migrations: null, jobs: [] }
  }

  const migrations = await readMigrations()
  const jobs = await readJobs(migrations?.recordingSince ?? null, now)
  const reasons: string[] = []

  if (!migrations) reasons.push("The migration status cannot be read.")
  if (migrations?.waiting.length) {
    reasons.push(
      `${plural(migrations.waiting.length, "database migration is", "database migrations are")} waiting to be applied.`,
    )
  }
  if (migrations?.failed.length) {
    reasons.push(`${plural(migrations.failed.length, "database migration", "database migrations")} stopped part way.`)
  }

  if (!jobs) reasons.push("The job history cannot be read.")
  for (const { job, lastRun, late } of jobs ?? []) {
    if (lastRun?.state === "failed") reasons.push(`The last run of ${job} failed.`)
    if (lastRun?.state === "did not finish") reasons.push(`The last run of ${job} did not finish.`)
    if (late) reasons.push(`${job} has not run at its scheduled time.`)
  }

  return {
    status: reasons.length ? "attention" : "well",
    reasons,
    version,
    database,
    migrations: migrations && {
      waitingCount: migrations.waiting.length,
      failedCount: migrations.failed.length,
      ...(migrationNames ? { waiting: migrations.waiting, failed: migrations.failed } : {}),
    },
    jobs: jobs ?? [],
  }
}
