// Admin: create and open/close/edit EventQuestionSession rows ("Ask
// Anthropic's team"). Flat route — PATCH carries the session id in the body.
// See docs/superpowers/specs/2026-08-28-conversations-live-design.md.

import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { sessionCreateSchema, sessionPatchSchema } from "@/lib/conversations/schemas"

export const POST = createHandler({
  resource: "conversations",
  action: "create",
  schema: sessionCreateSchema,
  handler: async ({ request, user, body }) => {
    const event = await prisma.event.findUnique({ where: { id: body.eventId }, select: { id: true, slug: true } })
    if (!event) return NextResponse.json({ success: false, error: "Event not found" }, { status: 404 })

    const session = await prisma.eventQuestionSession.create({
      data: { eventId: body.eventId, title: body.title, prompt: body.prompt, isOpen: body.isOpen },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "CREATE",
      entity: "EventQuestionSession",
      entityId: session.id,
      changes: { eventId: body.eventId, title: body.title },
      ...getRequestMetadata(request),
    })

    revalidatePath(`/events/${event.slug}`)

    return NextResponse.json({ success: true, data: session }, { status: 201 })
  },
})

export const PATCH = createHandler({
  resource: "conversations",
  action: "edit",
  schema: sessionPatchSchema,
  handler: async ({ request, user, body }) => {
    const { id, ...updates } = body

    const existing = await prisma.eventQuestionSession.findUnique({
      where: { id },
      include: { event: { select: { slug: true } } },
    })
    if (!existing) return NextResponse.json({ success: false, error: "Session not found" }, { status: 404 })

    const updated = await prisma.eventQuestionSession.update({
      where: { id },
      data: {
        ...(updates.title !== undefined && { title: updates.title }),
        ...(updates.prompt !== undefined && { prompt: updates.prompt }),
        ...(updates.isOpen !== undefined && { isOpen: updates.isOpen }),
      },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "EventQuestionSession",
      entityId: id,
      changes: updates,
      ...getRequestMetadata(request),
    })

    revalidatePath(`/events/${existing.event.slug}`)

    return NextResponse.json({ success: true, data: updated })
  },
})
