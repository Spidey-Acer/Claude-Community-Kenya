import { notFound } from "next/navigation"
import { ReviewRecord } from "@/components/admin/review/ReviewRecord"
import { WAITING_STATUSES, nextWaitingId } from "@/components/admin/review/queue"
import { auth } from "@/auth"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { formatDate } from "@/lib/utils"
import { VOLUNTEER_ROLE_LABELS } from "@/lib/volunteer-roles"

export const dynamic = "force-dynamic"

export default async function VolunteerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const session = await auth()
  const { id } = await params
  const r = await prisma.volunteerApplication.findUnique({ where: { id } })
  if (!r) notFound()
  const waiting = await prisma.volunteerApplication.findMany({
    where: { status: { in: [...WAITING_STATUSES] } },
    select: { id: true, createdAt: true },
  })
  const nextId = nextWaitingId(waiting, r)
  const role = (session?.user as { role?: string }).role as UserRole

  return (
    <ReviewRecord
      title={r.name}
      back={{ href: "/admin/volunteers", label: "All volunteer applications" }}
      facts={[
        ["Email", <a key="mail" href={`mailto:${r.email}`}>{r.email}</a>],
        ["Phone", r.phone],
        ["Role", VOLUNTEER_ROLE_LABELS[r.role] ?? r.role],
        ["Availability", r.availability],
        ["Received", formatDate(r.createdAt.toISOString())],
        ["Reviewed", r.reviewedAt ? formatDate(r.reviewedAt.toISOString()) : null],
        ["Review note", r.reviewNotes],
      ]}
      links={[["LinkedIn", r.linkedIn], ["GitHub", r.github], ["Twitter", r.twitter], ["Portfolio", r.portfolio]]}
      sections={[
        ["Experience", r.experience],
        ["Motivation", r.motivation],
      ]}
      decision={{
        id: r.id,
        status: r.status,
        api: "/api/admin/volunteers",
        mail: "volunteer",
        name: r.name,
        email: r.email,
        canApprove: hasPermission(role, "volunteers", "approve"),
        nextHref: nextId ? `/admin/volunteers/${nextId}` : null,
      }}
    />
  )
}
