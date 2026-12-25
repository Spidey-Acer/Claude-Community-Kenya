import { notFound } from "next/navigation"
import { ReviewRecord } from "@/components/admin/review/ReviewRecord"
import { WAITING_STATUSES, nextWaitingId } from "@/components/admin/review/queue"
import { auth } from "@/auth"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { formatDate } from "@/lib/utils"

export const dynamic = "force-dynamic"

const STAGE_LABELS: Record<string, string> = { IDEA: "Idea", MVP: "MVP", GROWING: "Growing" }

export default async function IdeaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const session = await auth()
  const { id } = await params
  const r = await prisma.ideaSubmission.findUnique({ where: { id } })
  if (!r) notFound()
  const waiting = await prisma.ideaSubmission.findMany({
    where: { status: { in: [...WAITING_STATUSES] } },
    select: { id: true, createdAt: true },
  })
  const nextId = nextWaitingId(waiting, r)
  const role = (session?.user as { role?: string }).role as UserRole
  const roles = Array.isArray(r.seekingRoles) ? (r.seekingRoles as string[]) : []
  const stack = Array.isArray(r.techStack) ? (r.techStack as string[]) : []

  return (
    <ReviewRecord
      title={r.title}
      back={{ href: "/admin/ideas", label: "All ideas" }}
      facts={[
        ["Contact", r.contactName],
        ["Email", <a key="mail" href={`mailto:${r.contactEmail}`}>{r.contactEmail}</a>],
        ["Stage", STAGE_LABELS[r.stage] ?? r.stage],
        ["Timeline", r.timeline],
        ["Received", formatDate(r.createdAt.toISOString())],
        ["Reviewed", r.reviewedAt ? formatDate(r.reviewedAt.toISOString()) : null],
        ["Review note", r.reviewNotes],
      ]}
      links={[["LinkedIn", r.linkedIn], ["GitHub", r.github], ["Website", r.website]]}
      sections={[
        ["The project", r.description],
        ["Looking for", roles.join(", ") || "Nothing listed."],
        ...(stack.length ? [["Tech stack", stack.join(", ")] as [string, string]] : []),
      ]}
      decision={{
        id: r.id,
        status: r.status,
        api: "/api/admin/ideas",
        mail: "idea",
        name: r.contactName,
        email: r.contactEmail,
        canApprove: hasPermission(role, "ideas", "approve"),
        nextHref: nextId ? `/admin/ideas/${nextId}` : null,
      }}
    />
  )
}
