/**
 * The app's connection pool, set up so that an abandoned transaction cannot
 * swallow later writes.
 *
 * Prisma stops waiting for a transaction after `maxWait` but cannot stop the
 * request for a connection it already made. When that arrives late, BEGIN is
 * sent and the connection is handed back with no ROLLBACK, so every later
 * query on it runs inside a transaction that nobody commits: the site answers
 * "saved" and the row is not there. Seen on Prisma 7.4.2.
 */
import { Pool, type PoolClient } from "pg"

/**
 * Waiting longer than this for a connection fails, before Prisma gives up. Not
 * short: one instance serving a room queues for seconds, and a plain save that
 * waited used to succeed.
 */
export const CONNECT_TIMEOUT_MS = 20_000
/** Prisma's default is 2 s, too short when a whole room presses a button. */
export const TRANSACTION_MAX_WAIT_MS = 25_000

/**
 * The second guard, for a connection that arrives in time but whose BEGIN does
 * not: a connection released while the server says it is in a transaction
 * ("T", or "E" for a failed one) is closed, which rolls it back, and the pool
 * drops it instead of handing it on.
 */
export function discardOpenTransactions(pool: Pool): void {
  const inTransaction = new WeakSet<PoolClient>()
  pool.on("connect", (client) => {
    // `connection` is pg's protocol stream; it has no public type.
    const { connection } = client as unknown as { connection: NodeJS.EventEmitter }
    // First in line: pg releases a pool.query connection from its own listener on
    // this message, which would otherwise run while the state is one query old.
    connection.prependListener("readyForQuery", (message: { status: string }) => {
      if (message.status === "I") inTransaction.delete(client)
      else inTransaction.add(client)
    })
  })
  pool.on("release", (_error, client) => {
    // Ending it here makes the pool remove it in the same release call.
    if (inTransaction.has(client)) {
      console.error("[db] closed a connection released inside a transaction")
      void (client as unknown as { end(): Promise<void> }).end()
    }
  })
}

export function createPool(connectionString: string): Pool {
  const pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: CONNECT_TIMEOUT_MS })
  discardOpenTransactions(pool)
  return pool
}
