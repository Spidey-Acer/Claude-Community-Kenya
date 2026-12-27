import { PageHeader } from "@/components/admin/ui/PageHeader"
import { adminCan } from "@/components/admin/ui/admin-can"
import { settle } from "@/components/admin/ui/settle"
import { CommunityBand } from "@/components/admin/ui/programme-bands"
import { communityByMonth, communityByStatus, reactionsByEmoji } from "@/components/admin/ui/programme-data"
import { requireAdminSession } from "@/lib/auth-helpers"
import { decodeHtmlEntities } from "@/lib/input-sanitization"
import { prisma } from "@/lib/prisma"
import { NEED_LABELS, type NeedKey } from "@/lib/showcase/constants"
import { formatDate } from "@/lib/utils"
import { CommunityTable } from "./CommunityTable"

export const dynamic = "force-dynamic"

export default async function CommunityAdminPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  await requireAdminSession()
  const { type = "" } = await searchParams
  const can = await adminCan()
  const [submissions, statuses, months, reactions] = await Promise.all([
    prisma.communitySubmission.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { comments: true } }, event: { select: { title: true } } },
    }),
    settle(communityByStatus(can)),
    settle(communityByMonth(can, new Date())),
    settle(reactionsByEmoji(can)),
  ])
  const pending = submissions.filter((s) => s.status === "PENDING").length

  return (
    <div className="adm-content">
      <PageHeader title="Community hub" description={pending ? <span data-tone="wait">{pending} waiting for review</span> : "Nothing waiting for review"} />
      <CommunityBand statuses={statuses} months={months} reactions={reactions} />
      <CommunityTable
        initialType={type}
        rows={submissions.map((s) => ({
          id: s.id,
          title: decodeHtmlEntities(s.title),
          summary: decodeHtmlEntities(s.shortDescription),
          type: s.type,
          status: s.status,
          submitter: s.submitterName ? decodeHtmlEntities(s.submitterName) : "",
          event: s.event ? decodeHtmlEntities(s.event.title) : "",
          needs: s.type === "SHOWCASE" ? ((s.needs as string[] | null) ?? []).map((n) => NEED_LABELS[n as NeedKey] ?? n) : [],
          upvotes: s.upvoteCount,
          comments: s._count.comments,
          date: formatDate(s.createdAt.toISOString()),
        }))}
      />
    </div>
  )
}
