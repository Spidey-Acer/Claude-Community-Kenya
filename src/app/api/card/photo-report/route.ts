/**
 * Logs why a photo did not reach the "I'm attending" card, for the server log
 * only. The photo stays on the phone, so without this a failure leaves no trace.
 * Signed-in guests only, to keep strangers out of the log; who sent it is
 * checked and then left out of the line.
 */
import { NextRequest, NextResponse } from "next/server"
import { getSessionUserId } from "@/lib/auth-helpers"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit } from "@/lib/rate-limit"
import { photoReportSchema } from "@/lib/attending/photo-report"

const LIMIT = { name: "CARD_PHOTO_REPORT", maxRequests: 30, windowInSeconds: 600 }

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  try {
    const userId = await getSessionUserId()
    if (!userId) return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 })

    // Per account, not per address: the whole room shares one address on the night.
    const limit = await rateLimit(request, { ...LIMIT, identifier: () => userId })
    if (!limit.success) return NextResponse.json({ success: false, error: "Too many requests" }, { status: 429, headers: limit.headers })

    const report = photoReportSchema.safeParse(await request.json().catch(() => null))
    if (!report.success) return NextResponse.json({ success: false, error: "Invalid report" }, { status: 400 })

    console.warn(JSON.stringify({ kind: "card-photo", ...report.data }))
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[card-photo] report not logged:", error)
    return NextResponse.json({ success: false, error: "Not logged" }, { status: 500 })
  }
}
