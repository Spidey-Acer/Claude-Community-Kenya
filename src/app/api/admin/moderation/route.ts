// Admin: the combined moderation queue for Conversations Live — EventQuestion
// and EventContribution rows share a status enum but live in separate tables,
// so this route merges them into one feed tagged by `kind`.
// See docs/superpowers/specs/2026-08-28-conversations-live-design.md.

import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { createHandler } from "@/lib/api-handler"
import { moderationPatchSchema } from "@/lib/conversations/schemas"
import type { SubmissionModerationStatus } from "@/generated/prisma/client"

const moderationStatusSchema = z.enum(["PENDING", "APPROVED", "FEATURED", "REJECTED"])

interface QueueRow {
  kind: "question" | "contribution"
  id: string
  body: string
  submitterName: string
  county: string
  status: SubmissionModerationStatus
  createdAt: Date
  eventId: string
  eventTitle: string
  context: string
}

export const GET = createHandler({
  resource: "conversations",
  action: "view",
  handler: async ({ request }) => {
    const { searchParams } = new URL(request.url)
    const statusParam = searchParams.get("status")
    const statusResult = moderationStatusSchema.safeParse(statusParam ?? "PENDING")
    if (!statusResult.success) {
      return NextResponse.json({ success: false, error: "Invalid status" }, { status: 400 })
    }
    const status: SubmissionModerationStatus = statusResult.data
    const eventId = searchParams.get("eventId") ?? undefined

    const [questions, contributions, questionCounts, contributionCounts] = await Promise.all([
      prisma.eventQuestion.findMany({
        where: { status, ...(eventId && { session: { eventId } }) },
        include: { session: { include: { event: { select: { id: true, title: true } } } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.eventContribution.findMany({
        where: { status, ...(eventId && { eventId }) },
        include: { event: { select: { id: true, title: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.eventQuestion.groupBy({
        by: ["status"],
        _count: { _all: true },
        orderBy: { status: "asc" },
        where: eventId ? { session: { eventId } } : undefined,
      }),
      prisma.eventContribution.groupBy({
        by: ["status"],
        _count: { _all: true },
        orderBy: { status: "asc" },
        where: eventId ? { eventId } : undefined,
      }),
    ])

    const rows: QueueRow[] = [
      ...questions.map((q) => ({
        kind: "question" as const,
        id: q.id,
        body: q.body,
        submitterName: q.submitterName,
        county: q.county,
        status: q.status,
        createdAt: q.createdAt,
        eventId: q.session.event.id,
        eventTitle: q.session.event.title,
        context: q.session.title,
      })),
      ...contributions.map((c) => ({
        kind: "contribution" as const,
        id: c.id,
        body: c.body,
        submitterName: c.submitterName,
        county: c.county,
        status: c.status,
        createdAt: c.createdAt,
        eventId: c.event.id,
        eventTitle: c.event.title,
        context: c.questionKey,
      })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

    const counts: Record<string, number> = {}
    for (const group of [...questionCounts, ...contributionCounts]) {
      counts[group.status] = (counts[group.status] ?? 0) + group._count._all
    }

    return NextResponse.json({ success: true, data: rows, counts })
  },
})

export const PATCH = createHandler({
  resource: "conversations",
  action: "approve",
  schema: moderationPatchSchema,
  handler: async ({ request, user, body }) => {
    const { kind, id, status } = body

    const updated = kind === "question"
      ? await prisma.eventQuestion.update({ where: { id }, data: { status }, select: { id: true, status: true } }).catch(() => null)
      : await prisma.eventContribution.update({ where: { id }, data: { status }, select: { id: true, status: true } }).catch(() => null)

    if (!updated) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: kind === "question" ? "EventQuestion" : "EventContribution",
      entityId: id,
      changes: { status, kind },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  },
})
