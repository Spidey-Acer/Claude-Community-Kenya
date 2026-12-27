import { PageHeader } from "@/components/admin/ui/PageHeader"
import { auth } from "@/auth"
import { canFor, reviewBand } from "@/components/admin/ui/people-bands"
import { ReviewBandView } from "@/components/admin/ui/PeopleBands"
import { ReviewList } from "@/components/admin/review/ReviewList"
import { queueOrder, toReviewItem } from "@/components/admin/review/queue"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { AUDIENCE_LABELS, isAudience } from "@/lib/karibu/types"

export const dynamic = "force-dynamic"

const audience = (value: string) => (isAudience(value) ? AUDIENCE_LABELS[value] : value)

export default async function ApplicationsPage() {
  await requireAdminSession()
  const now = new Date()
  const bandRead = reviewBand("applications", canFor(await auth()), now)
  const rows = await prisma.joinApplication.findMany({ orderBy: { createdAt: "desc" } })
  const band = await bandRead
  const items = queueOrder(
    rows.map((r) =>
      toReviewItem({ id: r.id, title: r.name, sub: r.email, extra: r.karibuAudience ? `Karibu, ${audience(r.karibuAudience)}` : (r.heardFrom ?? "\u2014"), status: r.status, createdAt: r.createdAt }, now)
    )
  )

  return (
    <div className="adm-content">
      <PageHeader title="Join applications" />
      <ReviewBandView data={band} now={now} />
      <ReviewList noun="join applications" base="/admin/applications" who="Applicant" extra="Source" items={items} />
    </div>
  )
}
