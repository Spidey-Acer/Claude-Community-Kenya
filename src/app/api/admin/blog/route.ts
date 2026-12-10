import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { createHandler } from "@/lib/api-handler"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { zodSanitizeString, zodSanitizeMultilineText } from "@/lib/input-sanitization"
import { toSlug } from "@/lib/utils"
import { BlogStatus, Audience, Intent } from "@/generated/prisma/client"

const blogSchema = z.object({
  title: z.string().min(3).max(200).transform(zodSanitizeString),
  excerpt: z.string().min(10).max(500).transform(zodSanitizeString),
  content: z.string().min(50).transform(zodSanitizeMultilineText()),
  author: z.string().max(100).transform(zodSanitizeString),
  tags: z.array(z.string().max(50).transform(zodSanitizeString)).max(10),
  status: z.nativeEnum(BlogStatus).default("DRAFT"),
  featured: z.boolean().optional().default(false),
  readingTime: z.number().int().min(1).optional(),
  audiences: z.array(z.nativeEnum(Audience)).optional(),
  intents: z.array(z.nativeEnum(Intent)).optional(),
})

export async function GET(request: NextRequest) {
  const check = await checkApiPermission("blog", "view")
  if (!check.authorized) return check.response

  const { searchParams } = new URL(request.url)
  const page = parseInt(searchParams.get("page") ?? "1")
  const limit = parseInt(searchParams.get("limit") ?? "20")
  const skip = (page - 1) * limit

  const [items, total] = await Promise.all([
    prisma.blogPost.findMany({ orderBy: { createdAt: "desc" }, skip, take: limit }),
    prisma.blogPost.count(),
  ])

  return NextResponse.json({
    success: true,
    data: items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  })
}

export const POST = createHandler({
  resource: "blog",
  action: "create",
  schema: blogSchema,
  handler: async ({ request, user, body }) => {
    const slug = toSlug(body.title) + "-" + Date.now().toString(36)

    const post = await prisma.blogPost.create({
      data: {
        ...body,
        slug,
        authorId: user.id,
        publishedAt: body.status === "PUBLISHED" ? new Date() : null,
      },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "CREATE",
      entity: "BlogPost",
      entityId: post.id,
      changes: { title: body.title },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: post }, { status: 201 })
  },
})
