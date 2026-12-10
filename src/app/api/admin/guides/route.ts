import { NextResponse } from "next/server"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { createHandler } from "@/lib/api-handler"
import { createGuideSchema, uniqueGuideSlug } from "@/lib/guides"
import { toSlug } from "@/lib/utils"

export async function GET() {
  const check = await checkApiPermission("guides", "view")
  if (!check.authorized) return check.response

  const guides = await prisma.guide.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  })

  return NextResponse.json({ success: true, data: guides })
}

export const POST = createHandler({
  resource: "guides",
  action: "create",
  schema: createGuideSchema,
  handler: async ({ request, user, body }) => {
    const { published, ...data } = body

    const base = toSlug(data.title) || "guide"
    const candidates = await prisma.guide.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    })
    const slug = uniqueGuideSlug(data.title, candidates.map((c) => c.slug))

    const guide = await prisma.guide.create({
      data: {
        ...data,
        slug,
        publishedAt: published ? new Date() : null,
      },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "CREATE",
      entity: "Guide",
      entityId: guide.id,
      changes: { title: data.title },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: guide }, { status: 201 })
  },
})
