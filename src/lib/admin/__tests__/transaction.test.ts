// The two things the admin rules add for callers other than the routes: an
// audit entry inside the caller's transaction, and the count of what an event
// delete takes with it.

import { afterEach, describe, expect, it, vi } from "vitest"

const own = vi.hoisted(() => ({ auditLog: { create: vi.fn() } }))
vi.mock("@/lib/prisma", () => ({ prisma: own }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/supabase", () => ({ deleteImage: vi.fn() }))
vi.mock("@/lib/gallery/r2", () => ({ deleteObject: vi.fn(), deletePhotoObjects: vi.fn() }))

import { createBlogPost, deleteBlogPost, updateBlogPost, type BlogCreateValues, type BlogUpdateValues } from "../blog"
import type { Db } from "../common"
import { createEvent, deleteEvent, eventDeleteImpact, updateEvent, type EventCreateValues, type EventUpdateValues } from "../events"
import { setPhotoHidden } from "../hidden-photos"
import { deletePhoto } from "../photos"

const actor = { id: "u1", name: "Staff", email: "staff@example.org" }
const count = (n: number) => ({ count: vi.fn(async () => n) })

function transaction() {
  return {
    event: { findUnique: vi.fn(async () => ({ id: "evt-1", title: "Meetup" })),
      create: vi.fn(async () => ({ id: "evt-1" })),
      update: vi.fn(async () => ({ id: "evt-1" })),
      delete: vi.fn(),
    },
    auditLog: { create: vi.fn() },
    eventGuest: count(6),
    eventQuestionSession: count(5),
    eventQuestion: count(4),
    eventContribution: count(3),
    conversationsPage: count(1),
    meetupPhoto: { ...count(2), findUnique: vi.fn(async () => ({ url: "u" })), delete: vi.fn() },
    communitySubmission: count(7),
    impactLabEvent: {
      count: vi.fn(async ({ where }: { where: Record<string, string> }) => (where.publicEventId ? 9 : 8)),
    },
    demoRequest: count(10),
    blogPost: {
      findUnique: vi.fn(async () => ({ id: "post-1", title: "Notes", status: "DRAFT" })),
      create: vi.fn(async () => ({ id: "post-1" })),
      update: vi.fn(async () => ({ id: "post-1" })),
      delete: vi.fn(),
    },
    hiddenPhoto: { upsert: vi.fn(), deleteMany: vi.fn() },
  }
}

const inTx = { auditInTransaction: true }

// Every rule that writes an audit entry. createPhoto and updatePhoto write none.
const writes: [string, string, (db: Db) => Promise<unknown>][] = [
  ["createEvent", "CREATE", (db) => createEvent({ title: "Meetup", date: "2027-01-05T15:00:00.000Z" } as EventCreateValues, actor, db, inTx)],
  ["updateEvent", "UPDATE", (db) => updateEvent("evt-1", { featured: true } as EventUpdateValues, actor, db, inTx)],
  ["deleteEvent", "DELETE", (db) => deleteEvent("evt-1", actor, db, inTx)],
  ["createBlogPost", "CREATE", (db) => createBlogPost({ title: "Notes" } as BlogCreateValues, actor, db, inTx)],
  ["updateBlogPost", "UPDATE", (db) => updateBlogPost("post-1", { featured: true } as BlogUpdateValues, actor, db, inTx)],
  ["deleteBlogPost", "DELETE", (db) => deleteBlogPost("post-1", actor, db, inTx)],
  ["deletePhoto", "DELETE", (db) => deletePhoto("p1", actor, db, inTx)],
  ["hide a site photo", "UPDATE", (db) => setPhotoHidden("/x", true, actor, db, inTx)],
  ["show a site photo", "UPDATE", (db) => setPhotoHidden("/x", false, actor, db, inTx)],
]

afterEach(() => vi.clearAllMocks())

describe("audit in the caller's transaction", () => {
  it.each(writes)("%s writes through the transaction", async (_name, action, write) => {
    const tx = transaction()
    await write(tx as unknown as Db)
    expect(tx.auditLog.create.mock.calls[0][0].data).toMatchObject({ userId: "u1", action })
    expect(own.auditLog.create).not.toHaveBeenCalled()
  })

  it.each(writes)("%s throws when the audit write fails, so the transaction rolls back", async (_name, _action, write) => {
    const tx = transaction()
    tx.auditLog.create.mockRejectedValueOnce(new Error("audit down"))
    await expect(write(tx as unknown as Db)).rejects.toThrow("audit down")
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
      record: {
        deleted: { guests: 6, questionSessions: 5, questions: 4, contributions: 3, conversationsPages: 1 },
        unlinked: { photos: 2, communitySubmissions: 7, conversationsLinks: 8, cohortLinks: 9, demoRequests: 10 },
      },
    })
    for (const model of [tx.eventGuest, tx.eventQuestionSession, tx.eventContribution, tx.conversationsPage, tx.meetupPhoto, tx.communitySubmission, tx.demoRequest]) {
      expect(model.count).toHaveBeenCalledWith({ where: { eventId: "evt-1" } })
    }
    expect(tx.impactLabEvent.count).toHaveBeenCalledWith({ where: { conversationsEventId: "evt-1" } })
    expect(tx.impactLabEvent.count).toHaveBeenCalledWith({ where: { publicEventId: "evt-1" } })
    expect(tx.eventQuestion.count).toHaveBeenCalledWith({ where: { session: { eventId: "evt-1" } } })
    expect(tx.event.delete).not.toHaveBeenCalled()
  })

  it("answers not_found for an unknown event", async () => {
    const tx = transaction()
    tx.event.findUnique.mockResolvedValueOnce(null as never)
    expect(await eventDeleteImpact("nope", tx as unknown as Db)).toEqual({ ok: false, reason: "not_found" })
  })
})
