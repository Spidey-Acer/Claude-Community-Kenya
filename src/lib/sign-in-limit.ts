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
const TIGHT = { max: 10, seconds: 15 * 60 }
/** One account from anywhere: stops many-address guessing, needs 6 addresses to fill. */
const LOOSE = { max: 60, seconds: 60 * 60 }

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

function keys(email: string, headers: Headers) {
  const account = hashEmail(email.trim().toLowerCase())
  return {
    tight: `cck:signin:tight:${account}:${visitorLimitKey(headers)}`,
    loose: `cck:signin:account:${account}`,
  }
}

export type SignInTry =
  | { ok: false; minutes: number }
  | { ok: true; succeeded: () => Promise<void> }

const locked = (secondsLeft: number): SignInTry => ({ ok: false, minutes: Math.max(1, Math.ceil(secondsLeft / 60)) })

export async function reserveSignInTry(email: string, headers: Headers): Promise<SignInTry> {
  const { tight, loose } = keys(email, headers)
  const own = await add(tight, 1, TIGHT.seconds)
  // Refused here without touching the account count, so one address cannot fill it.
  if (own.count > TIGHT.max) return locked(own.secondsLeft)
  const all = await add(loose, 1, LOOSE.seconds)
  if (all.count > LOOSE.max) {
    await add(tight, -1, TIGHT.seconds)
    return locked(all.secondsLeft)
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

/** After a password reset: the owner has proved the inbox, so start clean. */
export async function clearSignInTries(email: string, headers: Headers): Promise<void> {
  try {
    const { tight, loose } = keys(email, headers)
    await forget(tight)
    await forget(loose)
  } catch (error) {
    console.error("[sign-in-limit] Could not clear after a reset:", error)
  }
}
