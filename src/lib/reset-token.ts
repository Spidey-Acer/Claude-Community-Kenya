/**
 * reset-token: emailed single-use tokens (password reset and email
 * verification) are stored only as their sha256 (hex).
 *
 * The raw token travels in the emailed link and is never written down, so a
 * read of the User table (a backup, a leaked query, a support screenshot) is
 * not enough to reset anyone's password or verify an address. The token is 32
 * random bytes, so an unsalted fast hash is enough: there is nothing to
 * brute-force.
 */
import { createHash } from "node:crypto"

/** The value kept in User.passwordResetToken for a given raw token. */
export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

/** The value kept in User.emailVerificationToken for a given raw token. */
export const hashVerificationToken = hashResetToken
