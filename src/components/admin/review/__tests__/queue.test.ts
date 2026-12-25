import { describe, it, expect } from "vitest"
import { nextWaitingId, queueOrder, toReviewItem } from "../queue"

const now = new Date("2026-12-25T09:00:00Z")
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000)
const row = (id: string, status: string, d: number) =>
  toReviewItem({ id, title: id, sub: "", extra: "", status, createdAt: daysAgo(d) }, now)

describe("queueOrder", () => {
  it("puts what waits first, oldest first, then decided rows newest first", () => {
    const rows = [row("done-old", "APPROVED", 9), row("new", "PENDING", 1), row("done-new", "REJECTED", 2), row("old", "UNDER_REVIEW", 30)]
    expect(queueOrder(rows).map((r) => r.id)).toEqual(["old", "new", "done-new", "done-old"])
  })
})

describe("nextWaitingId", () => {
  const waiting = [2, 10, 30].map((d) => ({ id: `d${d}`, createdAt: daysAgo(d) }))
  it("moves to the next younger row and wraps to the oldest", () => {
    expect(nextWaitingId(waiting, waiting[2])).toBe("d10")
    expect(nextWaitingId(waiting, waiting[0])).toBe("d30")
  })
  it("is null when nothing else waits", () => {
    expect(nextWaitingId([waiting[0]], waiting[0])).toBeNull()
  })
})
