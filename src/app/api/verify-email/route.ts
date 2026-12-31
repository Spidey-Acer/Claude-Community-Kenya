import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, RateLimits } from "@/lib/rate-limit"
import { hashVerificationToken } from "@/lib/reset-token"

const schema = z.object({
  token: z.string().min(32).max(256),
})

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const rl = await rateLimit(request, RateLimits.SIGNUP)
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
    return NextResponse.json({ success: false, error: "Invalid token" }, { status: 400 })
  }

  // The link proves the inbox, not who chose the password: a stranger can sign
  // up with someone else's address. So only the account's own session confirms.
  const userId = (await auth())?.user?.id
  if (!userId) {
    return NextResponse.json({ success: false, error: "Sign in to finish confirming your email." }, { status: 401 })
  }

  // Check and consume in one conditional write, so a link works once.
  const emailVerificationToken = hashVerificationToken(parsed.data.token)
  const { count } = await prisma.user.updateMany({
    where: {
      id: userId,
      emailVerificationToken,
      emailVerificationExpires: { gt: new Date() },
      active: true,
    },
    data: {
      emailVerified: true,
      // The proof that the address is theirs (src/lib/guest/guest-status.ts).
      emailConfirmedAt: new Date(),
      emailVerificationToken: null,
      emailVerificationExpires: null,
    },
  })

  if (count === 0) {
    // A refresh or a second tap finds the link already used. Saying it failed
    // sends a confirmed member off to ask for mail they do not need. A link
    // still on file is another account's, or expired, and stays refused.
    const [me, pending] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { active: true, emailConfirmedAt: true } }),
      prisma.user.findUnique({ where: { emailVerificationToken }, select: { id: true } }),
    ])
    if (me?.active && me.emailConfirmedAt && !pending) {
      return NextResponse.json({ success: true, message: "Your email is already confirmed." })
    }
    return NextResponse.json(
      { success: false, error: "This link is invalid, has expired, or belongs to another account." },
      { status: 400 }
    )
  }

  return NextResponse.json({ success: true, message: "Email verified." })
}
