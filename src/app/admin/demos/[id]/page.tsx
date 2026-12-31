import { notFound } from "next/navigation"
import { ReviewRecord } from "@/components/admin/review/ReviewRecord"
import { WAITING_STATUSES, nextWaitingId } from "@/components/admin/review/queue"
import { auth } from "@/auth"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { formatDate } from "@/lib/utils"
import { decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function DemoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const session = await auth()
  const { id } = await params
  const r = await prisma.demoRequest.findUnique({ where: { id } })
  if (!r) notFound()
  const waiting = await prisma.demoRequest.findMany({
    where: { status: { in: [...WAITING_STATUSES] } },
    select: { id: true, createdAt: true },
  })
  const nextId = nextWaitingId(waiting, r)
  const role = (session?.user as { role?: string }).role as UserRole
  const event = await prisma.event.findUnique({ where: { id: r.eventId }, select: { title: true, slug: true } })

  return (
    <ReviewRecord
      title={r.projectTitle}
      back={{ href: "/admin/demos", label: "All demo requests" }}
      facts={[
        ["Presenter", r.name],
        ["Email", <a key="mail" href={`mailto:${r.email}`}>{r.email}</a>],
        ["Length", `${r.estimatedTime} min`],
        ["Event", event && <a key="event" className="inline-flex min-h-11 items-center" href={`/events/${event.slug}`}>{decodeStored(event.title)}</a>],
        ["Display order", r.displayOrder],
        ["Received", formatDate(r.createdAt.toISOString())],
        ["Reviewed", r.reviewedAt ? formatDate(r.reviewedAt.toISOString()) : null],
        ["Review note", r.reviewNotes],
      ]}
      links={[["Live demo", r.demoUrl], ["Repository", r.repoUrl]]}
      sections={[
        ["Description", r.description],
      ]}
      decision={{
        id: r.id,
        status: r.status,
        api: "/api/admin/demos",
        mail: "demo",
        name: r.name,
        email: r.email,
        canApprove: hasPermission(role, "demos", "approve"),
        nextHref: nextId ? `/admin/demos/${nextId}` : null,
      }}
    />
  )
}
