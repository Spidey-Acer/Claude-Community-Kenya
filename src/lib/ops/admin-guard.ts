/**
 * Guard for /api/admin/ops: the existing admin limit, then a signed-in
 * SUPER_ADMIN or ADMIN. The service key does not hold `dashboard`, so it is
 * refused.
 */
import { NextRequest, NextResponse } from "next/server"
import { checkApiPermission } from "@/lib/rbac"
import { rateLimit, RateLimits } from "@/lib/rate-limit"

export const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" }

function refuse(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", PRIVATE_HEADERS["Cache-Control"])
  return response
}

/** Returns the error response to send, or null when the caller may read. */
export async function rejectUnlessOpsReader(request: NextRequest): Promise<NextResponse | null> {
  const limit = await rateLimit(request, RateLimits.ADMIN)
  if (!limit.success) {
    return refuse(
      NextResponse.json({ success: false, error: "Too many requests" }, { status: 429, headers: limit.headers }),
    )
  }
  const check = await checkApiPermission("dashboard", "view")
  if (!check.authorized) return refuse(check.response)
  if (check.user.role !== "SUPER_ADMIN" && check.user.role !== "ADMIN") {
    return refuse(NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 }))
  }
  return null
}
