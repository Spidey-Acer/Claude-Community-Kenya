import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { personName } from "@/lib/person-name"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, RateLimits, allowFormMails } from "@/lib/rate-limit"
import { zodSanitizeString, zodSanitizeEmail, zodSanitizeUrl, zodSanitizeMultilineText } from "@/lib/input-sanitization"
import { sendJoinApplicationNotification } from "@/lib/email"
import { getSessionUserId } from "@/lib/auth-helpers"
import { getVisitorId } from "@/lib/karibu/cookies"
import { type Audience, type Intent } from "@/generated/prisma/client"

const joinSchema = z.object({
  name: personName(2, 100),
  email: z.string().email().transform(zodSanitizeEmail),
  github: z.string().url().optional().transform(v => v ? zodSanitizeUrl(v) : undefined),
  experience: z.string().min(10).max(2000).transform(zodSanitizeMultilineText(2000)),
  interests: z.array(z.string().max(50).transform(zodSanitizeString)).min(1).max(10),
  reason: z.string().min(20).max(2000).transform(zodSanitizeMultilineText(2000)),
  heardFrom: z.string().max(200).optional().transform(v => v ? zodSanitizeString(v) : undefined),
})

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const rateLimitResult = await rateLimit(request, RateLimits.JOIN)
  if (!rateLimitResult.success) {
    return NextResponse.json(
      { success: false, error: "Too many submissions. Please try again later." },
      { status: 429, headers: rateLimitResult.headers }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 })
  }

  const validation = joinSchema.safeParse(body)
  if (!validation.success) {
    const details: Record<string, string> = {}
    for (const issue of validation.error.issues) {
      const key = issue.path[0]
      if (key && !details[String(key)]) details[String(key)] = issue.message
    }
    return NextResponse.json(
      { success: false, error: "Validation failed", details },
      { status: 400 }
    )
  }

  const data = validation.data

  try {
    // Dedup by email to avoid duplicate submissions, but DON'T leak account
    // existence — both first-submission and re-submission return the same
    // success-shaped response.
    const existing = await prisma.joinApplication.findFirst({
      where: { email: data.email },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    })
    if (existing) {
      return NextResponse.json(
        {
          success: true,
          message: "We have your application.",
          data: { confirmationSent: false },
        },
        { status: 200 }
      )
    }

    const userId = await getSessionUserId()

    // Look up the OnboardingSession by visitor cookie to attribute Karibu context
    const visitorId = await getVisitorId()
    let karibuData: { karibuAudience: Audience; karibuIntent: Intent | null; karibuSessionId: string } | undefined
    if (visitorId) {
      const session = await prisma.onboardingSession.findUnique({
        where: { cookieId: visitorId },
        select: { id: true, audience: true, intent: true, skipped: true },
      })
      if (session && !session.skipped && session.audience) {
        karibuData = {
          karibuAudience: session.audience,
          karibuIntent: session.intent,
          karibuSessionId: session.id,
        }
      }
    }

    const application = await prisma.joinApplication.create({
      data: {
        userId,
        name: data.name,
        email: data.email,
        github: data.github,
        experience: data.experience,
        interests: data.interests,
        reason: data.reason,
        heardFrom: data.heardFrom,
        ...karibuData,
      },
    })

    const mails = await allowFormMails(request, data.email)
    await sendJoinApplicationNotification({
      name: data.name,
      email: data.email,
      audience: karibuData?.karibuAudience ?? null,
    }, mails).catch(console.error)

    return NextResponse.json(
      {
        success: true,
        message: mails.confirmation
          ? "We have your application. Check your email for next steps."
          : "We have your application.",
        data: { id: application.id, confirmationSent: mails.confirmation },
      },
      { status: 201 }
    )
  } catch (error) {
    console.error("[JOIN] Failed to create application:", error)
    return NextResponse.json(
      { success: false, error: "Failed to submit application. Please try again." },
      { status: 500 }
    )
  }
}
