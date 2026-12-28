import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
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

  // Check and consume in one conditional write, so a link works once.
  const { count } = await prisma.user.updateMany({
    where: {
      emailVerificationToken: hashVerificationToken(parsed.data.token),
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
    return NextResponse.json(
      { success: false, error: "This verification link is invalid or has expired." },
      { status: 400 }
    )
  }

  return NextResponse.json({ success: true, message: "Email verified." })
}
