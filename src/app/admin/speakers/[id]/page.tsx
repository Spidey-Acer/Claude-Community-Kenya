import { notFound } from "next/navigation"
import { ReviewRecord } from "@/components/admin/review/ReviewRecord"
import { WAITING_STATUSES, nextWaitingId } from "@/components/admin/review/queue"
import { auth } from "@/auth"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { formatDate } from "@/lib/utils"

export const dynamic = "force-dynamic"

const CATEGORY_LABELS: Record<string, string> = {
  FINTECH: "Fintech",
  TECHNICAL: "Technical",
  CAREER: "Career / Community",
  LIVE_DEMO: "Live demo",
  OTHER: "Other",
}

export default async function SpeakerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const session = await auth()
  const { id } = await params
  const r = await prisma.speakerApplication.findUnique({ where: { id } })
  if (!r) notFound()
  const waiting = await prisma.speakerApplication.findMany({
    where: { status: { in: [...WAITING_STATUSES] } },
    select: { id: true, createdAt: true },
  })
  const nextId = nextWaitingId(waiting, r)
  const role = (session?.user as { role?: string }).role as UserRole

  return (
    <ReviewRecord
      title={r.name}
      back={{ href: "/admin/speakers", label: "All speaker applications" }}
      facts={[
        ["Email", <a key="mail" href={`mailto:${r.email}`}>{r.email}</a>],
        ["Phone", r.phone],
        ["Category", CATEGORY_LABELS[r.category] ?? r.category],
        ["Preferred city", r.preferredCity],
        ["Preferred event", r.preferredEvent],
        ["Received", formatDate(r.createdAt.toISOString())],
        ["Reviewed", r.reviewedAt ? formatDate(r.reviewedAt.toISOString()) : null],
        ["Review note", r.reviewNotes],
      ]}
      links={[["LinkedIn", r.linkedIn], ["GitHub", r.github], ["Website", r.website], ["Portfolio", r.portfolio]]}
      sections={[
        ["Talk", r.topic],
        ["Abstract", r.abstract],
        ["Speaker bio", r.bio],
      ]}
      decision={{
        id: r.id,
        status: r.status,
        api: "/api/admin/speakers",
        mail: "speaker",
        name: r.name,
        email: r.email,
        canApprove: hasPermission(role, "speakers", "approve"),
        nextHref: nextId ? `/admin/speakers/${nextId}` : null,
      }}
    />
  )
}
