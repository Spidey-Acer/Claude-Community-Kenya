import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, RateLimits } from "@/lib/rate-limit"
import { guardClosedCohort } from "@/lib/impact-lab/cohort-guard"
import { validCohort } from "@/lib/impact-lab/event-lifecycle"
import { formatForCohort } from "@/lib/impact-lab/event-format"
import { isAddressProven } from "@/lib/guest/proof"
import type { ImpactLabParticipant } from "@/generated/prisma/client"
import { openRegistrationEvent, resolveMemberEvent } from "@/lib/impact-lab/event-store"
import {
  checkMemberAccess,
  memberProfileSchema,
  toMemberProfile,
} from "@/lib/impact-lab/member"

/**
 * Track-change-only update: a participant may swap their declared track from
 * the dashboard at any time (including after teams are revealed), without
 * resubmitting — or risking overwriting — the rest of their profile. A body
 * whose only key is `interests` takes this branch instead of the full
 * `memberProfileSchema`; anything else (extra keys, wrong type) falls through
 * to the full-profile validation below, which will reject it normally.
 */
const trackOnlySchema = z.object({
  interests: z
    .array(z.string().max(80))
    .max(30)
    .transform((values) => values.map((v) => v.trim()).filter(Boolean)),
})

function isTrackOnlyPayload(body: unknown): body is { interests: unknown } {
  return (
    typeof body === "object" &&
    body !== null &&
    Object.keys(body).length === 1 &&
    "interests" in body
  )
}

/**
 * The row as this account may see it. A row is matched by address, and an
 * account that never proved the address may hold someone else's: the phone
 * number stays out for it.
 */
async function shownProfile(row: ImpactLabParticipant, account: { userId: string; email: string }) {
  const profile = toMemberProfile(row)
  return (await isAddressProven(account.userId, account.email)) ? profile : { ...profile, phone: null }
}

/**
 * A member's own hackathon matching profile for their event, matched by
 * session email. GET/PUT operate on a row the admin Luma import created (or
 * a self-registration created); POST lets a signed-in member create that row
 * themselves when no import exists — see the POST doc below for why that's
 * safe to open up.
 */

export async function GET(request: NextRequest) {
  const check = await checkMemberAccess()
  if (!check.authorized) return check.response

  const memberEvent = await resolveMemberEvent(
    check.email,
    check.userId,
    validCohort(new URL(request.url).searchParams.get("cohort"))
  )
  if (!memberEvent) {
    return NextResponse.json({ success: true, registered: false })
  }

  const row = await prisma.impactLabParticipant.findUnique({
    where: { id: memberEvent.participantId },
  })
  if (!row) {
    return NextResponse.json({ success: true, registered: false })
  }

  return NextResponse.json({
    success: true,
    registered: true,
    profile: await shownProfile(row, check),
    eventName: memberEvent.name,
    eventCohort: memberEvent.cohort,
  })
}

export async function PUT(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const rl = await rateLimit(request, RateLimits.MEMBER_ACTION)
  if (!rl.success) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please try again later." },
      { status: 429, headers: rl.headers }
    )
  }

  const check = await checkMemberAccess()
  if (!check.authorized) return check.response

  const memberEvent = await resolveMemberEvent(
    check.email,
    check.userId,
    validCohort(new URL(request.url).searchParams.get("cohort"))
  )
  if (!memberEvent) {
    return NextResponse.json(
      {
        success: false,
        registered: false,
        error: "No hackathon registration found for this account.",
      },
      { status: 404 }
    )
  }

  const closed = await guardClosedCohort(memberEvent.cohort)
  if (closed) return closed

  if (!(await isAddressProven(check.userId, check.email))) {
    return NextResponse.json(
      {
        success: false,
        error: "Confirm your email address to change this profile. Open claudekenya.org/verify-email.",
        code: "EMAIL_UNVERIFIED",
      },
      { status: 403 }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 })
  }

  let data: Record<string, unknown>
  if (isTrackOnlyPayload(body)) {
    const parsedTrack = trackOnlySchema.safeParse(body)
    if (!parsedTrack.success) {
      const issue = parsedTrack.error.issues[0]
      return NextResponse.json(
        { success: false, error: issue?.message ?? "Invalid input" },
        { status: 400 }
      )
    }
    data = parsedTrack.data
  } else {
    const parsed = memberProfileSchema.safeParse(body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return NextResponse.json(
        { success: false, error: issue?.message ?? "Invalid input" },
        { status: 400 }
      )
    }
    data = parsed.data
  }

  const updated = await prisma.impactLabParticipant.update({
    where: { id: memberEvent.participantId },
    data,
  })

  return NextResponse.json({
    success: true,
    message: "Profile saved.",
    profile: await shownProfile(updated, check),
  })
}

/**
 * Self-registration: a signed-in, verified member with no participant row in
 * any visible event creates one for the event currently open for
 * registration — the newest LIVE event, per `openRegistrationEvent`. Until
 * now, the admin Luma import was the only allowlist into
 * ImpactLabParticipant — this opens that door to anyone who can sign in.
 * That's contained two ways: being a participant grants nothing by itself —
 * a team leader still has to find and add you via
 * /api/impact-lab/team/search before you're on a team — and the door only
 * exists while an event is LIVE. `openRegistrationEvent` finding nothing (or
 * `guardClosedCohort` catching a race right before the write) is the whole
 * safety story; once nothing is LIVE this 403s like every other member write.
 *
 * Re-submits (double-click, retry after a flaky network) must not 500 or
 * duplicate a row: a plain find-then-create has a race window, so on a
 * unique-constraint hit (P2002) we re-read and hand back the row that won
 * instead of erroring.
 */
export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const rl = await rateLimit(request, RateLimits.MEMBER_ACTION)
  if (!rl.success) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please try again later." },
      { status: 429, headers: rl.headers }
    )
  }

  const check = await checkMemberAccess()
  if (!check.authorized) return check.response

  const openEvent = await openRegistrationEvent()
  if (!openEvent) {
    return NextResponse.json(
      { success: false, error: "There is no hackathon open for registration right now." },
      { status: 403 }
    )
  }

  const closed = await guardClosedCohort(openEvent.cohort)
  if (closed) return closed

  // Below, a row already under this address is handed back. At a solo event
  // that is one person's record, so the address has to be proven.
  if (formatForCohort(openEvent.cohort).shortEntry && !(await isAddressProven(check.userId, check.email))) {
    return NextResponse.json(
      { success: false, error: "Please confirm your email address first.", code: "EMAIL_UNVERIFIED" },
      { status: 403 }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 })
  }

  const parsed = memberProfileSchema.safeParse(body)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return NextResponse.json(
      { success: false, error: issue?.message ?? "Invalid input" },
      { status: 400 }
    )
  }

  const where = { cohort_email: { cohort: openEvent.cohort, email: check.email } }

  const existing = await prisma.impactLabParticipant.findUnique({ where })
  if (existing) {
    return NextResponse.json({
      success: true,
      alreadyRegistered: true,
      profile: await shownProfile(existing, check),
    })
  }

  let created
  try {
    // email comes from the verified session, never the body — nothing here
    // lets a caller register someone else's address.
    created = await prisma.impactLabParticipant.create({
      data: { ...parsed.data, cohort: openEvent.cohort, email: check.email },
    })
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      const row = await prisma.impactLabParticipant.findUnique({ where })
      if (row) {
        return NextResponse.json({
          success: true,
          alreadyRegistered: true,
          profile: await shownProfile(row, check),
        })
      }
    }
    throw error
  }

  return NextResponse.json({
    success: true,
    message: "Registered.",
    profile: toMemberProfile(created),
  })
}
