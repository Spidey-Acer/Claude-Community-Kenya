// The two things the admin rules add for callers other than the routes: an
// audit entry inside the caller's transaction, and the count of what an event
// delete takes with it.

import { afterEach, describe, expect, it, vi } from "vitest"

const own = vi.hoisted(() => ({ auditLog: { create: vi.fn() } }))
vi.mock("@/lib/prisma", () => ({ prisma: own }))

import type { Db } from "../common"
import { deleteEvent, eventDeleteImpact } from "../events"

const actor = { id: "u1", name: "Staff", email: "staff@example.org" }
const count = (n: number) => ({ count: vi.fn(async () => n) })

function transaction() {
  return {
    event: { findUnique: vi.fn(async () => ({ id: "evt-1", title: "Meetup" })), delete: vi.fn() },
    auditLog: { create: vi.fn() },
    eventGuest: count(6),
    eventQuestionSession: count(5),
    eventQuestion: count(4),
    eventContribution: count(3),
    conversationsPage: count(1),
    meetupPhoto: count(2),
  }
}

afterEach(() => vi.clearAllMocks())

describe("audit in the caller's transaction", () => {
  it("writes through the transaction", async () => {
    const tx = transaction()
    await deleteEvent("evt-1", actor, tx as unknown as Db, { auditInTransaction: true })
    expect(tx.auditLog.create.mock.calls[0][0].data).toMatchObject({ userId: "u1", action: "DELETE" })
    expect(own.auditLog.create).not.toHaveBeenCalled()
  })

  it("throws when the write fails, so the transaction rolls back", async () => {
    const tx = transaction()
    tx.auditLog.create.mockRejectedValueOnce(new Error("audit down"))
    await expect(deleteEvent("evt-1", actor, tx as unknown as Db, { auditInTransaction: true })).rejects.toThrow(
      "audit down",
    )
  })

  it("without the option, writes on its own and swallows a failure", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {})
    own.auditLog.create.mockRejectedValueOnce(new Error("audit down"))
    const tx = transaction()
    expect(await deleteEvent("evt-1", actor, tx as unknown as Db)).toMatchObject({ ok: true })
    expect(tx.auditLog.create).not.toHaveBeenCalled()
  })
})

describe("eventDeleteImpact", () => {
  it("counts the linked rows of that event", async () => {
    const tx = transaction()
    expect(await eventDeleteImpact("evt-1", tx as unknown as Db)).toEqual({
      ok: true,
      record: { guests: 6, questionSessions: 5, questions: 4, contributions: 3, conversationsPages: 1, photos: 2 },
    })
    for (const model of [tx.eventGuest, tx.eventQuestionSession, tx.eventContribution, tx.conversationsPage, tx.meetupPhoto]) {
      expect(model.count).toHaveBeenCalledWith({ where: { eventId: "evt-1" } })
    }
    expect(tx.eventQuestion.count).toHaveBeenCalledWith({ where: { session: { eventId: "evt-1" } } })
    expect(tx.event.delete).not.toHaveBeenCalled()
  })

  it("answers not_found for an unknown event", async () => {
    const tx = transaction()
    tx.event.findUnique.mockResolvedValueOnce(null as never)
    expect(await eventDeleteImpact("nope", tx as unknown as Db)).toEqual({ ok: false, reason: "not_found" })
  })
})
