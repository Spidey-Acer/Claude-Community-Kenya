/**
 * The `callbackUrl` carried by the sign-up, sign-in and confirmation links.
 * Only a path on this site survives. Used by server and browser code.
 */
import { safeReturnPath } from "@/lib/safe-return-path"

/** A stand-in origin: anything that resolves away from it names another site. */
const ANY_SITE = "https://this-site.invalid"

export function safeCallback(raw: string | null | undefined): string | null {
  return safeReturnPath(raw, ANY_SITE)
}

export function withCallback(href: string, raw: string | null | undefined): string {
  const callback = safeCallback(raw)
  if (!callback) return href
  return `${href}${href.includes("?") ? "&" : "?"}callbackUrl=${encodeURIComponent(callback)}`
}
