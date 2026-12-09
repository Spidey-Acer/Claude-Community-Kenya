/**
 * Shared guard for the Vercel cron routes that delete data. Fails closed: no
 * CRON_SECRET configured is a 500, a missing or wrong Authorization header is
 * a 401, and in either case the caller must stop before touching the database.
 */
import { timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"

/** Constant-time bearer check; a different length is a mismatch, never compared. */
function hasValidBearer(header: string | null, secret: string): boolean {
  if (header === null) return false
  const given = Buffer.from(header)
  const expected = Buffer.from(`Bearer ${secret}`)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/** Returns the error response to send, or null when the request is the cron. */
export function rejectUnlessCron(request: Request): NextResponse | null {
  // A secret of only spaces counts as unset.
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) {
    return NextResponse.json(
      { success: false, error: "CRON_SECRET is not configured" },
      { status: 500 },
    )
  }
  if (!hasValidBearer(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
  }
  return null
}
