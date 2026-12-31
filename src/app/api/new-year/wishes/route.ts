// New Year wishes. GET returns approved wishes only. POST takes one from a guest
// with no account: CSRF, a honeypot, a rate limit and length limits stand in for
// one, and nothing is shown until an organiser approves it in the admin.

import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withCsrfProtection } from "@/lib/csrf"
import { zodSanitizeString } from "@/lib/input-sanitization"
import { MAX_WISHER_LENGTH, MAX_WISH_LENGTH } from "@/lib/new-year/wishes"
import { findWishesSession, loadWishWall } from "@/lib/new-year/wishes-store"
import { prisma } from "@/lib/prisma"
import { rateLimit, RateLimits } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

/** The table asks for a county. This form does not, and says so rather than guess one. */
const NO_COUNTY = "Not asked"

const NO_STORE = { "Cache-Control": "no-store" }

const wishSchema = z.object({
  // Checked again after cleaning: a wish made only of tags comes out empty.
  text: z.string().trim().max(MAX_WISH_LENGTH, `Keep it under ${MAX_WISH_LENGTH} letters.`)
    .transform(zodSanitizeString).pipe(z.string().min(2, "Write your wish.")),
  name: z.string().trim().max(MAX_WISHER_LENGTH, `Keep it under ${MAX_WISHER_LENGTH} letters.`)
    .transform(zodSanitizeString).pipe(z.string().min(2, "Add your first name.")),
  website: z.string().optional(),
})

function fail(error: string, status: number, details?: Record<string, string>) {
  return NextResponse.json({ success: false, error, details }, { status })
}

const received = () => NextResponse.json({ success: true }, { status: 201 })

export async function GET() {
  try {
    return NextResponse.json(await loadWishWall(), { headers: NO_STORE })
  } catch (error) {
    console.error("[NEW_YEAR_WISHES] Failed to read:", error)
    return NextResponse.json({ error: "Wishes could not be loaded." }, { status: 503, headers: NO_STORE })
  }
}

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  // A whole room shares one address, so this is the preset made for that.
  const limit = await rateLimit(request, RateLimits.QUESTION_SUBMIT)
  if (!limit.success) return fail("Too many wishes from this network today.", 429)

  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return fail("That wish could not be read. Please try again.", 400)
  }

  const parsed = wishSchema.safeParse(raw)
  if (!parsed.success) {
    const details: Record<string, string> = {}
    for (const issue of parsed.error.issues) details[String(issue.path[0])] ??= issue.message
    return fail("Please check your wish.", 400, details)
  }
  // People never see this field. A bot that fills it is told the same as everyone else.
  if (parsed.data.website) return received()

  try {
    const session = await findWishesSession()
    if (!session?.isOpen) return fail("Wishes are closed.", 404)
    await prisma.eventQuestion.create({
      data: { sessionId: session.id, body: parsed.data.text, submitterName: parsed.data.name, county: NO_COUNTY },
      select: { id: true },
    })
    return received()
  } catch (error) {
    console.error("[NEW_YEAR_WISHES] Failed to save:", error)
    return fail("Your wish was not saved. Please try again.", 500)
  }
}
