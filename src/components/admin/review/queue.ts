import { age, heat } from "@/components/admin/ui/dashboard-format"
import { formatDate } from "@/lib/utils"
import { decodeStored } from "@/lib/input-sanitization"

export const WAITING_STATUSES = ["PENDING", "UNDER_REVIEW"] as const
export const isWaiting = (status: string) => (WAITING_STATUSES as readonly string[]).includes(status)

export interface ReviewItem {
  id: string
  title: string
  sub: string
  extra: string
  status: string
  date: string
  age: string
  heat: "calm" | "wait" | "fail"
  since: number
}

export function toReviewItem(
  row: { id: string; title: string; sub: string; extra: string; status: string; createdAt: Date },
  now: Date
): ReviewItem {
  const { createdAt, ...rest } = row
  return {
    ...decodeStored(rest),
    date: formatDate(createdAt.toISOString()),
    age: age(createdAt, now),
    heat: heat(createdAt, now),
    since: createdAt.getTime(),
  }
}

/** What still waits comes first, oldest first; everything decided follows, newest first. */
export function queueOrder(items: ReviewItem[]): ReviewItem[] {
  return [...items].sort((a, b) => {
    const [x, y] = [isWaiting(a.status), isWaiting(b.status)]
    if (x !== y) return x ? -1 : 1
    return x ? a.since - b.since : b.since - a.since
  })
}

/** The record to open after this one: the next younger waiting row, else the oldest. */
export function nextWaitingId(
  waiting: { id: string; createdAt: Date }[],
  current: { id: string; createdAt: Date }
): string | null {
  const others = waiting.filter((w) => w.id !== current.id).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
  return (others.find((w) => w.createdAt >= current.createdAt) ?? others[0])?.id ?? null
}
