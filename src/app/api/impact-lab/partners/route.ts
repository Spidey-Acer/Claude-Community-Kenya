// POST /api/impact-lab/partners — an organisation brings a problem for an
// upcoming Impact Lab. No account needed: CSRF + a per-IP daily cap + a
// honeypot stand in for sign-in. Write-only by design: there is no public GET,
// and nothing stored here is ever rendered on a public page. Staff review
// happens in /admin/partners (src/app/api/admin/partners).

import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, RateLimits } from "@/lib/rate-limit"
import { sendPartnerApplicationNotification } from "@/lib/email"
import {
  PARTNER_ORG_TYPE_LABELS,
  fieldErrorsFrom,
  isHoneypotTripped,
  partnerApplicationSchema,
} from "@/lib/impact-lab/partner-application"

const RECEIVED_MESSAGE =
  "Thank you. We've received your problem and will be in touch by email if it fits an upcoming Impact Lab."

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const rateLimitResult = await rateLimit(request, RateLimits.PARTNER_APPLY)
  if (!rateLimitResult.success) {
    return NextResponse.json(
      { success: false, error: "Too many submissions from this network today. Please try again tomorrow." },
      { status: 429, headers: rateLimitResult.headers }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 })
  }

  // Same success shape and status as a real submission, without writing:
  // a different answer would tell a bot which field is the trap.
  if (isHoneypotTripped(body)) {
    return NextResponse.json({ success: true, message: RECEIVED_MESSAGE }, { status: 201 })
  }

  const validation = partnerApplicationSchema.safeParse(body)
  if (!validation.success) {
    return NextResponse.json(
      {
        success: false,
        error: "Please check the highlighted fields.",
        details: fieldErrorsFrom(validation.error),
      },
      { status: 400 }
    )
  }

  // Strip the honeypot key from what gets written.
  const { website: _honeypot, ...data } = validation.data
  void _honeypot

  try {
    await prisma.impactLabPartnerApplication.create({ data })
  } catch (error) {
    // Log the failure without the payload: it carries contact details.
    console.error("[PARTNER_APPLY] Failed to store application:", error instanceof Error ? error.message : error)
    return NextResponse.json(
      { success: false, error: "We couldn't save your submission. Please try again in a few minutes." },
      { status: 500 }
    )
  }

  // The row is saved; a mail outage must not turn that into a failure the
  // applicant would retry (and so duplicate).
  await sendPartnerApplicationNotification({
    orgName: data.orgName,
    orgTypeLabel: PARTNER_ORG_TYPE_LABELS[data.orgType],
    preferredCity: data.preferredCity,
  }).catch((error) => {
    console.error("[PARTNER_APPLY] Notification failed:", error instanceof Error ? error.message : error)
  })

  return NextResponse.json({ success: true, message: RECEIVED_MESSAGE }, { status: 201 })
}
