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

export type RunState = "ok" | "failed" | "skipped" | "running" | "did not finish"

export interface JobHealth {
  job: string
  schedule: string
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
  migrations: { waiting: string[]; failed: string[] } | null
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

async function readMigrations(): Promise<SiteHealth["migrations"]> {
  try {
    const [applied, local] = await Promise.all([readApplied(), loadLocalMigrations(process.cwd())])
    if (applied === null) return null
    const { pending, failed } = migrationStatus(applied, local)
    return { waiting: pending, failed }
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
  return {
    job,
    schedule,
    late,
    lastRun: last && {
      startedAt: last.startedAt.toISOString(),
      finishedAt: last.finishedAt?.toISOString() ?? null,
      state:
        (last.outcome as RunState | null) ??
        (now.getTime() - last.startedAt.getTime() > UNFINISHED_AFTER_MS ? "did not finish" : "running"),
      counts: last.counts,
      errorClass: last.errorClass,
      errorMessage: last.errorMessage,
    },
    lastSuccess: success?.startedAt.toISOString() ?? null,
  }
}

async function readJobs(now: Date): Promise<{ jobs: JobHealth[]; recorded: boolean } | null> {
  try {
    const first = await prisma.jobRun.findFirst({ orderBy: { startedAt: "asc" } })
    const jobs = await Promise.all(
      vercel.crons.map((c) =>
        readJob(c.path.split("/").pop()!, c.schedule, first?.startedAt ?? null, now),
      ),
    )
    return { jobs, recorded: first !== null }
  } catch (error) {
    console.error("[site-health] job history failed:", error instanceof Error ? error.name : "error")
    return null
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export async function getSiteHealth(): Promise<SiteHealth> {
  const now = new Date()
  const version = { commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null }
  const database = await pingDatabase()
  if (!database.reachable) {
    return { status: "down", reasons: ["The database cannot be reached."], version, database, migrations: null, jobs: [] }
  }

  const [migrations, history] = await Promise.all([readMigrations(), readJobs(now)])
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

  if (!history) reasons.push("The job history cannot be read.")
  else if (!history.recorded) reasons.push("No scheduled job run has been recorded yet.")
  for (const { job, lastRun, late } of history?.jobs ?? []) {
    if (lastRun?.state === "failed") reasons.push(`The last run of ${job} failed.`)
    if (lastRun?.state === "did not finish") reasons.push(`The last run of ${job} did not finish.`)
    if (late) reasons.push(`${job} has not run at its scheduled time.`)
  }

  return {
    status: reasons.length ? "attention" : "well",
    reasons,
    version,
    database,
    migrations,
    jobs: history?.jobs ?? [],
  }
}
