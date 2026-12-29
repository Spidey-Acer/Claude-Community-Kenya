import { after, NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import bcrypt from "bcryptjs"
import crypto from "crypto"
import { prisma } from "@/lib/prisma"
import { personName } from "@/lib/person-name"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, RateLimits } from "@/lib/rate-limit"
import { zodSanitizeEmail } from "@/lib/input-sanitization"
import { sendEmailVerificationEmail } from "@/lib/email"
import { REQUIRE_EMAIL_VERIFICATION } from "@/lib/email-verification"
import { hashVerificationToken } from "@/lib/reset-token"
import { withCallback } from "@/lib/guest/links"

const VERIFICATION_TTL_HOURS = 24

const signupSchema = z.object({
  firstName: personName(1, 60),
  lastName: personName(1, 60),
  email: z.string().email().transform(zodSanitizeEmail),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password too long"),
  callbackUrl: z.string().max(512).optional(),
})

/** Null when a request sent at the same moment made the account first. */
async function unlessTaken<T>(create: Promise<T>): Promise<T | null> {
  try {
    return await create
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return null
    throw error
  }
}

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  // Room-sized per-IP cap (see RateLimits.SIGNUP); email verification gates abuse.
  const rateLimitResult = await rateLimit(request, RateLimits.SIGNUP)
  if (!rateLimitResult.success) {
    return NextResponse.json(
      { success: false, error: "Too many signup attempts. Please try again later." },
      { status: 429, headers: rateLimitResult.headers }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request body" },
      { status: 400 }
    )
  }

  const parsed = signupSchema.safeParse(body)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    return NextResponse.json(
      { success: false, error: firstIssue?.message ?? "Invalid input" },
      { status: 400 }
    )
  }

  const { firstName, lastName, email, password, callbackUrl } = parsed.data

  // One answer for a new and a taken address, so sign-up cannot be used to find
  // out who has an account. The slow hash runs on both paths.
  const done = NextResponse.json({
    success: true,
    message: REQUIRE_EMAIL_VERIFICATION
      ? "Check your email for a link. Nothing after ten minutes? Sign in and ask for a new one."
      : "You can sign in now.",
  })
  const passwordHash = await bcrypt.hash(password, 12)

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) return done

  // With verification off, no token is minted and no mail is sent — the quota
  // stays available for password resets. See @/lib/email-verification.
  if (!REQUIRE_EMAIL_VERIFICATION) {
    await unlessTaken(
      prisma.user.create({
        data: {
          email,
          passwordHash,
          firstName,
          lastName,
          role: "MEMBER",
          active: true,
          emailVerified: true,
        },
      })
    )
    return done
  }

  const verificationToken = crypto.randomBytes(32).toString("hex")
  const verificationExpires = new Date(Date.now() + VERIFICATION_TTL_HOURS * 60 * 60_000)

  const created = await unlessTaken(
    prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        role: "MEMBER",
        active: true,
        emailVerified: false,
        emailVerificationToken: hashVerificationToken(verificationToken),
        emailVerificationExpires: verificationExpires,
      },
    })
  )
  if (!created) return done

  const baseUrl = process.env.NEXTAUTH_URL || "https://www.claudekenya.org"
  const verifyUrl = withCallback(`${baseUrl}/verify-email?token=${verificationToken}`, callbackUrl)

  // Sent after the response (`after` keeps the function alive for it), so a new
  // address answers like a taken one, in words and in time, refused mail or not.
  // The signed-in resend screen is where a refusal is said.
  after(async () => {
    const sent = await sendEmailVerificationEmail({
      to: created.email,
      firstName: created.firstName,
      verifyUrl,
      expiresInHours: VERIFICATION_TTL_HOURS,
    })
    if (!sent) console.error(`[signup] verification email not sent for user ${created.id}`)
  })

  return done
}
