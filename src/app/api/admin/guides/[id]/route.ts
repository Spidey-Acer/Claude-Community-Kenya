import { NextResponse } from "next/server"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { updateGuideSchema } from "@/lib/guides"
import { deleteByUrl } from "@/lib/gallery/r2"

export const GET = createHandler({
  resource: "guides",
  action: "view",
  handler: async ({ params }) => {
    const guide = await prisma.guide.findUnique({ where: { id: params.id } })
    if (!guide) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    return NextResponse.json({ success: true, data: guide })
  },
})

export const PATCH = createHandler({
  resource: "guides",
  action: "edit",
  schema: updateGuideSchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.guide.findUnique({ where: { id: params.id } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const { published, ...data } = body

    const guide = await prisma.guide.update({
      where: { id: params.id },
      data: {
        ...data,
        ...(published === undefined
          ? {}
          : { publishedAt: published ? (existing.publishedAt ?? new Date()) : null }),
      },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: published && !existing.publishedAt ? "PUBLISH" : "UPDATE",
      entity: "Guide",
      entityId: params.id,
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: guide })
  },
})

export const DELETE = createHandler({
  resource: "guides",
  action: "delete",
  handler: async ({ request, user, params }) => {
    const existing = await prisma.guide.findUnique({ where: { id: params.id } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    await prisma.guide.delete({ where: { id: params.id } })

    await deleteByUrl(existing.fileUrl).catch(() => {})
    if (existing.coverUrl) await deleteByUrl(existing.coverUrl).catch(() => {})

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "Guide",
      entityId: params.id,
      changes: { title: existing.title },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, message: "Guide deleted" })
  },
})
