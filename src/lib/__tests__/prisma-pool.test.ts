// A transaction Prisma has given up on must never leave a connection behind
// that is still inside it: later writes on it answer "saved" and are lost.

import { EventEmitter } from "node:events"
import { describe, expect, it, vi } from "vitest"
import { RUN_TRANSACTION } from "@/lib/impact-lab/run-lock"
import { CONNECT_TIMEOUT_MS, createPool, discardOpenTransactions, TRANSACTION_MAX_WAIT_MS } from "../prisma-pool"
import { readFileSync, readdirSync } from "node:fs"

function fakeClient() {
  const client = Object.assign(new EventEmitter(), { connection: new EventEmitter(), end: vi.fn(async () => {}) })
  const pool = new EventEmitter()
  discardOpenTransactions(pool as never)
  pool.emit("connect", client)
  return { client, release: () => pool.emit("release", undefined, client), status: (s: string) => client.connection.emit("readyForQuery", { status: s }) }
}

describe("the connection pool", () => {
  it("gives up on a connection before Prisma gives up on the transaction", () => {
    expect(CONNECT_TIMEOUT_MS).toBeLessThan(TRANSACTION_MAX_WAIT_MS)
    expect(CONNECT_TIMEOUT_MS).toBeLessThan(RUN_TRANSACTION.maxWait)
    const pool = createPool("postgresql://x@127.0.0.1:1/x")
    expect(pool.options).toMatchObject({ max: 5, connectionTimeoutMillis: CONNECT_TIMEOUT_MS })
  })

  it.each(["T", "E"])("closes a connection released inside a transaction (%s)", (s) => {
    const { client, release, status } = fakeClient()
    status(s)
    release()
    expect(client.end).toHaveBeenCalledTimes(1)
  })

  // pg releases a pool.query connection from its own readyForQuery listener,
  // which is already there when the guard adds its one.
  it("sees the state before pg releases on the same message", () => {
    const client = Object.assign(new EventEmitter(), { connection: new EventEmitter(), end: vi.fn(async () => {}) })
    const pool = new EventEmitter()
    client.connection.on("readyForQuery", () => pool.emit("release", undefined, client))
    discardOpenTransactions(pool as never)
    pool.emit("connect", client)
    client.connection.emit("readyForQuery", { status: "T" })
    expect(client.end).toHaveBeenCalledTimes(1)
  })

  it("has the guard installed by createPool", () => {
    const pool = createPool("postgresql://x@127.0.0.1:1/x")
    const client = Object.assign(new EventEmitter(), { connection: new EventEmitter(), end: vi.fn(async () => {}) })
    pool.emit("connect", client as never)
    client.connection.emit("readyForQuery", { status: "T" })
    pool.emit("release", undefined as never, client as never)
    expect(client.end).toHaveBeenCalledTimes(1)
  })

  it("keeps a connection released outside one", () => {
    const { client, release, status } = fakeClient()
    status("T")
    status("I")
    release()
    expect(client.end).not.toHaveBeenCalled()
  })
})

describe("every transaction in src", () => {
  it("waits longer for its start than the pool waits for a connection", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter(
      (f) => /\.tsx?$/.test(f) && !/generated|__tests__/.test(f),
    )
    const waits = files.flatMap((f) =>
      [...readFileSync(`src/${f}`, "utf8").matchAll(/maxWait: (\d[\d_]*)/g)].map((m) => Number(m[1].replaceAll("_", ""))),
    )
    expect(waits.length).toBeGreaterThan(0)
    for (const wait of waits) expect(wait).toBeGreaterThan(CONNECT_TIMEOUT_MS)
  })
})
