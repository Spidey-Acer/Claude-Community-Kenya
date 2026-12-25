import { CircleCheck, CircleDot, CircleMinus, CircleX, Clock, Info, type LucideIcon } from "lucide-react"

export type Tone = "go" | "wait" | "fail" | "info" | "done"

const GLYPH: Record<Tone, LucideIcon> = { go: CircleDot, wait: Clock, fail: CircleX, info: Info, done: CircleMinus }

const STATUS: Record<string, [Tone, string, LucideIcon?]> = {
  PENDING: ["wait", "Pending"],
  UNDER_REVIEW: ["info", "Under review"],
  APPROVED: ["go", "Approved", CircleCheck],
  FEATURED: ["info", "Featured"],
  REJECTED: ["fail", "Rejected"],
  UNREAD: ["wait", "Unread"],
  READ: ["done", "Read"],
  REPLIED: ["go", "Replied", CircleCheck],
  ARCHIVED: ["done", "Archived"],
  UPCOMING: ["info", "Upcoming"],
  REGISTRATION_OPEN: ["go", "Open"],
  SOLD_OUT: ["wait", "Sold out"],
  COMPLETED: ["done", "Completed"],
  CANCELLED: ["fail", "Cancelled"],
  DRAFT: ["done", "Draft"],
  PUBLISHED: ["go", "Published", CircleCheck],
  NEW: ["wait", "New"],
  CONTACTED: ["info", "Contacted"],
  ACCEPTED: ["go", "Accepted", CircleCheck],
  DECLINED: ["fail", "Declined"],
}

export function StatusBadge({ status }: { status: string }) {
  const [tone, label, glyph] = STATUS[status] ?? (["done", status] as const)
  const Icon = glyph ?? GLYPH[tone]
  return (
    <span className="adm-badge" data-tone={tone}>
      <Icon size={13} aria-hidden="true" />
      {label}
    </span>
  )
}
