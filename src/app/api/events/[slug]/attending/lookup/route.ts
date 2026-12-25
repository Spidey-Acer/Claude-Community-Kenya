/**
 * Public lookup for the "I'm attending" card: is this email on the event's
 * approved Luma guest list?
 *
 * POST with a JSON body only, never cached. The answer is `{found:true}` or
 * `{found:false}` and never carries a name or a count. Every miss (unknown
 * event, event no longer upcoming, no list, email not on the list, guest not
 * approved) returns the same bytes. The email is hashed and discarded; the
 * route logs nothing about it.
 *
 * A request that is not application/json (415) or carries a foreign Origin
 * header (403) is refused before any budget is spent. Abuse limits, each spent atomically by ONE consume call before any guest
 * lookup, on every request hit or miss: per client (IPv4 address or IPv6 /64) 300 a day and 20 per hour (150 on the
 * event's day), and 600 per hour per event slug (1200 on the day) (so unknown and non-upcoming events are charged too). If either is
 * spent the answer is the same 429 whatever the email is, and no lookup runs.
 * Nothing reads a counter and acts on it later. In production the shared Redis
 * store is required: without it the route answers 503 rather than fall back to
 * a per-instance counter an attacker could sidestep.
 */
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { SITE_CONFIG } from "@/lib/constants"
import { prisma } from "@/lib/prisma"
import { getRedisClient, rateLimit, type RateLimitConfig } from "@/lib/rate-limit"
import { visitorAddress } from "@/lib/visitor-address"
import { eventDayEAT, startOfTodayEAT } from "@/lib/event-dates"
import { hmacEmail, MAX_EMAIL_LENGTH, MissingHmacKeyError } from "@/lib/attending/hmac-email"
import { warnBudgetExhaustedOnce } from "@/lib/attending/warn-once"
import { ipBucketKey, UNKNOWN_BUCKET } from "@/lib/attending/ip-bucket"
import { APPROVED_STATUS } from "@/lib/attending/parse-guest-csv"

// analytics:false keeps client addresses out of Upstash analytics storage.
// 300 a day for one address, event day or not.
const IP_DAY_LIMIT = { name: "ATTENDING_LOOKUP_IP_DAY", maxRequests: 300, windowInSeconds: 86400, analytics: false } as const
// 20/hr normally; 150/hr on the event's day, when a room of 100 shares one address.
const IP_LIMIT = { name: "ATTENDING_LOOKUP_IP", maxRequests: 20, windowInSeconds: 3600, analytics: false } as const
const IP_LIMIT_ON_DAY = { ...IP_LIMIT, maxRequests: 150 } as const
// Each address cap is at most a quarter of the event's (150 of 600, 300 of 1200 allowed).
const EVENT_LIMIT = { name: "ATTENDING_LOOKUP_EVENT", maxRequests: 600, windowInSeconds: 3600, analytics: false } as const
const EVENT_LIMIT_ON_DAY = { ...EVENT_LIMIT, maxRequests: 1200 } as const
const ONE_DAY_MS = 24 * 60 * 60 * 1000
const RETRY_AFTER_SECONDS = "3600"
const UPCOMING_STATUSES = ["UPCOMING", "REGISTRATION_OPEN"]
/** Event slugs are lowercase letters, digits and hyphens, 1 to 120 characters. */
const SLUG_PATTERN = /^[a-z0-9-]{1,120}$/

const lookupSchema = z.object({ email: z.string().trim().min(3).max(MAX_EMAIL_LENGTH) }).strict()

/** One shared response shape so a miss is byte-identical whatever caused it. */
const NOT_FOUND_BODY = { found: false } as const
const NO_STORE = { "Cache-Control": "no-store" }

function respond(body: object, status = 200, extraHeaders: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...extraHeaders } })
}

/** Origins a browser may legitimately call from: this deployment's own, and the canonical site. */
function allowedOrigins(request: NextRequest): string[] {
  return [request.nextUrl.origin, new URL(SITE_CONFIG.url).origin]
}

/**
 * Rejects a request that is not JSON (415) or that a browser sent from a foreign
 * origin (403). No Origin header (curl, server-side callers) is judged on
 * Content-Type alone. Runs before any budget is spent.
 */
function rejectBadShape(request: NextRequest): NextResponse | null {
  const contentType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase()
  if (contentType !== "application/json") return respond({ error: "Unsupported media type" }, 415)
  const origin = request.headers.get("origin")
  if (origin !== null && !allowedOrigins(request).includes(origin)) {
    return respond({ error: "Forbidden" }, 403)
  }
  return null
}

/**
 * Client address for the abuse limit. In production without Vercel's own
 * header every other header is client-controlled and would let a caller mint a
 * fresh budget per request, so everything shares the single `unknown` bucket.
 */
function clientIp(request: NextRequest): string {
  if (process.env.NODE_ENV === "production" && !request.headers.get("x-vercel-forwarded-for")) {
    return UNKNOWN_BUCKET
  }
  return visitorAddress(request.headers) ?? UNKNOWN_BUCKET
}

/**
 * `openId` is the event's id when it is open for the card (upcoming status, day
 * not yet past). `onDay` picks the larger limits.
 */
async function findEvent(slug: string): Promise<{ openId: string | null; onDay: boolean }> {
  const event = await prisma.event.findUnique({
    where: { slug },
    select: { id: true, status: true, date: true },
  })
  if (!event || !UPCOMING_STATUSES.includes(event.status)) return { openId: null, onDay: false }
  // The day after stands for the end of an overnight event until PR #280's rule is on main.
  const days = [new Date(), new Date(Date.now() - ONE_DAY_MS)].map(eventDayEAT)
  return {
    openId: event.date >= startOfTodayEAT() ? event.id : null,
    onDay: days.includes(eventDayEAT(event.date)),
  }
}

async function isApprovedGuest(eventId: string, emailHmac: string): Promise<boolean> {
  const guest = await prisma.eventGuest.findUnique({
    where: { eventId_emailHmac: { eventId, emailHmac } },
    select: { approvalStatus: true },
  })
  return guest?.approvalStatus === APPROVED_STATUS
}

/** The one 429 every spent limit answers with, identical whatever the email is. */
function limitSpentResponse() {
  return respond({ error: "Too many requests" }, 429, { "Retry-After": RETRY_AFTER_SECONDS })
}

/** One atomic consume. True when the unit was granted. */
async function consume(
  request: NextRequest,
  limit: Omit<RateLimitConfig, "identifier">,
  identifier: string,
): Promise<boolean> {
  const result = await rateLimit(request, { ...limit, identifier: () => identifier })
  return result.success
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  if (process.env.NODE_ENV === "production" && !getRedisClient()) {
    return respond({ error: "Unavailable" }, 503)
  }

  const badShape = rejectBadShape(request)
  if (badShape) return badShape

  const { slug } = await params
  // The slug is public, so a malformed one reveals nothing; it spends no budget.
  if (!SLUG_PATTERN.test(slug)) return respond(NOT_FOUND_BODY, 404)

  let openId: string | null
  try {
    const address = `attending:${ipBucketKey(clientIp(request))}`
    // The daily limit goes first: a spent address costs no database read.
    if (!(await consume(request, IP_DAY_LIMIT, address))) return limitSpentResponse()
    const event = await findEvent(slug)
    openId = event.openId
    if (!(await consume(request, event.onDay ? IP_LIMIT_ON_DAY : IP_LIMIT, address))) return limitSpentResponse()
    const eventLimit = event.onDay ? EVENT_LIMIT_ON_DAY : EVENT_LIMIT
    if (!(await consume(request, eventLimit, `attending:event:${slug.slice(0, 100)}`))) {
      // Slug only, once per event per hour: never the email, its hash or the IP.
      await warnBudgetExhaustedOnce(slug.slice(0, 100))
      return limitSpentResponse()
    }
  } catch (error) {
    // Limiter store failure: refuse in a controlled way, never an unhandled 500.
    console.error("attending lookup limiter failed:", error instanceof Error ? error.name : "unknown")
    return respond({ error: "Unavailable" }, 503)
  }

  const parsed = lookupSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return respond({ error: "Invalid request" }, 400)

  let emailHmac: string
  try {
    emailHmac = hmacEmail(parsed.data.email)
  } catch (error) {
    if (error instanceof MissingHmacKeyError) return respond({ error: "Unavailable" }, 503)
    throw error
  }

  if (openId && (await isApprovedGuest(openId, emailHmac))) return respond({ found: true })
  return respond(NOT_FOUND_BODY)
}
