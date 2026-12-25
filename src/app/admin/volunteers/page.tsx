import { PageHeader } from "@/components/admin/ui/PageHeader"
import { ReviewList } from "@/components/admin/review/ReviewList"
import { queueOrder, toReviewItem } from "@/components/admin/review/queue"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { VOLUNTEER_ROLE_LABELS } from "@/lib/volunteer-roles"

export const dynamic = "force-dynamic"

export default async function VolunteersPage() {
  await requireAdminSession()
  const rows = await prisma.volunteerApplication.findMany({ orderBy: { createdAt: "desc" } })
  const now = new Date()
  const items = queueOrder(
    rows.map((r) =>
      toReviewItem({ id: r.id, title: r.name, sub: r.email, extra: VOLUNTEER_ROLE_LABELS[r.role] ?? r.role, status: r.status, createdAt: r.createdAt }, now)
    )
  )

  return (
    <div className="adm-content">
      <PageHeader title="Volunteers" />
      <ReviewList noun="volunteer applications" base="/admin/volunteers" who="Volunteer" extra="Role" items={items} />
    </div>
  )
}
