import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { isPlainName, NAME_MESSAGE } from "@/lib/person-name"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, RateLimits, perMember } from "@/lib/rate-limit"
import {
  zodSanitizePhoneNumber,
  zodSanitizeString,
  decodeHtmlEntities,
  zodSanitizeUrl,
} from "@/lib/input-sanitization"

const profileSchema = z.object({
  firstName: z.string().min(1).max(60),
  lastName: z.string().min(1).max(60),
  phone: z
    .string()
    .max(20)
    .optional()
    .transform((v) => (v ? zodSanitizePhoneNumber(v) : null)),
  imageUrl: z
    .string()
    .url()
    .optional()
    .transform((v) => (v ? zodSanitizeUrl(v) : null)),
})

export async function PATCH(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 })
  }

  // Counted per member: a whole venue shares one address.
  const memberId = (session.user as { id?: string }).id
  const rl = await rateLimit(request, memberId ? perMember(RateLimits.FORM, memberId) : RateLimits.FORM)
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

  const parsed = profileSchema.safeParse(body)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return NextResponse.json(
      { success: false, error: issue?.message ?? "Invalid input" },
      { status: 400 }
    )
  }

  const { phone, imageUrl } = parsed.data

  // The name rule is for a changed name only: the form always sends both, and a
  // member whose older name breaks it must still save a phone number or photo.
  if (!isPlainName(parsed.data.firstName) || !isPlainName(parsed.data.lastName)) {
    const stored = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { firstName: true, lastName: true },
    })
    const same = (a: string, b?: string) => zodSanitizeString(decodeHtmlEntities(a)) === zodSanitizeString(decodeHtmlEntities(b ?? ""))
    const changedToRefused = (["firstName", "lastName"] as const).some(
      (key) => !isPlainName(parsed.data[key]) && !same(parsed.data[key], stored?.[key]),
    )
    if (changedToRefused) {
      return NextResponse.json({ success: false, error: NAME_MESSAGE }, { status: 400 })
    }
  }
  const firstName = zodSanitizeString(parsed.data.firstName)
  const lastName = zodSanitizeString(parsed.data.lastName)

  await prisma.user.update({
    where: { email: session.user.email },
    data: { firstName, lastName, phone, imageUrl },
  })

  return NextResponse.json({ success: true, message: "Profile updated." })
}
