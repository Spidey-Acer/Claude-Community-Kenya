/**
 * The form in which an email keys a counter: never the address itself. Keyed
 * like the attending-card hashes (`purpose` keeps every use apart); plain
 * SHA-256 where that key is not configured.
 */
import { createHash } from "node:crypto"
import { hmacEmail, MissingHmacKeyError } from "@/lib/attending/hmac-email"

export function emailKey(purpose: "login" | "mail", email: string): string {
  const value = `${purpose}:${email.trim().toLowerCase()}`
  try {
    return hmacEmail(value)
  } catch (error) {
    if (!(error instanceof MissingHmacKeyError)) throw error
    return createHash("sha256").update(value).digest("hex")
  }
}
