import { PageHeader } from "@/components/admin/ui/PageHeader"
import { auth } from "@/auth"
import { canFor, reviewBand } from "@/components/admin/ui/people-bands"
import { ReviewBandView } from "@/components/admin/ui/PeopleBands"
import { ReviewList } from "@/components/admin/review/ReviewList"
import { queueOrder, toReviewItem } from "@/components/admin/review/queue"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { VOLUNTEER_ROLE_LABELS } from "@/lib/volunteer-roles"

export const dynamic = "force-dynamic"

export default async function VolunteersPage() {
  await requireAdminSession()
  const now = new Date()
  const bandRead = reviewBand("volunteers", canFor(await auth()), now)
  const rows = await prisma.volunteerApplication.findMany({ orderBy: { createdAt: "desc" } })
  const band = await bandRead
  const items = queueOrder(
    rows.map((r) =>
      toReviewItem({ id: r.id, title: r.name, sub: r.email, extra: VOLUNTEER_ROLE_LABELS[r.role] ?? r.role, status: r.status, createdAt: r.createdAt }, now)
    )
  )

  return (
    <div className="adm-content">
      <PageHeader title="Volunteers" />
      <ReviewBandView data={band} now={now} />
      <ReviewList noun="volunteer applications" base="/admin/volunteers" who="Volunteer" extra="Role" items={items} />
    </div>
  )
}
