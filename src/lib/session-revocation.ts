/**
 * Session revocation on a credential change.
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
export type UserStamp = { passwordChangedAt: Date | null } | null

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
 * True when the session must end.
 *
 * @param tokenStamp the token's `pwdAt` claim; a missing or non-numeric value
 *   (tokens issued before this check existed) counts as null, so such a token
 *   stays valid only while the credential has never been changed
 * @param row the user's current row, or null when the user no longer exists
 */
export function isRevoked(tokenStamp: unknown, row: UserStamp): boolean {
  if (row === null) return true
  const issued = typeof tokenStamp === "number" ? tokenStamp : null
  return issued !== signInStamp(row)
}

export interface RevocationDeps {
  /** Reads the user's passwordChangedAt; resolves null when there is no such user. */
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
 * every cookie during a database blip.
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
      return isRevoked(token.pwdAt, row) ? null : token
    } catch (error) {
      console.error("[auth] revocation check failed", error)
      return token
    }
  }
}
