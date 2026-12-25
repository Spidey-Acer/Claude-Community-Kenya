import { PageHeader } from "@/components/admin/ui/PageHeader"
import { ReviewList } from "@/components/admin/review/ReviewList"
import { queueOrder, toReviewItem } from "@/components/admin/review/queue"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

export default async function DemosPage() {
  await requireAdminSession()
  const rows = await prisma.demoRequest.findMany({ orderBy: { createdAt: "desc" } })
  const now = new Date()
  const items = queueOrder(
    rows.map((r) =>
      toReviewItem({ id: r.id, title: r.name, sub: r.email, extra: `${r.projectTitle}, ${r.estimatedTime} min`, status: r.status, createdAt: r.createdAt }, now)
    )
  )

  return (
    <div className="adm-content">
      <PageHeader title="Demos" />
      <ReviewList noun="demo requests" base="/admin/demos" who="Presenter" extra="Project" items={items} />
    </div>
  )
}
