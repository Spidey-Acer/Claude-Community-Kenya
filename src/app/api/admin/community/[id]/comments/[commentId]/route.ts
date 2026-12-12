import { NextResponse } from "next/server"
import { z } from "zod"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"

const updateCommentSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
})

export const PATCH = createHandler<typeof updateCommentSchema, { id: string; commentId: string }>({
  resource: "community",
  action: "approve",
  schema: updateCommentSchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.communityComment.findFirst({
      where: { id: params.commentId, submissionId: params.id },
    })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const updated = await prisma.communityComment.update({
      where: { id: params.commentId },
      data: {
        status: body.status,
        reviewedBy: user.id,
        reviewedAt: new Date(),
      },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "CommunityComment",
      entityId: params.commentId,
      changes: { status: body.status },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  },
})

export const DELETE = createHandler<undefined, { id: string; commentId: string }>({
  resource: "community",
  action: "delete",
  handler: async ({ request, user, params }) => {
    const existing = await prisma.communityComment.findFirst({
      where: { id: params.commentId, submissionId: params.id },
    })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    await prisma.communityComment.delete({ where: { id: params.commentId } })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "CommunityComment",
      entityId: params.commentId,
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, message: "Comment deleted" })
  },
})
