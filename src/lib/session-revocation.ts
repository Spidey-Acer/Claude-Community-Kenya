/**
 * Session revocation on a credential change.
 *
 * Sessions are Auth.js JWTs. Every token carries `loginTime` (set once, at
 * sign-in). Every password write stamps `users.passwordChangedAt` with the app
 * clock. A token whose loginTime is earlier than that stamp is stale, and the
 * Node jwt callback returns null for it, which makes Auth.js treat the request
 * as signed out and clear the cookie on /api/auth/session.
 *
 * Kept free of Prisma, React and Next imports so it can be unit-tested and run
 * inside @auth/core directly; src/auth.ts injects the database read.
 *
 * Invariant: on a non-sign-in call the callback returns the SAME token object,
 * unchanged, or null. It never adds or rewrites a claim. Re-issuing the token
 * per request is what produced the /admin <-> /admin/login loop in production.
 */

import type { JWT } from "next-auth/jwt"
import type { User } from "next-auth"

/**
 * True when the token was issued before the password last changed.
 *
 * @param loginTime the token's `loginTime` claim (ms since epoch); a missing
 *   or non-numeric value counts as 0, so it is stale once any change exists
 * @param passwordChangedAt the user's `passwordChangedAt`, or null if never changed
 */
export function isStale(loginTime: unknown, passwordChangedAt: Date | null): boolean {
  if (passwordChangedAt === null) return false
  const issued = typeof loginTime === "number" ? loginTime : 0
  return issued < passwordChangedAt.getTime()
}

export interface RevocationDeps {
  /** Reads the user's passwordChangedAt; null if never changed or no such user. */
  loadPasswordChangedAt: (userId: string) => Promise<Date | null>
}

interface JwtParams {
  token: JWT
  user?: User | null
}

/**
 * Builds the Auth.js `jwt` callback.
 *
 * At sign-in (`user` present) it seeds role, loginTime and sessionId, exactly
 * as before. On every other call it checks the token against the database and
 * returns the same token or null. If the database read fails it logs and
 * returns the token (fail open): throwing would clear every cookie during a
 * database blip.
 */
export function createJwtCallback(deps: RevocationDeps) {
  return async function jwt({ token, user }: JwtParams): Promise<JWT | null> {
    if (user && typeof user === "object" && "role" in user) {
      token.role = (user as { role?: string }).role
      token.loginTime = Date.now()
      token.sessionId = crypto.randomUUID()
      return token
    }

    if (!token.sub) return token

    try {
      const changedAt = await deps.loadPasswordChangedAt(token.sub)
      return isStale(token.loginTime, changedAt) ? null : token
    } catch (error) {
      console.error("[auth] revocation check failed", error)
      return token
    }
  }
}
