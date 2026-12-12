/**
 * Session revocation on a credential change, a deactivation or a role change.
 *
 * The same per-read row check also ends the session when the user's row says
 * `active = false` or carries a role other than the token's `role` claim.
 *
 * Sessions are Auth.js JWTs. Every credential write stamps
 * `users.passwordChangedAt` with the app clock. At sign-in, authorize() reads
 * that stamp from the SAME row as the hash it verifies, and the token stores
 * it as `pwdAt`. On every later read the token is valid only while `pwdAt`
 * still equals the database value. Equality, not ordering: a sign-in that
 * verified the old hash while a reset committed (bcrypt takes 0.2-0.4 s)
 * carries the old stamp, so it is rejected on its next read, whatever its
 * loginTime says.
 *
 * A revoked token makes the callback return null, which Auth.js treats as
 * signed out (and clears the cookie on /api/auth/session).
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

/** The part of a users row the check reads; null when the row does not exist. */
export type UserStamp = { passwordChangedAt: Date | null; active: boolean; role: string } | null

/** The token claims the check compares against the row. */
export interface TokenClaims {
  pwdAt?: unknown
  role?: unknown
  loginTime?: unknown
}

/**
 * Absolute session cap: 7 days from sign-in, in ms. The 24-hour idle limit
 * (src/auth.config.ts) rolls forward on every read; this one does not.
 */
export const MAX_SESSION_AGE_MS = 7 * 24 * 60 * 60 * 1000

/**
 * True when the token is older than the absolute cap.
 *
 * A missing or non-numeric `loginTime` counts as past the cap. Every token
 * minted since auth was added (commit 4be17694, 2026-03-04) sets loginTime at
 * sign-in through the only provider, Credentials, and no later call rewrites
 * it, so a live token without one is not expected.
 *
 * @param loginTime the token's `loginTime` claim (ms since epoch)
 * @param now the current time in ms; defaults to the clock
 */
export function isPastCap(loginTime: unknown, now: number = Date.now()): boolean {
  if (typeof loginTime !== "number") return true
  return now - loginTime > MAX_SESSION_AGE_MS
}

/**
 * The value a sign-in records in the token: the row's passwordChangedAt in
 * ms since epoch, or null when the credential was never changed.
 *
 * @param row the users row whose hash authorize() just verified
 */
export function signInStamp(row: { passwordChangedAt: Date | null }): number | null {
  return row.passwordChangedAt?.getTime() ?? null
}

/**
 * True when the session must end: it is past the 7-day absolute cap, or the
 * user no longer exists, was deactivated, has a different role than the token
 * carries, or changed the credential.
 *
 * A role that differs in either direction revokes. A demoted admin loses admin
 * on the next read instead of keeping it until the token expires; a promoted
 * user signs in again to pick up the new role. The token is never rewritten
 * to the new role (see the invariant above).
 *
 * @param token the token's claims. A missing or non-numeric `pwdAt` (tokens
 *   issued before this check existed) counts as null, so such a token stays
 *   valid only while the credential has never been changed. A missing `role`
 *   never equals the row's role, so such a token is revoked. A missing
 *   `loginTime` is past the cap (see isPastCap).
 * @param row the user's current row, or null when the user no longer exists
 * @param now the current time in ms; defaults to the clock
 */
export function isRevoked(token: TokenClaims, row: UserStamp, now: number = Date.now()): boolean {
  if (isPastCap(token.loginTime, now)) return true
  if (row === null || !row.active) return true
  if (token.role !== row.role) return true
  const issued = typeof token.pwdAt === "number" ? token.pwdAt : null
  return issued !== signInStamp(row)
}

export interface RevocationDeps {
  /** Reads the user's passwordChangedAt, active and role; resolves null when there is no such user. */
  loadUserStamp: (userId: string) => Promise<UserStamp>
}

interface JwtParams {
  token: JWT
  user?: User | null
}

/**
 * Builds the Auth.js `jwt` callback.
 *
 * At sign-in (`user` present) it seeds role, loginTime, sessionId and pwdAt
 * (the stamp authorize() returned). On every other call it checks the token
 * against the database and returns the same token or null. If the database
 * read fails it logs and returns the token (fail open): throwing would clear
 * every cookie during a database blip. The 7-day cap still applies then.
 */
export function createJwtCallback(deps: RevocationDeps) {
  return async function jwt({ token, user }: JwtParams): Promise<JWT | null> {
    if (user && typeof user === "object" && "role" in user) {
      const signedIn = user as { role?: string; pwdAt?: number | null }
      token.role = signedIn.role
      token.loginTime = Date.now()
      token.sessionId = crypto.randomUUID()
      token.pwdAt = typeof signedIn.pwdAt === "number" ? signedIn.pwdAt : null
      return token
    }

    if (!token.sub) return token

    try {
      const row = await deps.loadUserStamp(token.sub)
      const claims = { pwdAt: token.pwdAt, role: token.role, loginTime: token.loginTime }
      return isRevoked(claims, row) ? null : token
    } catch (error) {
      console.error("[auth] revocation check failed", error)
      // Fail open on the database checks only; the 7-day cap needs no read.
      return isPastCap(token.loginTime) ? null : token
    }
  }
}
