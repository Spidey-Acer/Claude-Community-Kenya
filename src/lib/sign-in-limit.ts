/**
 * Sign-in limit per account, beside the per-address one in src/proxy.ts.
 * Every try is counted before the password is checked, so tries sent at once
 * cannot all pass, and taken back when the password is right. What stays
 * counted is failures.
 */
import { createHash } from "node:crypto"
import { hmacEmail, MissingHmacKeyError } from "@/lib/attending/hmac-email"
import { getRedisClient } from "@/lib/rate-limit"
import { visitorLimitKey } from "@/lib/visitor-address"

/** One account from one address: room for typos, too few to guess with. */
const TIGHT = { max: 10, maxUnderAttack: 3, seconds: 15 * 60 }
/**
 * Failures on one account from anywhere. This count never refuses, or a
 * stranger could lock the owner out: past `attackAt` it only lowers what each
 * address gets.
 */
const LOOSE = { attackAt: 60, seconds: 60 * 60 }

interface Counted {
  count: number
  secondsLeft: number
}

/** Counters when Redis is not configured, as in src/lib/rate-limit.ts. */
const memory = new Map<string, { count: number; resetsAt: number }>()

function addInMemory(key: string, by: number, seconds: number): Counted {
  const now = Date.now()
  const found = memory.get(key)
  const entry = found && found.resetsAt > now ? found : { count: 0, resetsAt: now + seconds * 1000 }
  entry.count += by
  memory.set(key, entry)
  return { count: entry.count, secondsLeft: Math.ceil((entry.resetsAt - now) / 1000) }
}

/**
 * Adds to a fixed-window counter. If Redis cannot be read this throws in
 * production, so sign-in is refused, the same as the per-address limit.
 */
async function add(key: string, by: number, seconds: number): Promise<Counted> {
  const redis = getRedisClient()
  if (!redis) return addInMemory(key, by, seconds)
  try {
    const [, count, ttl] = await redis
      .multi()
      .set(key, 0, { nx: true, ex: seconds })
      .incrby(key, by)
      .ttl(key)
      .exec<[unknown, number, number]>()
    return { count, secondsLeft: ttl }
  } catch (error) {
    console.error("[sign-in-limit] Redis error:", error)
    if (process.env.NODE_ENV === "production") throw new Error("Sign-in limit unavailable")
    return addInMemory(key, by, seconds)
  }
}

async function forget(key: string): Promise<void> {
  memory.delete(key)
  await getRedisClient()?.del(key)
}

/**
 * The email never reaches the store. Keyed like the attending-card hashes
 * (the `login:` prefix keeps the two apart); plain SHA-256 where that key is
 * not configured, so sign-in does not depend on it.
 */
function hashEmail(email: string): string {
  const value = `login:${email}`
  try {
    return hmacEmail(value)
  } catch (error) {
    if (!(error instanceof MissingHmacKeyError)) throw error
    return createHash("sha256").update(value.toLowerCase()).digest("hex")
  }
}

/** IPv6 by /48 here: one customer is often given that much, so a /64 is cheap. */
function addressKey(headers: Headers): string {
  const key = visitorLimitKey(headers)
  return key.startsWith("v6:") ? key.split(":").slice(0, 4).join(":") : key
}

function keys(email: string, headers: Headers) {
  const account = hashEmail(email.trim().toLowerCase())
  return {
    account,
    tight: `cck:signin:tight:${account}:${addressKey(headers)}`,
    loose: `cck:signin:account:${account}`,
    alert: `cck:signin:alert:${account}`,
  }
}

/** One log line and one audit entry an hour, with the keyed hash only. */
async function reportAttack(account: string, alertKey: string, failures: number): Promise<void> {
  if ((await add(alertKey, 1, LOOSE.seconds)).count !== 1) return
  console.warn(JSON.stringify({ kind: "signin-under-attack", account, failures }))
  const { logAudit, SYSTEM_USER_ID } = await import("@/lib/audit-log")
  await logAudit({
    userId: SYSTEM_USER_ID,
    action: "SIGNIN_UNDER_ATTACK",
    entity: "SignIn",
    entityId: account,
    changes: { failures },
  })
}

export type SignInTry =
  | { ok: false; minutes: number }
  | { ok: true; succeeded: () => Promise<void> }

const locked = (secondsLeft: number): SignInTry => ({ ok: false, minutes: Math.max(1, Math.ceil(secondsLeft / 60)) })

export async function reserveSignInTry(email: string, headers: Headers): Promise<SignInTry> {
  const { account, tight, loose, alert } = keys(email, headers)
  const own = await add(tight, 1, TIGHT.seconds)
  // A refused try was never checked, so it is not a failure on the account.
  if (own.count > TIGHT.max) return locked(own.secondsLeft)
  // Decided on what this increment returns: a count read beforehand is stale
  // for tries sent together.
  const failuresBefore = (await add(loose, 1, LOOSE.seconds)).count - 1
  if (failuresBefore >= LOOSE.attackAt) {
    await reportAttack(account, alert, failuresBefore)
    if (own.count > TIGHT.maxUnderAttack) {
      await add(loose, -1, LOOSE.seconds)
      return locked(own.secondsLeft)
    }
  }
  return {
    ok: true,
    // Never fails a correct password: a count left behind expires on its own.
    succeeded: async () => {
      try {
        await forget(tight)
        await add(loose, -1, LOOSE.seconds)
      } catch (error) {
        console.error("[sign-in-limit] Could not clear after sign-in:", error)
      }
    },
  }
}

/** After a password reset: the owner has proved the inbox, so this address starts clean. */
export async function clearSignInTries(email: string, headers: Headers): Promise<void> {
  try {
    await forget(keys(email, headers).tight)
  } catch (error) {
    console.error("[sign-in-limit] Could not clear after a reset:", error)
  }
}
