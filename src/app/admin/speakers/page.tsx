import { PageHeader } from "@/components/admin/ui/PageHeader"
import { auth } from "@/auth"
import { canFor, reviewBand } from "@/components/admin/ui/people-bands"
import { ReviewBandView } from "@/components/admin/ui/PeopleBands"
import { ReviewList } from "@/components/admin/review/ReviewList"
import { queueOrder, toReviewItem } from "@/components/admin/review/queue"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

export default async function SpeakersPage() {
  await requireAdminSession()
  const now = new Date()
  const bandRead = reviewBand("speakers", canFor(await auth()), now)
  const rows = await prisma.speakerApplication.findMany({ orderBy: { createdAt: "desc" } })
  const band = await bandRead
  const items = queueOrder(
    rows.map((r) =>
      toReviewItem({ id: r.id, title: r.name, sub: r.email, extra: r.topic, status: r.status, createdAt: r.createdAt }, now)
    )
  )

  return (
    <div className="adm-content">
      <PageHeader title="Speakers" />
      <ReviewBandView data={band} now={now} />
      <ReviewList noun="speaker applications" base="/admin/speakers" who="Speaker" extra="Talk" items={items} />
    </div>
  )
}
