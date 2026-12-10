// Admin: list events for the attach flow, and attach a ConversationsPage to
// one. See docs/superpowers/specs/2026-08-28-conversations-live-design.md.

import { NextResponse } from "next/server"
import { createHandler } from "@/lib/api-handler"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { attachPageSchema } from "@/lib/conversations/schemas"
import { DEFAULT_TABLE_QUESTIONS } from "@/lib/conversations/constants"

export async function GET() {
  const check = await checkApiPermission("conversations", "view")
  if (!check.authorized) return check.response

  const events = await prisma.event.findMany({
    orderBy: [{ date: "desc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      date: true,
      venue: true,
      type: true,
      conversationsPage: { select: { id: true, contributionsOpen: true, result: true } },
    },
  })

  const sorted = [...events].sort((a, b) => {
    if (a.type === "CONVERSATIONS" && b.type !== "CONVERSATIONS") return -1
    if (a.type !== "CONVERSATIONS" && b.type === "CONVERSATIONS") return 1
    return 0
  })

  return NextResponse.json({ success: true, data: sorted })
}

export const POST = createHandler({
  resource: "conversations",
  action: "create",
  schema: attachPageSchema,
  handler: async ({ request, user, body }) => {
    const event = await prisma.event.findUnique({ where: { id: body.eventId }, select: { id: true, title: true } })
    if (!event) return NextResponse.json({ success: false, error: "Event not found" }, { status: 404 })

    const existing = await prisma.conversationsPage.findUnique({ where: { eventId: body.eventId } })
    if (existing) {
      return NextResponse.json({ success: false, error: "This event already has a Conversations page" }, { status: 409 })
    }

    const page = await prisma.conversationsPage.create({
      data: {
        eventId: body.eventId,
        heroHeadline: body.heroHeadline ?? event.title,
        heroSubline: body.heroSubline ?? "",
        framingStats: body.framingStats ?? [],
        tableQuestions: body.tableQuestions ?? DEFAULT_TABLE_QUESTIONS,
        seedProblems: body.seedProblems ?? [],
        contributionsOpen: body.contributionsOpen ?? true,
      },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "CREATE",
      entity: "ConversationsPage",
      entityId: page.id,
      changes: { eventId: body.eventId, eventTitle: event.title },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: page }, { status: 201 })
  },
})
