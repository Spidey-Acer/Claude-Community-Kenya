import { NextResponse } from "next/server"
import { z } from "zod"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { createHandler } from "@/lib/api-handler"
import { zodSanitizeString, zodSanitizeUrl, zodSanitizeMultilineText } from "@/lib/input-sanitization"

const createSchema = z.object({
  url: z.string().url().transform(zodSanitizeUrl),
  thumbnailUrl: z.string().url().optional().nullable().transform(v => v ? zodSanitizeUrl(v) : null),
  alt: z.string().max(500).optional().nullable().transform(v => v ? zodSanitizeMultilineText(500)(v) : null),
  caption: z.string().max(1000).optional().nullable().transform(v => v ? zodSanitizeMultilineText(1000)(v) : null),
  photographer: z.string().max(100).optional().nullable().transform(v => v ? zodSanitizeString(v) : null),
  eventId: z.string().optional().nullable(),
  featured: z.boolean().default(false),
  order: z.number().int().min(0).default(0),
  takenAt: z.string().datetime().optional().nullable().transform(v => v ? new Date(v) : null),
})

export async function GET() {
  const check = await checkApiPermission("photos", "view")
  if (!check.authorized) return check.response

  const photos = await prisma.meetupPhoto.findMany({
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
    include: { event: { select: { id: true, title: true } } },
  })
  return NextResponse.json({ success: true, data: photos })
}

export const POST = createHandler({
  resource: "photos",
  action: "create",
  schema: createSchema,
  handler: async ({ body }) => {
    const photo = await prisma.meetupPhoto.create({ data: body })
    return NextResponse.json({ success: true, data: photo }, { status: 201 })
  },
})
