/**
 * Row-locked read/write of one match run's `result` JSON.
 *
 * Two callers editing the same run's roster at the same moment (a teammate
 * and an admin, or two teammates) would otherwise both read the same JSON
 * and the second write would silently discard the first person's change.
 * `withRunLock` takes a `SELECT ... FOR UPDATE` on the run row first, so the
 * second transaction blocks until the first commits, then reads the result
 * the first one just wrote.
 */

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import type { Prisma } from "@/generated/prisma/client"

/**
 * Thrown by `withRunLock` when the row lock could not be taken in time or the
 * transaction was cut off by Postgres (lock wait, deadlock, serialization).
 * Routes turn it into a 503 via `runLockBusyResponse` instead of the bare
 * 500 with an empty body that a run-lock timeout used to produce under load
 * (alpha scenario B, 2026-12-12).
 */
export class RunLockBusyError extends Error {
  constructor(cause?: unknown) {
    super("That run is busy with another change. Try again in a moment.")
    this.name = "RunLockBusyError"
    this.cause = cause
  }
}

/** How long a caller waits for the row lock, and how long it may then hold it. */
const RUN_LOCK_MAX_WAIT_MS = 8_000
const RUN_LOCK_TIMEOUT_MS = 15_000

/** Prisma codes that mean "try again", not "your request was wrong". */
const BUSY_CODES = new Set(["P2028", "P2034"])

function isBusy(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code
  if (code && BUSY_CODES.has(code)) return true
  const message = (error as { message?: string } | null)?.message ?? ""
  return /transaction (already closed|api error)|lock timeout|deadlock detected/i.test(message)
}

/** The JSON a route returns when `withRunLock` threw `RunLockBusyError`, or null for any other error. */
export function runLockBusyResponse(error: unknown): NextResponse | null {
  if (!(error instanceof RunLockBusyError)) return null
  return NextResponse.json(
    { success: false, error: error.message, code: "RUN_BUSY" },
    { status: 503, headers: { "Retry-After": "2" } }
  )
}

/**
 * Wrap a route handler so a `RunLockBusyError` becomes a 503 JSON reply
 * instead of a 500. Every other error still propagates to Next's handler.
 */
export function withRunLockBusyHandling<A extends unknown[], R extends Response>(
  handler: (...args: A) => Promise<R>
): (...args: A) => Promise<R | NextResponse> {
  return async (...args: A) => {
    try {
      return await handler(...args)
    } catch (error) {
      const busy = runLockBusyResponse(error)
      if (busy) return busy
      throw error
    }
  }
}

export interface LockedRun {
  result: unknown
  settings: unknown
}

/**
 * Run `fn` inside a transaction that already holds the run row's lock. `fn`
 * is responsible for reading the fresh row (see `readLockedRun`) and writing
 * back (see `writeRunResult`) — this only owns the lock + transaction boundary.
 */
export async function withRunLock<T>(
  runId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT id FROM impact_lab_match_runs WHERE id = ${runId} FOR UPDATE`
        return fn(tx)
      },
      { maxWait: RUN_LOCK_MAX_WAIT_MS, timeout: RUN_LOCK_TIMEOUT_MS }
    )
  } catch (error) {
    if (isBusy(error)) throw new RunLockBusyError(error)
    throw error
  }
}

/** The run's current `result` + `settings`, or null if it no longer exists. */
export async function readLockedRun(
  tx: Prisma.TransactionClient,
  runId: string
): Promise<LockedRun | null> {
  return tx.impactLabMatchRun.findUnique({
    where: { id: runId },
    select: { result: true, settings: true },
  })
}

/**
 * Overwrite a run's `result` column. `JSON.parse(JSON.stringify(...))` strips
 * any non-JSON values (e.g. `undefined`) before Prisma's Json column write —
 * the same normalization the pre-existing roster code used.
 */
export async function writeRunResult(
  tx: Prisma.TransactionClient,
  runId: string,
  result: unknown
): Promise<void> {
  await tx.impactLabMatchRun.update({
    where: { id: runId },
    data: { result: JSON.parse(JSON.stringify(result)) },
  })
}
