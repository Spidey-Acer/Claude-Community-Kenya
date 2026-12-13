// Admin: publish or clear the room's decided problem for a Conversations
// event. This is the "Saturday 5pm" action — gated on the "edit" action
// (not "approve") so MODERATOR, which only has "approve", cannot publish.
// See docs/superpowers/specs/2026-08-28-conversations-live-design.md.

import { NextResponse } from "next/server"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { Prisma } from "@/generated/prisma/client"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { revalidatePath } from "next/cache"
import { resultInputSchema, type ConversationsResult } from "@/lib/conversations/schemas"

async function revalidateConversationsPage(eventId: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { slug: true } })
  if (!event) return
  revalidatePath("/conversations")
  revalidatePath(`/conversations/${event.slug}`)
}

export const PUT = createHandler({
  resource: "conversations",
  action: "edit",
  schema: resultInputSchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.conversationsPage.findUnique({ where: { eventId: params.eventId } })
    if (!existing) return NextResponse.json({ success: false, error: "No Conversations page attached to this event" }, { status: 404 })

    const result: ConversationsResult = { ...body, publishedAt: new Date().toISOString() }

    const updated = await prisma.conversationsPage.update({
      where: { eventId: params.eventId },
      data: { result: result as unknown as Prisma.InputJsonValue },
    })

    await revalidateConversationsPage(params.eventId)

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "PUBLISH",
      entity: "ConversationsPage",
      entityId: updated.id,
      changes: { eventId: params.eventId, winner: result.winner.title },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  },
})

export const DELETE = createHandler({
  resource: "conversations",
  action: "edit",
  handler: async ({ request, user, params }) => {
    const existing = await prisma.conversationsPage.findUnique({ where: { eventId: params.eventId } })
    if (!existing) return NextResponse.json({ success: false, error: "No Conversations page attached to this event" }, { status: 404 })

    const updated = await prisma.conversationsPage.update({
      where: { eventId: params.eventId },
      data: { result: Prisma.DbNull },
    })

    await revalidateConversationsPage(params.eventId)

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "ConversationsPage",
      entityId: updated.id,
      changes: { eventId: params.eventId, result: "cleared" },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  },
})
