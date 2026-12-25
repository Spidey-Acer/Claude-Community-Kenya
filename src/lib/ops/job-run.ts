/**
 * The history of the scheduled jobs: one row per run in `job_runs`.
 *
 * Recording is best effort. Every write is capped in time and its failure is
 * swallowed with one log line, so a missing table or a slow database never
 * stops a job. Counts are numbers only and error messages are cleaned: no
 * email, name, token, query text or stack is stored.
 */
import { randomUUID } from "node:crypto"
import type { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import type { Prisma } from "@/generated/prisma/client"

export const RETENTION_DAYS = 90
const WRITE_TIMEOUT_MS = 2000

export interface JobRecorder {
  counts(values: Record<string, number>): void
  /** The job caught its own error and answers with a failure. */
  fail(error: unknown): void
  skip(): void
}

const MESSAGE_LENGTH = 200
const QUOTES = /["'`\u201c\u201d\u2018\u2019\u00ab\u00bb]/g

/** Hides from the first quote to the last; with one left unpaired, to the end. */
function hideQuoted(line: string): string {
  const at = [...line.matchAll(QUOTES)].map((m) => m.index)
  if (!at.length) return line
  return `${line.slice(0, at[0])}[value]${at.length % 2 ? "" : line.slice(at[at.length - 1] + 1)}`
}

export function cleanError(error: unknown): { errorClass: string; errorMessage: string } {
  if (!(error instanceof Error)) return { errorClass: "UnknownError", errorMessage: "message withheld" }
  const name = error.name.replace(/[^A-Za-z0-9_.]/g, "").slice(0, 60) || "Error"
  const raw = (error as { code?: unknown }).code
  const code = typeof raw === "string" && /^[A-Z0-9_]{2,30}$/.test(raw) ? raw : null
  const errorClass = code ? `${name} ${code}` : name
  // Prisma messages quote the query and its values.
  if (name.startsWith("Prisma")) {
    return { errorClass, errorMessage: code ? `database error ${code}` : "database error" }
  }
  const first = error.message.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? ""
  if (/\b(select|insert|update|delete)\b.+\b(from|into|set|where)\b/i.test(first.slice(0, 1000))) {
    return { errorClass, errorMessage: "message withheld" }
  }
  // Cut before cleaning, and drop the last word of a cut line: half an email
  // or number would no longer look like one.
  const line =
    first.length > MESSAGE_LENGTH ? first.slice(0, MESSAGE_LENGTH).replace(/\S*$/, "") : first
  const cleaned = hideQuoted(line)
    .replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[url]")
    .replace(/\S+@\S*/g, "[email]")
    .replace(/\([^)]*\)/g, "(\u2026)")
    .replace(/\b\d{1,3}(\.\d{1,3}){3}(:\d+)?\b/g, "[address]")
    .replace(/\b(?=\S*\d)[A-Za-z0-9_\-.=+/]{16,}/g, "[token]")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, "[number]")
    .trim()
  return { errorClass, errorMessage: cleaned.slice(0, MESSAGE_LENGTH) || "message withheld" }
}

/**
 * Runs one write in its own transaction, in which the database ends a wait on a
 * lock or a slow statement: an abandoned write would otherwise keep its pooled
 * connection, and the job's own queries would queue behind it. The timer covers
 * a database that does not answer at all. Resolves false when the write did not
 * succeed.
 */
async function attempt(write: () => Prisma.PrismaPromise<unknown>): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), WRITE_TIMEOUT_MS)
  })
  const written = (async () => {
    await prisma.$transaction([
      prisma.$executeRaw`SELECT set_config('lock_timeout', '1500ms', true), set_config('statement_timeout', '1800ms', true)`,
      write(),
    ])
    return true
  })().catch(() => false)
  try {
    return await Promise.race([written, timeout])
  } finally {
    clearTimeout(timer)
  }
}

export async function runRecorded(
  job: string,
  work: (run: JobRecorder) => Promise<NextResponse>,
): Promise<NextResponse> {
  const id = randomUUID()
  const startedAt = new Date()
  const cutoff = new Date(startedAt.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000)
  let counts: Record<string, number> = {}
  let failure: unknown
  let skipped = false
  let logged = false

  const save = async (write: () => Prisma.PrismaPromise<unknown>) => {
    if ((await attempt(write)) || logged) return
    logged = true
    console.error(`[job-run] could not record the run of ${job}`)
  }

  await Promise.all([
    save(() => prisma.jobRun.create({ data: { id, job, startedAt } })),
    save(() => prisma.jobRun.deleteMany({ where: { startedAt: { lt: cutoff } } })),
  ])

  const finish = (outcome: "ok" | "failed" | "skipped", error?: unknown) => {
    const data = {
      finishedAt: new Date(),
      outcome,
      counts,
      ...(outcome === "failed" && error !== undefined ? cleanError(error) : {}),
    }
    // Upsert: the run is still recorded if only the first write failed.
    return save(() =>
      prisma.jobRun.upsert({ where: { id }, create: { id, job, startedAt, ...data }, update: data }),
    )
  }

  const recorder: JobRecorder = {
    counts: (values) => {
      counts = Object.fromEntries(Object.entries(values).filter(([, v]) => Number.isFinite(v)))
    },
    fail: (error) => {
      failure = error
    },
    skip: () => {
      skipped = true
    },
  }

  let response: NextResponse
  try {
    response = await work(recorder)
  } catch (error) {
    await finish("failed", error)
    throw error
  }
  await finish(response.status >= 500 ? "failed" : skipped ? "skipped" : "ok", failure)
  return response
}
