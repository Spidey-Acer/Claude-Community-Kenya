import { cn } from "@/lib/utils"

const statusConfig: Record<string, { label: string; classes: string }> = {
  PENDING: { label: "Pending", classes: "bg-warning-soft text-warning-text border-transparent" },
  UNDER_REVIEW: { label: "Under Review", classes: "bg-select-soft text-select-text border-transparent" },
  APPROVED: { label: "Approved", classes: "bg-success-soft text-success-text border-transparent" },
  FEATURED: { label: "Featured", classes: "bg-select-soft text-select-text border-transparent" },
  REJECTED: { label: "Rejected", classes: "bg-danger-soft text-danger-text border-transparent" },
  UNREAD: { label: "Unread", classes: "bg-warning-soft text-warning-text border-transparent" },
  READ: { label: "Read", classes: "bg-subtle text-fg-subtle border-transparent" },
  REPLIED: { label: "Replied", classes: "bg-success-soft text-success-text border-transparent" },
  ARCHIVED: { label: "Archived", classes: "bg-subtle text-fg-subtle border-transparent" },
  UPCOMING: { label: "Upcoming", classes: "bg-select-soft text-select-text border-transparent" },
  REGISTRATION_OPEN: { label: "Open", classes: "bg-success-soft text-success-text border-transparent" },
  SOLD_OUT: { label: "Sold Out", classes: "bg-warning-soft text-warning-text border-transparent" },
  COMPLETED: { label: "Completed", classes: "bg-subtle text-fg-subtle border-transparent" },
  CANCELLED: { label: "Cancelled", classes: "bg-danger-soft text-danger-text border-transparent" },
  DRAFT: { label: "Draft", classes: "bg-subtle text-fg-subtle border-transparent" },
  PUBLISHED: { label: "Published", classes: "bg-success-soft text-success-text border-transparent" },
}

export function StatusBadge({ status }: { status: string }) {
  const config = statusConfig[status] ?? { label: status, classes: "bg-border-hover/10 text-text-dim border-border-hover/30" }
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[12px] font-medium leading-4", config.classes)}>
      {config.label}
    </span>
  )
}
