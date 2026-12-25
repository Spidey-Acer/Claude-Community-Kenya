// An entry whose details the database refuses must still be recorded.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const db = vi.hoisted(() => ({ auditLog: { create: vi.fn() } }))
vi.mock("@/lib/prisma", () => ({ prisma: db }))

import { logAudit, writeAudit, type AuditLogEntry } from "@/lib/audit-log"

const entry: AuditLogEntry = { userId: "u1", action: "UPDATE", entity: "Event", entityId: "e1", changes: { title: "x" } }
const saved = (call: number) => db.auditLog.create.mock.calls[call][0].data

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

describe("logAudit", () => {
  it("tries once more without the details, and marks them as not stored", async () => {
    db.auditLog.create.mockRejectedValueOnce(new Error("bad json"))
    await logAudit(entry)
    expect(db.auditLog.create).toHaveBeenCalledTimes(2)
    expect(saved(1)).toEqual({ ...saved(0), changes: { detailsNotStored: true } })
  })

  it("gives up without throwing when the second try fails too", async () => {
    db.auditLog.create.mockRejectedValue(new Error("down"))
    await expect(logAudit(entry)).resolves.toBeUndefined()
    expect(db.auditLog.create).toHaveBeenCalledTimes(2)
  })

  it("does not try again when there were no details to drop", async () => {
    db.auditLog.create.mockRejectedValue(new Error("down"))
    await logAudit({ ...entry, changes: undefined })
    expect(db.auditLog.create).toHaveBeenCalledTimes(1)
  })
})

describe("writeAudit, used inside a caller's transaction", () => {
  it("throws at once, so the whole change fails", async () => {
    db.auditLog.create.mockRejectedValueOnce(new Error("bad json"))
    await expect(writeAudit(entry, db as never)).rejects.toThrow("bad json")
    expect(db.auditLog.create).toHaveBeenCalledTimes(1)
  })
})
