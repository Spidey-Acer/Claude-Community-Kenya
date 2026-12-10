import { NextResponse } from "next/server"
import { z } from "zod"
import { createHandler } from "@/lib/api-handler"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { zodSanitizeString, zodSanitizeUrl, zodSanitizeMultilineText } from "@/lib/input-sanitization"

const createSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/, "Slug must be lowercase letters, numbers, and hyphens (2-60 chars)").optional().nullable(),
  name: z.string().min(2).max(100).transform(zodSanitizeString),
  role: z.string().min(2).max(100).transform(zodSanitizeString),
  tagline: z.string().max(120).optional().nullable().transform(v => v ? zodSanitizeString(v) : null),
  location: z.string().max(80).optional().nullable().transform(v => v ? zodSanitizeString(v) : null),
  bio: z.string().min(10).max(1000).transform(zodSanitizeMultilineText(1000)),
  longBio: z.string().max(5000).optional().nullable().transform(v => v ? zodSanitizeMultilineText(5000)(v) : null),
  linkedIn: z.string().url().optional().nullable().transform(v => v ? zodSanitizeUrl(v) : null),
  github: z.string().url().optional().nullable().transform(v => v ? zodSanitizeUrl(v) : null),
  twitter: z.string().url().optional().nullable().transform(v => v ? zodSanitizeUrl(v) : null),
  website: z.string().url().optional().nullable().transform(v => v ? zodSanitizeUrl(v) : null),
  avatar: z.string().url().optional().nullable().transform(v => v ? zodSanitizeUrl(v) : null),
  order: z.number().int().min(0).default(0),
  active: z.boolean().default(true),
  featured: z.boolean().default(false),
})

export async function GET() {
  const check = await checkApiPermission("team", "view")
  if (!check.authorized) return check.response

  const members = await prisma.teamMember.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }] })
  return NextResponse.json({ success: true, data: members })
}

export const POST = createHandler({
  resource: "team",
  action: "create",
  schema: createSchema,
  handler: async ({ body }) => {
    const member = await prisma.teamMember.create({ data: body })
    return NextResponse.json({ success: true, data: member }, { status: 201 })
  },
})
