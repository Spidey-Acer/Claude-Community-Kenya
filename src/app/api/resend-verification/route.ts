import { NextRequest, NextResponse } from "next/server"
import crypto from "crypto"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, RateLimits } from "@/lib/rate-limit"
import { sendEmailVerificationEmail } from "@/lib/email"
import { hashVerificationToken } from "@/lib/reset-token"
import { withCallback } from "@/lib/guest/links"

const VERIFICATION_TTL_HOURS = 24

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  // Strict rate limit — don't let logged-in users abuse Resend quota
  const rl = await rateLimit(request, RateLimits.PASSWORD_RESET)
  if (!rl.success) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please try again later." },
      { status: 429, headers: rl.headers }
    )
  }

  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 })
  }

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user?.active) {
    return NextResponse.json({ success: false, error: "User not found" }, { status: 404 })
  }
  // Not emailVerified: accounts were marked verified without any mail.
  if (user.emailConfirmedAt) {
    return NextResponse.json({ success: true, message: "Your email is already confirmed." })
  }

  // Per account, on top of the room-sized per-address cap: the mail plan is 100 a day.
  const perAccount = await rateLimit(request, {
    ...RateLimits.PASSWORD_RESET_EMAIL,
    identifier: () => `resend-verification:${user.id}`,
  })
  if (!perAccount.success) {
    return NextResponse.json(
      { success: false, error: "We sent the link a few times already. Check your spam folder, or try again in an hour." },
      { status: 429, headers: perAccount.headers }
    )
  }

  const body: unknown = await request.json().catch(() => null)
  const callbackUrl = (body as { callbackUrl?: unknown } | null)?.callbackUrl

  const token = crypto.randomBytes(32).toString("hex")
  const expires = new Date(Date.now() + VERIFICATION_TTL_HOURS * 60 * 60_000)

  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerificationToken: hashVerificationToken(token), emailVerificationExpires: expires },
  })

  const baseUrl = process.env.NEXTAUTH_URL || "https://www.claudekenya.org"
  const verifyUrl = withCallback(
    `${baseUrl}/verify-email?token=${token}`,
    typeof callbackUrl === "string" ? callbackUrl : null
  )

  // Awaited on purpose: a fire-and-forget send dies when the serverless
  // function freezes after the response. The user explicitly asked for this
  // email, so a failed send is reported honestly instead of claiming success.
  const sent = await sendEmailVerificationEmail({
    to: user.email,
    firstName: user.firstName,
    verifyUrl,
    expiresInHours: VERIFICATION_TTL_HOURS,
  })
  if (!sent) {
    console.error(`[resend-verification] send failed for user ${user.id}`)
    return NextResponse.json(
      { success: false, error: "We could not send it, try again later." },
      { status: 502 }
    )
  }

  return NextResponse.json({
    success: true,
    message: "Verification email sent. Check your inbox.",
  })
}
