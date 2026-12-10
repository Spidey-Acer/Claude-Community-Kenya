// Admin: full config for one event's Conversations page, plus its Q&A
// sessions. GET tolerates a missing ConversationsPage — the Impact Lab event
// uses Q&A sessions without ever attaching a Conversations page, and Peter
// needs to open/close its session from this same admin surface.
// See docs/superpowers/specs/2026-08-28-conversations-live-design.md.

import { NextRequest, NextResponse } from "next/server"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { createHandler } from "@/lib/api-handler"
import { revalidatePath } from "next/cache"
import { pageConfigUpdateSchema } from "@/lib/conversations/schemas"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  const check = await checkApiPermission("conversations", "view")
  if (!check.authorized) return check.response

  const { eventId } = await params
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      conversationsPage: true,
      questionSessions: { orderBy: { createdAt: "desc" } },
    },
  })
  if (!event) return NextResponse.json({ success: false, error: "Event not found" }, { status: 404 })

  const { conversationsPage, questionSessions, ...eventFields } = event
  return NextResponse.json({
    success: true,
    data: { event: eventFields, page: conversationsPage, sessions: questionSessions },
  })
}

export const PUT = createHandler<typeof pageConfigUpdateSchema, { eventId: string }>({
  resource: "conversations",
  action: "edit",
  schema: pageConfigUpdateSchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.conversationsPage.findUnique({ where: { eventId: params.eventId } })
    if (!existing) return NextResponse.json({ success: false, error: "No Conversations page attached to this event" }, { status: 404 })

    const updated = await prisma.conversationsPage.update({
      where: { eventId: params.eventId },
      data: {
        ...(body.heroHeadline !== undefined && { heroHeadline: body.heroHeadline }),
        ...(body.heroSubline !== undefined && { heroSubline: body.heroSubline }),
        ...(body.framingStats !== undefined && { framingStats: body.framingStats }),
        ...(body.tableQuestions !== undefined && { tableQuestions: body.tableQuestions }),
        ...(body.seedProblems !== undefined && { seedProblems: body.seedProblems }),
        ...(body.contributionsOpen !== undefined && { contributionsOpen: body.contributionsOpen }),
        ...(body.reportSummary !== undefined && { reportSummary: body.reportSummary }),
        ...(body.reportUrl !== undefined && { reportUrl: body.reportUrl }),
      },
    })

    const event = await prisma.event.findUnique({ where: { id: params.eventId }, select: { slug: true } })
    if (event) {
      revalidatePath("/conversations")
      revalidatePath(`/conversations/${event.slug}`)
    }

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "ConversationsPage",
      entityId: updated.id,
      changes: { eventId: params.eventId, fields: Object.keys(body) },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  },
})
