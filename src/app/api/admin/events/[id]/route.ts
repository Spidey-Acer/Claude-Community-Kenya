import { NextRequest, NextResponse } from "next/server"
import { checkApiPermission } from "@/lib/rbac"
import { hasBearerHeader } from "@/lib/service-token"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { actorFrom } from "@/lib/admin/common"
import { cleanEventUpdate, updateEvent, deleteEvent } from "@/lib/admin/events"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const check = await checkApiPermission("events", "view")
  if (!check.authorized) return check.response

  const { id } = await params
  const event = await prisma.event.findUnique({ where: { id } })
  if (!event) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

  return NextResponse.json({ success: true, data: event })
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const check = await checkApiPermission("events", "edit")
  if (!check.authorized) return check.response

  const { id } = await params

  let body: unknown
  try { body = await request.json() }
  catch { return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 }) }

  const validation = cleanEventUpdate(body)
  if (!validation.success) {
    return NextResponse.json({ success: false, error: "Validation failed", details: validation.error.issues }, { status: 400 })
  }

  // The nightly guest purge follows Event.date, so moving it can delete guest
  // rows, which the service key may not do. An unreadable count refuses.
  const newDate = validation.data.date
  if (hasBearerHeader(request.headers.get("authorization")) && newDate) {
    const existing = await prisma.event.findUnique({ where: { id }, select: { date: true } })
    if (existing && new Date(newDate).getTime() !== existing.date.getTime()) {
      const guests = await prisma.eventGuest.count({ where: { eventId: id } }).catch(() => null)
      if (guests !== 0) {
        return NextResponse.json(
          { success: false, error: "This event's date can only be changed by a signed-in person in the admin." },
          { status: 403 }
        )
      }
    }
  }

  const result = await updateEvent(id, validation.data, actorFrom(check.user, request), prisma)
  if (!result.ok) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

  return NextResponse.json({ success: true, data: result.record })
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const check = await checkApiPermission("events", "delete")
  if (!check.authorized) return check.response

  const { id } = await params
  const result = await deleteEvent(id, actorFrom(check.user, request), prisma)
  if (!result.ok) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

  return NextResponse.json({ success: true, message: "Event deleted" })
}
