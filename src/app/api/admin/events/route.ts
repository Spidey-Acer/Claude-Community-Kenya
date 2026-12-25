import { NextRequest, NextResponse } from "next/server"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { actorFrom } from "@/lib/admin/common"
import { cleanEventCreate, createEvent } from "@/lib/admin/events"

export async function GET(request: NextRequest) {
  const check = await checkApiPermission("events", "view")
  if (!check.authorized) return check.response

  const { searchParams } = new URL(request.url)
  const page = parseInt(searchParams.get("page") ?? "1")
  const limit = parseInt(searchParams.get("limit") ?? "20")
  const skip = (page - 1) * limit

  const [items, total] = await Promise.all([
    prisma.event.findMany({ orderBy: { date: "desc" }, skip, take: limit }),
    prisma.event.count(),
  ])

  return NextResponse.json({
    success: true,
    data: items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  })
}

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const check = await checkApiPermission("events", "create")
  if (!check.authorized) return check.response

  let body: unknown
  try { body = await request.json() }
  catch { return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 }) }

  const validation = cleanEventCreate(body)
  if (!validation.success) {
    return NextResponse.json({ success: false, error: "Validation failed", details: validation.error.issues }, { status: 400 })
  }

  const { record } = await createEvent(validation.data, actorFrom(check.user, request), prisma)
  return NextResponse.json({ success: true, data: record }, { status: 201 })
}
