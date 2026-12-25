// Recording a scheduled job's run must never break or delay the job, and must
// never store personal data in the error message.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextResponse } from "next/server"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: vi.fn(async (writes: Promise<unknown>[]) => Promise.all(writes)),
    $executeRaw: vi.fn(async () => 1),
    jobRun: { create: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
  },
}))

import { prisma } from "@/lib/prisma"
import { cleanError, runRecorded } from "../job-run"

const table = prisma.jobRun
const NOW = new Date("2026-12-25T03:00:00Z")
const finished = () => vi.mocked(table.upsert).mock.calls[0][0].update as Record<string, unknown>

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  vi.mocked(table.create).mockResolvedValue({} as never)
  vi.mocked(table.upsert).mockResolvedValue({} as never)
  vi.mocked(table.deleteMany).mockResolvedValue({ count: 0 } as never)
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe("runRecorded", () => {
  it("writes a started row, then the outcome and numeric counts", async () => {
    const response = await runRecorded("purge-x", async (run) => {
      run.counts({ deleted: 3, note: "a@b.co" as unknown as number })
      return NextResponse.json({ ok: true })
    })
    expect(response.status).toBe(200)
    const started = vi.mocked(table.create).mock.calls[0][0].data
    expect(started).toMatchObject({ job: "purge-x", startedAt: NOW })
    expect(vi.mocked(table.upsert).mock.calls[0][0].where).toEqual({ id: started.id })
    expect(finished()).toMatchObject({ outcome: "ok", counts: { deleted: 3 }, finishedAt: NOW })
  })

  it("deletes rows older than 90 days", async () => {
    await runRecorded("purge-x", async () => NextResponse.json({}))
    expect(table.deleteMany).toHaveBeenCalledWith({
      where: { startedAt: { lt: new Date("2026-09-26T03:00:00Z") } },
    })
  })

  it("asks the database to end a wait, inside each write's own transaction", async () => {
    await runRecorded("purge-x", async () => NextResponse.json({}))
    const calls = vi.mocked(prisma.$transaction).mock.calls as unknown as [unknown[]][]
    expect(calls).toHaveLength(3)
    for (const [writes] of calls) expect(writes).toHaveLength(2)
    const sql = vi.mocked(prisma.$executeRaw).mock.calls.map((c) => (c[0] as unknown as string[]).join("?"))
    expect(sql).toHaveLength(3)
    expect(sql[0]).toMatch(/set_config\('lock_timeout'[\s\S]*true\)[\s\S]*set_config\('statement_timeout'[\s\S]*true\)/)
  })

  it("records a thrown error and rethrows it", async () => {
    const boom = new TypeError("no route to host")
    await expect(runRecorded("purge-x", async () => { throw boom })).rejects.toBe(boom)
    expect(finished()).toMatchObject({ outcome: "failed", errorClass: "TypeError", errorMessage: "no route to host" })
  })

  it("records a 500 answer as failed, with the error the job reported", async () => {
    await runRecorded("purge-x", async (run) => {
      run.fail(new RangeError("out of range"))
      return NextResponse.json({}, { status: 500 })
    })
    expect(finished()).toMatchObject({ outcome: "failed", errorClass: "RangeError" })
  })

  it("records skipped when the job says so", async () => {
    await runRecorded("purge-x", async (run) => {
      run.skip()
      return NextResponse.json({})
    })
    expect(finished()).toMatchObject({ outcome: "skipped" })
  })

  it("runs the job and logs one line when the row cannot be written", async () => {
    vi.mocked(table.create).mockRejectedValue(new Error("no table"))
    vi.mocked(table.upsert).mockRejectedValue(new Error("no table"))
    vi.mocked(table.deleteMany).mockRejectedValue(new Error("no table"))
    const response = await runRecorded("purge-x", async () => NextResponse.json({ ok: true }))
    expect(response.status).toBe(200)
    expect(console.error).toHaveBeenCalledTimes(1)
  })

  it("does not wait for a database that never answers", async () => {
    const hang = () => new Promise(() => undefined) as never
    vi.mocked(table.create).mockImplementation(hang)
    vi.mocked(table.upsert).mockImplementation(hang)
    const job = vi.fn(async () => NextResponse.json({ ok: true }))
    const pending = runRecorded("purge-x", job)
    await vi.advanceTimersByTimeAsync(2000)
    expect(job).toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2000)
    expect((await pending).status).toBe(200)
  })
})

describe("cleanError", () => {
  it("removes emails, addresses, tokens and quoted values, and caps the length", () => {
    const { errorMessage } = cleanError(
      new Error(
        `Key (email)=(jane.doe@example.com) "Jane Doe" 'x y' at postgres://u:p@10.0.0.1:5432/db 192.168.1.9 sk_live_abcdef1234567890abcdef 0712345678 ${"z ".repeat(300)}`,
      ),
    )
    expect(errorMessage).not.toMatch(/jane|Jane|example|postgres:|10\.0|192\.168|abcdef|0712/)
    expect(errorMessage!.length).toBeLessThanOrEqual(200)
  })

  it("hides everything in quotes, closed or not, and dotted phone numbers", () => {
    const clean = (m: string) => cleanError(new Error(m)).errorMessage
    expect(clean('name "Jane \\"JD\\" Doe" refused')).not.toMatch(/Jane|JD|Doe/)
    expect(clean('unterminated "Jane Doe')).not.toMatch(/Jane|Doe/)
    expect(clean("curly \u201cJane Doe\u201d refused")).not.toMatch(/Jane|Doe/)
    expect(clean("call 0712.345.678 or +254.712.345678")).not.toMatch(/712/)
  })

  it("cuts to length before cleaning, leaving no half of a value behind", () => {
    const message = cleanError(new Error(`${"a ".repeat(96)}jane.doe@example.com`)).errorMessage
    expect(message).not.toMatch(/jane/)
    expect(message.length).toBeLessThanOrEqual(200)
  })

  it("keeps only the code of a database error", () => {
    const error = Object.assign(new Error("Invalid invocation: where name = Jane"), {
      name: "PrismaClientKnownRequestError",
      code: "P2002",
    })
    expect(cleanError(error)).toEqual({ errorClass: "PrismaClientKnownRequestError P2002", errorMessage: "database error P2002" })
  })

  it("drops query text and stacks", () => {
    expect(cleanError(new Error('syntax error: SELECT * FROM users WHERE n = Jane')).errorMessage).toBe("message withheld")
    expect(cleanError(new Error("bad thing\n    at Jane (/srv/x.js:1:1)")).errorMessage).toBe("bad thing")
    expect(cleanError("Jane")).toEqual({ errorClass: "UnknownError", errorMessage: "message withheld" })
  })
})
