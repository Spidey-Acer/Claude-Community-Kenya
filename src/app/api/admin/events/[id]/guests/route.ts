/**
 * Admin guest-list routes for the "I'm attending" card.
 *
 * POST   merge or replace the event's Luma guest list (permission events:edit)
 * DELETE wipe every guest row for the event          (permission events:delete)
 *
 * Status is normalised to approved or other. Emails are hashed here and the raw value is discarded in the same request:
 * only the HMAC is written, and neither the audit entry nor any response
 * carries a row, only counts. A missing ATTENDING_HMAC_KEY fails closed
 * before anything is stored.
 */
import { NextResponse } from "next/server"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { hmacEmail, MissingHmacKeyError } from "@/lib/attending/hmac-email"
import { guestUploadSchema, normalizeApprovalStatus } from "@/lib/attending/guest-upload-schema"

interface HashedGuest {
  emailHmac: string
  approvalStatus: string
}

function fail(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status })
}

/** Hashes each row, last occurrence of an email wins. Throws MissingHmacKeyError. */
function hashGuests(rows: { email: string; status: string }[]): HashedGuest[] {
  const byHmac = new Map<string, HashedGuest>()
  for (const row of rows) {
    const emailHmac = hmacEmail(row.email)
    byHmac.set(emailHmac, { emailHmac, approvalStatus: normalizeApprovalStatus(row.status) })
  }
  return [...byHmac.values()]
}

/** Groups hashed guests by status so each status is one updateMany. */
function groupByStatus(guests: HashedGuest[]): Map<string, string[]> {
  const groups = new Map<string, string[]>()
  for (const guest of guests) {
    const list = groups.get(guest.approvalStatus) ?? []
    list.push(guest.emailHmac)
    groups.set(guest.approvalStatus, list)
  }
  return groups
}

/** Writes in one transaction. Replace deletes first; merge never deletes. Counts only. */
async function writeGuests(eventId: string, mode: "merge" | "replace", guests: HashedGuest[]) {
  const importedAt = new Date()
  const groups = groupByStatus(guests)
  const wipe = mode === "replace" ? [prisma.eventGuest.deleteMany({ where: { eventId } })] : []
  const results = await prisma.$transaction([
    ...wipe,
    prisma.eventGuest.createMany({
      data: guests.map((guest) => ({ eventId, importedAt, ...guest })),
      skipDuplicates: true,
    }),
    ...[...groups].map(([approvalStatus, emailHmacs]) =>
      prisma.eventGuest.updateMany({
        where: { eventId, emailHmac: { in: emailHmacs } },
        data: { approvalStatus, importedAt },
      }),
    ),
  ])
  const deleted = wipe.length > 0 ? results[0].count : 0
  const created = results[wipe.length].count
  return { deleted, created, updated: guests.length - created }
}

export const POST = createHandler<typeof guestUploadSchema, { id: string }>({
  resource: "events",
  action: "edit",
  schema: guestUploadSchema,
  rateLimit: { name: "attending-upload", maxRequests: 10, windowInSeconds: 3600 },
  handler: async ({ request, user, params, body }) => {
    const event = await prisma.event.findUnique({ where: { id: params.id }, select: { id: true } })
    if (!event) return fail("Not found", 404)

    let guests: HashedGuest[]
    try {
      guests = hashGuests(body.guests)
    } catch (error) {
      if (error instanceof MissingHmacKeyError) return fail("Guest list is not configured", 503)
      throw error
    }

    let result: Awaited<ReturnType<typeof writeGuests>>
    try {
      result = await writeGuests(params.id, body.mode, guests)
    } catch (error) {
      console.error("attending guest write failed:", error instanceof Error ? error.name : "unknown")
      return fail("Could not save the guest list", 500)
    }
    await logAudit({
      userId: user.id,
      userName: user.name,
      action: "UPDATE",
      entity: "EventGuest",
      entityId: params.id,
      changes: { mode: body.mode, received: body.guests.length, ...result },
      ...getRequestMetadata(request),
    })
    return NextResponse.json({ success: true, mode: body.mode, ...result })
  },
})

export const DELETE = createHandler<undefined, { id: string }>({
  resource: "events",
  action: "delete",
  rateLimit: { name: "attending-wipe", maxRequests: 10, windowInSeconds: 3600 },
  handler: async ({ request, user, params }) => {
    const event = await prisma.event.findUnique({ where: { id: params.id }, select: { id: true } })
    if (!event) return fail("Not found", 404)

    const { count } = await prisma.eventGuest.deleteMany({ where: { eventId: params.id } })
    await logAudit({
      userId: user.id,
      userName: user.name,
      action: "DELETE",
      entity: "EventGuest",
      entityId: params.id,
      changes: { deleted: count },
      ...getRequestMetadata(request),
    })
    return NextResponse.json({ success: true, deleted: count })
  },
})
