/**
 * The history of the scheduled jobs: one row per run in `job_runs`.
 *
 * Recording is best effort and has its own database client (job-run-db.ts). The
 * job does not wait for the first write, and waits at most two seconds for all
 * of them once its own work is done. A failure is one log line. Counts are numbers only and error messages are cleaned: no
 * email, name, token, query text or stack is stored.
 */
import { randomUUID } from "node:crypto"
import type { NextResponse } from "next/server"
import { writeRecord } from "@/lib/ops/job-run-db"

export const RETENTION_DAYS = 90
const RECORDING_WAIT_MS = 2000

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

  const report = () => {
    if (logged) return
    logged = true
    console.error(`[job-run] could not record the run of ${job}`)
  }
  const save = (write: Parameters<typeof writeRecord>[0]) => writeRecord(write).catch(report)

  // Not awaited: the job starts at once. The one connection keeps the writes in order.
  const started = save((db) => db.jobRun.create({ data: { id, job, startedAt } }))

  const finish = async (outcome: "ok" | "failed" | "skipped", error?: unknown) => {
    const data = {
      finishedAt: new Date(),
      outcome,
      counts,
      ...(outcome === "failed" && error !== undefined ? cleanError(error) : {}),
    }
    const writes = Promise.all([
      started,
      // Upsert: the run is still recorded if only the first write failed.
      save((db) => db.jobRun.upsert({ where: { id }, create: { id, job, startedAt, ...data }, update: data })),
      save((db) => db.jobRun.deleteMany({ where: { startedAt: { lt: cutoff } } })),
    ])
    let timer: ReturnType<typeof setTimeout> | undefined
    const gaveUp = new Promise<void>((resolve) => {
      timer = setTimeout(() => resolve(report()), RECORDING_WAIT_MS)
    })
    await Promise.race([writes, gaveUp])
    clearTimeout(timer)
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
