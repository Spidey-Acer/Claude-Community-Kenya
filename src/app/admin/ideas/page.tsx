import { PageHeader } from "@/components/admin/ui/PageHeader"
import { ReviewList } from "@/components/admin/review/ReviewList"
import { queueOrder, toReviewItem } from "@/components/admin/review/queue"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

const STAGE_LABELS: Record<string, string> = { IDEA: "Idea", MVP: "MVP", GROWING: "Growing" }

export default async function IdeasPage() {
  await requireAdminSession()
  const rows = await prisma.ideaSubmission.findMany({ orderBy: { createdAt: "desc" } })
  const now = new Date()
  const items = queueOrder(
    rows.map((r) =>
      toReviewItem({ id: r.id, title: r.title, sub: r.contactName, extra: STAGE_LABELS[r.stage] ?? r.stage, status: r.status, createdAt: r.createdAt }, now)
    )
  )

  return (
    <div className="adm-content">
      <PageHeader title="Ideas" />
      <ReviewList noun="ideas" base="/admin/ideas" who="Project" extra="Stage" items={items} />
    </div>
  )
}
