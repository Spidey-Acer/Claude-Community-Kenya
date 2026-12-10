import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { createHandler } from "@/lib/api-handler"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { MessageStatus } from "@/generated/prisma/client"
import { PHOTO_REMOVAL_SUBJECT } from "@/lib/photo-removal"

const updateSchema = z.object({
  status: z.nativeEnum(MessageStatus),
  replyText: z.string().max(5000).optional(),
})

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const check = await checkApiPermission("contact", "view")
  if (!check.authorized) return check.response

  const { id } = await params
  const item = await prisma.contactMessage.findUnique({ where: { id } })
  if (!item) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

  return NextResponse.json({ success: true, data: item })
}

export const PATCH = createHandler({
  resource: "contact",
  action: "edit",
  schema: updateSchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.contactMessage.findUnique({ where: { id: params.id } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const updateData: Record<string, unknown> = {
      status: body.status,
    }

    if (body.replyText !== undefined) {
      updateData.replyText = body.replyText
    }

    if (body.status === "REPLIED") {
      updateData.repliedAt = new Date()
    }

    const updated = await prisma.contactMessage.update({
      where: { id: params.id },
      data: updateData,
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "ContactMessage",
      entityId: params.id,
      changes: {
        status: { from: existing.status, to: body.status },
        ...(body.replyText ? { replyText: body.replyText } : {}),
      },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  },
})

export const DELETE = createHandler({
  resource: "contact",
  action: "delete",
  handler: async ({ request, user, params }) => {
    const existing = await prisma.contactMessage.findUnique({
      where: { id: params.id },
      select: { id: true, subject: true },
    })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    await prisma.contactMessage.delete({ where: { id: params.id } })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "ContactMessage",
      entityId: params.id,
      changes: { photoRemoval: existing.subject === PHOTO_REMOVAL_SUBJECT },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true })
  },
})
