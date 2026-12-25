/**
 * The database clients of the job history, kept apart from the client the jobs
 * use. A write that is given up on here can then never leave a job's
 * connection waiting, or inside a transaction it did not open (seen with
 * `$transaction` on the shared client: a purge ran inside one that was never
 * committed and reported rows deleted that were still there).
 */
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@/generated/prisma/client"

/** One connection, a short wait for it, and an end to any wait on the client side. */
const RECORDER = { max: 1, connectionTimeoutMillis: 1500, query_timeout: 1900 }
/** The same ends asked of the database, so a blocked write does not stay queued there. */
const SERVER_LIMITS = { lock_timeout: 1500, statement_timeout: 1800 }

function open(config: typeof RECORDER & Partial<typeof SERVER_LIMITS>): PrismaClient {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error("DATABASE_URL is not set")
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, ...config }) })
}

let recorder: PrismaClient | null = null
let serverLimits = true

/** Runs one plain write on the recording client. */
export async function writeRecord(write: (db: PrismaClient) => Promise<unknown>): Promise<void> {
  const limited = serverLimits
  try {
    recorder ??= open(limited ? { ...RECORDER, ...SERVER_LIMITS } : RECORDER)
    await write(recorder)
  } catch (error) {
    // A transaction-mode pooler may refuse the limits as start-up parameters.
    // Without this, nothing would ever be recorded behind it.
    if (!limited || !/unsupported startup parameter/i.test(String((error as Error)?.message))) throw error
    if (serverLimits) {
      serverLimits = false
      recorder = null
    }
    await writeRecord(write)
  }
}

/** One read on a connection opened for it, so it sees only what is committed. */
export async function onFreshConnection<T>(read: (db: PrismaClient) => Promise<T>): Promise<T> {
  const db = open({ max: 1, connectionTimeoutMillis: 10_000, query_timeout: 10_000 })
  try {
    return await read(db)
  } finally {
    await db.$disconnect()
  }
}
