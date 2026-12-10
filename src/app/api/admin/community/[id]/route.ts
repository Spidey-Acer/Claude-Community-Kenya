import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { createHandler } from "@/lib/api-handler"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { zodSanitizeString, zodSanitizeMultilineText } from "@/lib/input-sanitization"

const updateSchema = z.object({
  title: z.string().min(5).max(150).transform(zodSanitizeString).optional(),
  shortDescription: z.string().min(20).max(300).transform(zodSanitizeString).optional(),
  fullDescription: z.string().max(5000).optional().transform(v => v ? zodSanitizeMultilineText(5000)(v) : undefined),
  url: z.string().url().optional().nullable(),
  repoUrl: z.string().url().optional().nullable(),
  installInstructions: z.string().max(3000).optional().nullable(),
  tags: z.array(z.string().max(30)).optional(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  reviewNotes: z.string().max(1000).optional(),
})

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const check = await checkApiPermission("community", "view")
  if (!check.authorized) return check.response

  const { id } = await params
  const submission = await prisma.communitySubmission.findUnique({
    where: { id },
    include: { comments: true },
  })
  if (!submission) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

  return NextResponse.json({ success: true, data: submission })
}

export const PATCH = createHandler({
  resource: "community",
  action: "approve",
  schema: updateSchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.communitySubmission.findUnique({ where: { id: params.id } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const statusChanged = body.status && body.status !== existing.status
    const reviewFields = statusChanged && (body.status === "APPROVED" || body.status === "REJECTED")
      ? { reviewedBy: user.id, reviewedAt: new Date() }
      : {}

    const updated = await prisma.communitySubmission.update({
      where: { id: params.id },
      data: {
        ...body,
        ...reviewFields,
      },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "CommunitySubmission",
      entityId: params.id,
      changes: { ...(body.status ? { status: body.status } : {}), ...(body.title ? { title: body.title } : {}) },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  },
})

export const DELETE = createHandler({
  resource: "community",
  action: "delete",
  handler: async ({ request, user, params }) => {
    const existing = await prisma.communitySubmission.findUnique({ where: { id: params.id } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    await prisma.communitySubmission.delete({ where: { id: params.id } })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "CommunitySubmission",
      entityId: params.id,
      changes: { title: existing.title },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, message: "Submission deleted" })
  },
})
