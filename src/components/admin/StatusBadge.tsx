import { cn } from "@/lib/utils"

const statusConfig: Record<string, { label: string; classes: string }> = {
  PENDING: { label: "Pending", classes: "bg-amber/10 text-amber border-amber/30" },
  UNDER_REVIEW: { label: "Under Review", classes: "bg-cyan/10 text-cyan border-cyan/30" },
  APPROVED: { label: "Approved", classes: "bg-green-primary/10 text-green-primary border-green-primary/30" },
  FEATURED: { label: "Featured", classes: "bg-cyan/10 text-cyan border-cyan/30" },
  REJECTED: { label: "Rejected", classes: "bg-red/10 text-red border-red/30" },
  UNREAD: { label: "Unread", classes: "bg-amber/10 text-amber border-amber/30" },
  READ: { label: "Read", classes: "bg-text-dim/10 text-text-dim border-border-hover/30" },
  REPLIED: { label: "Replied", classes: "bg-green-primary/10 text-green-primary border-green-primary/30" },
  ARCHIVED: { label: "Archived", classes: "bg-border-hover/10 text-text-faint border-border-hover/30" },
  UPCOMING: { label: "Upcoming", classes: "bg-cyan/10 text-cyan border-cyan/30" },
  REGISTRATION_OPEN: { label: "Open", classes: "bg-green-primary/10 text-green-primary border-green-primary/30" },
  SOLD_OUT: { label: "Sold Out", classes: "bg-amber/10 text-amber border-amber/30" },
  COMPLETED: { label: "Completed", classes: "bg-text-dim/10 text-text-dim border-border-hover/30" },
  CANCELLED: { label: "Cancelled", classes: "bg-red/10 text-red border-red/30" },
  DRAFT: { label: "Draft", classes: "bg-text-dim/10 text-text-dim border-border-hover/30" },
  PUBLISHED: { label: "Published", classes: "bg-green-primary/10 text-green-primary border-green-primary/30" },
}

export function StatusBadge({ status }: { status: string }) {
  const config = statusConfig[status] ?? { label: status, classes: "bg-border-hover/10 text-text-dim border-border-hover/30" }
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 rounded text-[10px] font-body font-semibold border", config.classes)}>
      {config.label}
    </span>
  )
}
