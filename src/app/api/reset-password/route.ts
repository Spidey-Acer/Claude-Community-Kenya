import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, RateLimits } from "@/lib/rate-limit"
import { clearSignInTries } from "@/lib/sign-in-limit"
import { hashResetToken } from "@/lib/reset-token"

const schema = z.object({
  token: z.string().min(32).max(256),
  password: z.string().min(8).max(128),
})

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const rl = await rateLimit(request, RateLimits.PASSWORD_RESET)
  if (!rl.success) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please try again later." },
      { status: 429, headers: rl.headers }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 })
  }

  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return NextResponse.json(
      { success: false, error: issue?.message ?? "Invalid input" },
      { status: 400 }
    )
  }

  const { token, password } = parsed.data

  const tokenHash = hashResetToken(token)
  const invalid = () =>
    NextResponse.json(
      { success: false, error: "This reset link is invalid or has expired." },
      { status: 400 }
    )

  // Cheap check first: bcrypt at cost 12 is ~800 ms, and a junk token must
  // not buy one. This read is not the single-use gate; the updateMany is.
  const candidate = await prisma.user.findUnique({
    where: { passwordResetToken: tokenHash, passwordResetExpires: { gt: new Date() }, active: true },
    select: { id: true, email: true },
  })
  if (!candidate) return invalid()

  const passwordHash = await bcrypt.hash(password, 12)

  // Check and consume the token in one conditional write, so two concurrent
  // requests with the same token cannot both succeed.
  const { count } = await prisma.user.updateMany({
    where: {
      passwordResetToken: tokenHash,
      passwordResetExpires: { gt: new Date() },
      active: true,
    },
    data: {
      passwordHash,
      // Ends every session issued before now (src/lib/session-revocation.ts).
      // App clock, the same clock that stamps a token's loginTime.
      passwordChangedAt: new Date(),
      // The link went to the address, so using it proves the address.
      emailVerified: true,
      emailConfirmedAt: new Date(),
      passwordResetToken: null,
      passwordResetExpires: null,
    },
  })

  if (count === 0) return invalid()

  // So a reset lets the owner in at once from this address.
  await clearSignInTries(candidate.email, request.headers)

  return NextResponse.json({
    success: true,
    message: "Password updated. You can now sign in with your new password.",
  })
}
