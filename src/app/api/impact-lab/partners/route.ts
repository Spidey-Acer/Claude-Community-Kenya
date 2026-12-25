/**
 * POST /api/impact-lab/partners: an organisation brings a problem for an
 * Impact Lab (/impact-lab/partner). No account needed: CSRF, a per-IP daily
 * cap, a 16 KB body cap and a honeypot stand in for sign-in.
 *
 * Write-only by design: there is no GET (Next answers 405), success is one
 * fixed message, and every error message is our own fixed wording, so nothing
 * the applicant typed is ever sent back. No IP address or user id is stored,
 * and the logs carry an error's name and code, never the submission (a Prisma
 * error message can quote the values it was given).
 */

import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, RateLimits, allowPublicFormMail } from "@/lib/rate-limit"
import { sendPartnerApplicationNotice } from "@/lib/email"
import {
  PARTNER_BODY_MAX_BYTES,
  PARTNER_CONSENT_VERSION,
  PARTNER_HONEYPOT_FIELD,
  PARTNER_RECEIVED_MESSAGE,
  PARTNER_REPEAT_WINDOW_HOURS,
  PARTNER_SECTOR_LABELS,
  fieldErrorsFrom,
  isHoneypotTripped,
  partnerApplicationSchema,
  partnerErrorTag as errorTag,
} from "@/lib/impact-lab/partner-application"

const LOG = "[PARTNER_APPLY]"

/** A fresh response each time: a Response body can only be read once. */
function fail(status: number, error: string, extra: Record<string, unknown> = {}, headers?: Record<string, string>) {
  return NextResponse.json({ success: false, error, ...extra }, { status, headers })
}

function received() {
  return NextResponse.json({ success: true, message: PARTNER_RECEIVED_MESSAGE }, { status: 201 })
}

/** Reads the body as text, refusing anything over the cap by header or by size. */
async function readCappedBody(request: NextRequest): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"))
  if (Number.isFinite(declared) && declared > PARTNER_BODY_MAX_BYTES) return null
  const text = await request.text()
  return Buffer.byteLength(text, "utf8") > PARTNER_BODY_MAX_BYTES ? null : text
}

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  let limit: Awaited<ReturnType<typeof rateLimit>>
  try {
    limit = await rateLimit(request, RateLimits.PARTNER_APPLY)
  } catch (error) {
    console.error(`${LOG} Rate limiter unavailable:`, errorTag(error))
    return fail(503, "The form is busy right now. Please try again in a few minutes.")
  }
  if (!limit.success) {
    return fail(429, "Too many submissions from this network today. Please try again tomorrow.", {}, limit.headers)
  }

  let text: string | null
  try {
    text = await readCappedBody(request)
  } catch {
    return fail(400, "Invalid request body.")
  }
  if (text === null) return fail(413, "This submission is too long. Please shorten it and try again.")

  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return fail(400, "Invalid request body.")
  }

  // Same answer as a real submission, so a bot cannot tell which field is the trap.
  if (isHoneypotTripped(body)) return received()

  const validation = partnerApplicationSchema.safeParse(body)
  if (!validation.success) {
    return fail(400, "Please check the highlighted fields.", { details: fieldErrorsFrom(validation.error) })
  }

  const { [PARTNER_HONEYPOT_FIELD]: _honeypot, consent: _consent, ...fields } = validation.data
  void _honeypot
  void _consent

  let id: string
  try {
    // A repeat from the same email within 24 hours gets the same success and no new row.
    const since = new Date(Date.now() - PARTNER_REPEAT_WINDOW_HOURS * 60 * 60 * 1000)
    const earlier = await prisma.impactLabPartnerApplication.findFirst({
      where: { email: fields.email, createdAt: { gte: since } },
      select: { id: true },
    })
    if (earlier) return received()

    const created = await prisma.impactLabPartnerApplication.create({
      data: { ...fields, consentAt: new Date(), consentVersion: PARTNER_CONSENT_VERSION },
      select: { id: true },
    })
    id = created.id
  } catch (error) {
    console.error(`${LOG} Could not store an application:`, errorTag(error))
    return fail(500, "We could not save this. Please try again in a few minutes.")
  }

  // The row is saved: a mail outage must not become a failure the applicant
  // would retry.
  if (await allowPublicFormMail(request, "notice")) {
    await sendPartnerApplicationNotice({
      id,
      orgName: fields.orgName,
      sectorLabel: PARTNER_SECTOR_LABELS[fields.sector],
    }).catch((error: unknown) => {
      console.error(`${LOG} Team notice failed:`, errorTag(error))
    })
  }

  return received()
}
