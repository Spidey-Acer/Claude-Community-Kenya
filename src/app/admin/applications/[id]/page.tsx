import { notFound } from "next/navigation"
import { ReviewRecord } from "@/components/admin/review/ReviewRecord"
import { WAITING_STATUSES, nextWaitingId } from "@/components/admin/review/queue"
import { auth } from "@/auth"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { formatDate } from "@/lib/utils"
import { AUDIENCE_LABELS, INTENT_LABELS, isAudience, type Intent } from "@/lib/karibu/types"

export const dynamic = "force-dynamic"

const audience = (value: string) => (isAudience(value) ? AUDIENCE_LABELS[value] : value)

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const session = await auth()
  const { id } = await params
  const r = await prisma.joinApplication.findUnique({ where: { id } })
  if (!r) notFound()
  const waiting = await prisma.joinApplication.findMany({
    where: { status: { in: [...WAITING_STATUSES] } },
    select: { id: true, createdAt: true },
  })
  const nextId = nextWaitingId(waiting, r)
  const role = (session?.user as { role?: string }).role as UserRole
  const interests = Array.isArray(r.interests) ? (r.interests as string[]) : []
  const github = r.github && !r.github.startsWith("http") ? `https://github.com/${r.github}` : r.github

  return (
    <ReviewRecord
      title={r.name}
      back={{ href: "/admin/applications", label: "All join applications" }}
      facts={[
        ["Email", <a key="mail" href={`mailto:${r.email}`}>{r.email}</a>],
        ["GitHub", r.github],
        ["Heard from", r.heardFrom],
        ["Karibu audience", r.karibuAudience ? audience(r.karibuAudience) : null],
        ["Karibu intent", r.karibuIntent ? (INTENT_LABELS[r.karibuIntent as Intent] ?? r.karibuIntent) : null],
        ["Received", formatDate(r.createdAt.toISOString())],
        ["Reviewed", r.reviewedAt ? formatDate(r.reviewedAt.toISOString()) : null],
        ["Review note", r.reviewNotes],
      ]}
      links={[["GitHub", github]]}
      sections={[
        ["Experience", r.experience],
        ["Why they want to join", r.reason],
        ...(interests.length ? [["Interests", interests.join(", ")] as [string, string]] : []),
      ]}
      decision={{
        id: r.id,
        status: r.status,
        api: "/api/admin/applications",
        mail: "join",
        name: r.name,
        email: r.email,
        canApprove: hasPermission(role, "applications", "approve"),
        nextHref: nextId ? `/admin/applications/${nextId}` : null,
      }}
    />
  )
}
