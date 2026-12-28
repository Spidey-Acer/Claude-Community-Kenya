/**
 * API Rate Limiting Utilities
 * Ported from ACK Kitale Diocese System — generic, zero diocese-specific code.
 * Uses Upstash Redis in production, in-memory fallback for development.
 */

import { NextRequest, NextResponse } from "next/server"
import { Redis } from "@upstash/redis"
import { Ratelimit } from "@upstash/ratelimit"
import { emailKey } from "@/lib/email-key"
import { visitorLimitKey } from "@/lib/visitor-address"

// The Vercel Marketplace "Upstash for Redis" integration injects KV_REST_API_*
// names; a hand-configured Upstash database uses UPSTASH_REDIS_REST_*. Accept
// either so provisioning through Vercel needs no manual alias vars.
const UPSTASH_REDIS_REST_URL = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL
const UPSTASH_REDIS_REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN
const NODE_ENV = process.env.NODE_ENV || "development"
const IS_BUILD_PHASE = process.env.NEXT_PHASE === "phase-production-build"

let redis: Redis | null = null

if (UPSTASH_REDIS_REST_URL && UPSTASH_REDIS_REST_TOKEN) {
  redis = new Redis({
    url: UPSTASH_REDIS_REST_URL,
    token: UPSTASH_REDIS_REST_TOKEN,
  })
} else if (NODE_ENV === "production" && !IS_BUILD_PHASE) {
  console.warn(
    "WARNING: neither UPSTASH_REDIS_REST_URL/TOKEN nor KV_REST_API_URL/TOKEN are set. " +
      "Rate limiting will use in-memory fallback which does not work in distributed environments."
  )
}

// In-memory store — development ONLY, resets on server restart
const requestCounts = new Map<string, { count: number; resetTime: number }>()

export interface RateLimitConfig {
  /**
   * Names the counter. Configs with the same name share one count per
   * identifier; different names never do, even when their numbers match.
   * Presets get their key as their name (see RateLimits).
   */
  name: string
  maxRequests: number
  windowInSeconds: number
  identifier?: (request: NextRequest) => string
  /** Upstash analytics (keeps identifiers, e.g. IPs). Defaults to false. */
  analytics?: boolean
  /** Upstash lets a request pass when Redis is slow to answer. Set to treat that as unreadable instead. */
  failOnTimeout?: boolean
}

/**
 * The key a config's counter lives under, in Redis and in memory. It used to
 * be the numbers alone, so every preset with matching numbers silently shared
 * one count: showcase posts, blog drafts and six forms drained a single
 * 3-a-day allowance per venue IP (incident 2026-11-29). The name keeps limits
 * apart; the numbers still start a fresh count whenever a limit is retuned.
 */
function counterKey(config: RateLimitConfig): string {
  return `${config.name}:${config.maxRequests}-${config.windowInSeconds}`
}

export interface RateLimitResult {
  success: boolean
  limit: number
  remaining: number
  reset: number
}

function getIdentifier(
  request: NextRequest,
  customIdentifier?: (req: NextRequest) => string
): string {
  if (customIdentifier) return customIdentifier(request)
  return visitorLimitKey(request.headers)
}

function inMemoryRateLimit(
  identifier: string,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now()
  const windowMs = config.windowInSeconds * 1000
  // Scope the bucket to the named limit: two limits on the same IP must not
  // share one counter, or the loosest route's traffic exhausts the strictest
  // route's allowance (venue-IP judge sign-in, 2 Sep).
  const bucket = `${counterKey(config)}:${identifier}`
  const existing = requestCounts.get(bucket)

  if (!existing || now > existing.resetTime) {
    const resetTime = now + windowMs
    requestCounts.set(bucket, { count: 1, resetTime })
    return {
      success: true,
      limit: config.maxRequests,
      remaining: config.maxRequests - 1,
      reset: Math.floor(resetTime / 1000),
    }
  }

  if (existing.count >= config.maxRequests) {
    return {
      success: false,
      limit: config.maxRequests,
      remaining: 0,
      reset: Math.floor(existing.resetTime / 1000),
    }
  }

  existing.count++
  return {
    success: true,
    limit: config.maxRequests,
    remaining: config.maxRequests - existing.count,
    reset: Math.floor(existing.resetTime / 1000),
  }
}

async function redisRateLimit(
  identifier: string,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  if (!redis) throw new Error("Redis not configured")

  try {
    const customRateLimit = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(
        config.maxRequests,
        `${config.windowInSeconds}s`
      ),
      // Off unless asked: Upstash analytics keeps identifiers, which are visitor addresses.
      analytics: config.analytics ?? false,
      // Upstash keys by prefix + identifier + window, so the prefix is what
      // keeps one named limit's count apart from every other's.
      prefix: `cck:rl:${counterKey(config)}`,
    })

    const { success, remaining, limit, reset, reason } =
      await customRateLimit.limit(identifier)
    if (config.failOnTimeout && reason === "timeout") throw new Error("Redis timed out")

    const now = Math.floor(Date.now() / 1000)
    const resetTime =
      reset && typeof (reset as unknown as { getTime?: () => number }).getTime === "function"
        ? Math.floor(
            (reset as unknown as { getTime: () => number }).getTime() / 1000
          )
        : now + config.windowInSeconds

    return {
      success,
      limit: limit || config.maxRequests,
      remaining: Math.max(0, remaining ?? 0),
      reset: resetTime,
    }
  } catch (error) {
    console.error("Redis rate limit error:", error)
    if (NODE_ENV === "production") {
      throw new Error("Rate limiting failed — Redis unavailable.")
    }
    console.warn("DEV: Falling back to in-memory rate limiting.")
    return inMemoryRateLimit(identifier, config)
  }
}

export async function rateLimit(
  request: NextRequest,
  config: RateLimitConfig
): Promise<RateLimitResult & { headers: Record<string, string> }> {
  const identifier = getIdentifier(request, config.identifier)
  const result = redis
    ? await redisRateLimit(identifier, config)
    : inMemoryRateLimit(identifier, config)

  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(result.reset),
  }

  if (!result.success) {
    headers["Retry-After"] = String(
      result.reset - Math.floor(Date.now() / 1000)
    )
  }

  return { ...result, headers }
}

/**
 * Mail caused by public forms, in two daily budgets so one cannot silence the
 * other: notices to the team and confirmations to applicants. Reset and
 * verification mail do not pass through here.
 */
export type FormMail = "notice" | "confirmation"

const MAIL_PER_DAY = 100
/** One visitor address, in each budget: a room's worth, well short of the total. */
const MAIL_PER_ADDRESS = 40

function mailCounter(name: string, maxRequests: number): RateLimitConfig {
  return { name, maxRequests, windowInSeconds: 86400, analytics: false, failOnTimeout: true }
}

/** True once a day for `name`, for the whole site. For alerts that need no request. */
export async function firstToday(name: string): Promise<boolean> {
  const once = mailCounter(name, 1)
  return (redis ? await redisRateLimit("site", once) : inMemoryRateLimit("site", once)).success
}

/** One log line and one audit entry a day for each budget that is spent. */
async function reportMailSpent(request: NextRequest, budget: FormMail): Promise<void> {
  const once = { ...mailCounter(`PUBLIC_FORM_MAIL_ALERT_${budget}`, 1), identifier: () => "site" }
  if (!(await rateLimit(request, once)).success) return
  console.warn(JSON.stringify({ kind: "public-form-mail-spent", budget, limit: MAIL_PER_DAY }))
  const { logAudit, SYSTEM_USER_ID } = await import("@/lib/audit-log")
  await logAudit({
    userId: SYSTEM_USER_ID,
    action: "REJECT",
    entity: "PublicFormMail",
    changes: { budget, limit: MAIL_PER_DAY },
  })
}

/**
 * Takes one mail from a budget. False means do not send it: this address or the
 * site has spent it, or it cannot be read. The caller has already saved the form.
 */
export async function allowPublicFormMail(request: NextRequest, budget: FormMail): Promise<boolean> {
  try {
    // The address first, so a spent address takes nothing from the total.
    const own = mailCounter(`PUBLIC_FORM_MAIL_ADDRESS_${budget}`, MAIL_PER_ADDRESS)
    if (!(await rateLimit(request, own)).success) return false
    const total = { ...mailCounter(`PUBLIC_FORM_MAIL_${budget}`, MAIL_PER_DAY), identifier: () => "site" }
    if ((await rateLimit(request, total)).success) return true
    await reportMailSpent(request, budget)
    return false
  } catch (error) {
    console.error("[public-form-mail] Counter unreadable, no mail sent:", error)
    return false
  }
}

/** Confirmations one email address can be sent a day, all forms together. */
const MAIL_PER_RECIPIENT = 2

async function allowConfirmation(request: NextRequest, recipient: string): Promise<boolean> {
  try {
    const theirs = {
      ...mailCounter("PUBLIC_FORM_MAIL_RECIPIENT", MAIL_PER_RECIPIENT),
      identifier: () => emailKey("mail", recipient),
    }
    // Before the budgets, so a flooded recipient takes nothing from them.
    if (!(await rateLimit(request, theirs)).success) return false
  } catch (error) {
    console.error("[public-form-mail] Recipient counter unreadable, no confirmation sent:", error)
    return false
  }
  return allowPublicFormMail(request, "confirmation")
}

/** For the forms that send both mails. A refused confirmation never stops the notice. */
export async function allowFormMails(request: NextRequest, recipient: string): Promise<Record<FormMail, boolean>> {
  return {
    notice: await allowPublicFormMail(request, "notice"),
    confirmation: await allowConfirmation(request, recipient),
  }
}

/**
 * Keys a limit to one signed-in member instead of the request's IP. Use it on
 * routes that already require a session: venue Wi-Fi and carrier NAT put a
 * whole room behind one IP, and the session is the real identity there.
 *
 * @param config - the preset (its name still scopes the counter)
 * @param userId - the session's user id
 * @returns the same config, counted per member
 */
export function perMember(config: RateLimitConfig, userId: string): RateLimitConfig {
  return { ...config, identifier: () => `user:${userId}` }
}

export function withRateLimit(
  handler: (request: NextRequest, context?: unknown) => Promise<NextResponse>,
  config: RateLimitConfig
) {
  return async (request: NextRequest, context?: unknown) => {
    const result = await rateLimit(request, config)

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many requests. Please try again later.",
          retryAfter: result.reset - Math.floor(Date.now() / 1000),
        },
        { status: 429, headers: result.headers }
      )
    }

    const response = await handler(request, context)
    Object.entries(result.headers).forEach(([key, value]) => {
      response.headers.set(key, value)
    })
    return response
  }
}

/** A preset is a config minus its name (the key supplies it) and identifier. */
type RateLimitPreset = Omit<RateLimitConfig, "name" | "identifier">

const PRESETS = {
  // 30/hr: a room sends a few messages at once; still stops a flood.
  CONTACT: { maxRequests: 30, windowInSeconds: 3600 },
  // 60/min: 100 people can subscribe within two minutes.
  NEWSLETTER: { maxRequests: 60, windowInSeconds: 60 },
  // 20/hr: several people in one room can report; more is a flood.
  REPORT: { maxRequests: 20, windowInSeconds: 3600 },
  // Per-IP, and venue WiFi / Kenyan carrier CGNAT put a whole room behind one
  // IP: 5/15min locked a workshop out of sign-in (incident 2026-09-02). 60/15min
  // still caps a brute-force at 4/min per IP; bcrypt does the rest.
  // 60/15min then locked a live room out of sign-in too (incident 2026-11-28),
  // so 600/15min: ~4 attempts per person for 140 people. Changing the numbers
  // also changes the Redis prefix, so a deploy starts every IP on a fresh count.
  LOGIN: { maxRequests: 600, windowInSeconds: 900 },
  // Per-IP, room-sized for the same CGNAT reason as LOGIN: 3/hr per IP let
  // three people in a 140-person room reset a password (incident 2026-09-02).
  // Abuse is bounded per target email by PASSWORD_RESET_EMAIL instead.
  // Raised 60 → 300 on 2026-11-28: resend-verification shares this preset and
  // a room signing up at once retries it when the first email is slow.
  PASSWORD_RESET: { maxRequests: 300, windowInSeconds: 3600 },
  PASSWORD_RESET_EMAIL: { maxRequests: 3, windowInSeconds: 3600 },
  API_GENERAL: { maxRequests: 100, windowInSeconds: 3600 },
  ADMIN: { maxRequests: 30, windowInSeconds: 60 },
  STRICT: { maxRequests: 3, windowInSeconds: 3600 },
  AUTH: { maxRequests: 5, windowInSeconds: 60 },
  // Signup + email verification: room-sized per-IP cap for the same CGNAT
  // reason as LOGIN. Email verification is the abuse gate on the user table.
  // /api/signup and /api/verify-email share this one counter, so 100/hr was
  // spent by ~40 people in a room (incident 2026-11-28); 1000/hr fits ~140.
  SIGNUP: { maxRequests: 1000, windowInSeconds: 3600 },
  FORM: { maxRequests: 10, windowInSeconds: 60 },
  // Signed-in member actions and event polling, counted per address.
  // 1200/min: 100 phones polling plus judge timers came near 600.
  MEMBER_ACTION: { maxRequests: 1200, windowInSeconds: 60 },
  READ: { maxRequests: 100, windowInSeconds: 60 },
  // Judges get their own counters: the Upstash prefix is built from
  // max + window, so sharing a pair with the room's presets shares one per-IP
  // count, and the whole venue is one IP. JUDGE_ACCESS guards an access code,
  // so it stays below FORM's 10 a minute. 9/60 and 300/60 match no other preset.
  JUDGE_ACCESS: { maxRequests: 9, windowInSeconds: 60 },
  JUDGE_READ: { maxRequests: 300, windowInSeconds: 60 },
  // 10/min, the size judging help had on FORM: each call spends on the model.
  JUDGE_ASSIST: { maxRequests: 10, windowInSeconds: 60 },
  // Published results get their own counter as well. When results go out the
  // whole room reloads at once: on READ (100 a minute) that burst ran out, and
  // on MEMBER_ACTION it would spend the budget that profile, submissions and
  // the pitch timer share. 900/60 matches no other preset.
  RESULTS_READ: { maxRequests: 900, windowInSeconds: 60 },
  // Public MCP endpoint. Claude's servers share addresses between users, so a
  // small limit would lock everybody out.
  MCP: { maxRequests: 600, windowInSeconds: 60 },
  // Keyed connector: one person's Claude, so far below the public endpoint.
  // Accepted calls count per key, refused ones per address, never together.
  CONNECTOR: { maxRequests: 120, windowInSeconds: 60 },
  CONNECTOR_REFUSED: { maxRequests: 120, windowInSeconds: 60 },
  // CCK-specific
  // 30/day on the next three, IDEA and COMMUNITY_SUBMIT: a few from one room.
  SPEAKER_APPLY: { maxRequests: 30, windowInSeconds: 86400 },
  DEMO_REQUEST: { maxRequests: 30, windowInSeconds: 86400 },
  IDEA_SUBMIT: { maxRequests: 30, windowInSeconds: 86400 },
  // 150/day: a whole room can apply to join on one night.
  JOIN: { maxRequests: 150, windowInSeconds: 86400 },
  VOLUNTEER_APPLY: { maxRequests: 30, windowInSeconds: 86400 }, // 30/day, as above
  PROJECT_SUBMIT: { maxRequests: 3, windowInSeconds: 86400 },    // 3/day
  COMMUNITY_SUBMIT: { maxRequests: 30, windowInSeconds: 86400 }, // 30/day, as above
  BLOG_DRAFT: { maxRequests: 3, windowInSeconds: 86400 },        // 3/day
  // Showcase posting is signed-in, so these are keyed per member (identifier
  // = user), never per IP: 3/day per IP blocked a whole Impact Lab room from
  // posting (incident 2026-11-29). The post cap counts attempts (it runs
  // before validation), so it leaves room for a few rejected tries.
  SHOWCASE_POST: { maxRequests: 10, windowInSeconds: 86400 },
  // Presign + finalize share this budget; a 5-file post costs 10 hits.
  SHOWCASE_UPLOAD: { maxRequests: 30, windowInSeconds: 60 },
  COMMUNITY_COMMENT: { maxRequests: 5, windowInSeconds: 3600 },  // 5/hr
  COMMUNITY_UPVOTE: { maxRequests: 20, windowInSeconds: 3600 },  // 20/hr
  // Conversations Live — public event participation (no account required).
  // 400/day: 100 people sharing one address, a few each. Moderation before
  // display is the abuse gate, this only stops floods.
  QUESTION_SUBMIT: { maxRequests: 400, windowInSeconds: 86400 },
  CONTRIBUTION_SUBMIT: { maxRequests: 400, windowInSeconds: 86400 },
  // Impact Lab partner form: sent from an organisation's office, not a venue
  // room, so a tight per-IP cap fits. Analytics off keeps client IPs out of
  // Upstash storage; this form stores no IP anywhere.
  PARTNER_APPLY: { maxRequests: 5, windowInSeconds: 86400, analytics: false },
} as const satisfies Record<string, RateLimitPreset>

/**
 * Every preset, named after its own key, so each keeps its own counter and two
 * presets can never merge by having equal numbers. Routes that use the SAME
 * preset do share a count: give a route its own preset when another route's
 * traffic must not starve it.
 */
export const RateLimits = Object.fromEntries(
  Object.entries(PRESETS).map(([name, preset]) => [name, { ...preset, name }]),
) as { readonly [K in keyof typeof PRESETS]: (typeof PRESETS)[K] & { readonly name: K } }

export function getRedisClient(): Redis | null {
  return redis
}
