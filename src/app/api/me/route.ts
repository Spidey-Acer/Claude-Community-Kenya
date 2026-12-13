import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, RateLimits } from "@/lib/rate-limit"
import {
  zodSanitizeString,
  zodSanitizePhoneNumber,
  zodSanitizeUrl,
} from "@/lib/input-sanitization"
import { normalizeProfileLink, type ProfileLinkKind } from "@/lib/profile-links"

const profileSchema = z.object({
  firstName: z.string().min(1).max(60).transform(zodSanitizeString),
  lastName: z.string().min(1).max(60).transform(zodSanitizeString),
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
  linkedIn: z.string().max(300).optional(),
  github: z.string().max(300).optional(),
  website: z.string().max(300).optional(),
})

function readLink(raw: string | undefined, kind: ProfileLinkKind): { error: string } | { url: string | null | undefined } {
  if (raw === undefined) return { url: undefined }
  const normalized = normalizeProfileLink(raw, kind)
  if (!normalized.ok) return { error: normalized.error }
  if (normalized.url === null) return { url: null }
  const clean = zodSanitizeUrl(normalized.url)
  if (!clean) return { error: "That link is not allowed." }
  return { url: clean }
}

function isStoredLink(
  result: { error: string } | { url: string | null | undefined }
): result is { url: string | null | undefined } {
  return !("error" in result)
}

export async function PATCH(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const rl = await rateLimit(request, RateLimits.FORM)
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

  const { firstName, lastName, phone, imageUrl, linkedIn, github, website } = parsed.data
  const linkedInLink = readLink(linkedIn, "linkedin")
  const githubLink = readLink(github, "github")
  const websiteLink = readLink(website, "website")
  if (!isStoredLink(linkedInLink) || !isStoredLink(githubLink) || !isStoredLink(websiteLink)) {
    const problem = [linkedInLink, githubLink, websiteLink].find((link) => "error" in link)
    const message = problem && "error" in problem ? problem.error : "That link is not allowed."
    return NextResponse.json({ success: false, error: message }, { status: 400 })
  }

  await prisma.user.update({
    where: { email: session.user.email },
    data: {
      firstName,
      lastName,
      phone,
      imageUrl,
      ...(linkedInLink.url !== undefined ? { linkedIn: linkedInLink.url } : {}),
      ...(githubLink.url !== undefined ? { github: githubLink.url } : {}),
      ...(websiteLink.url !== undefined ? { website: websiteLink.url } : {}),
    },
  })

  return NextResponse.json({ success: true, message: "Profile updated." })
}
