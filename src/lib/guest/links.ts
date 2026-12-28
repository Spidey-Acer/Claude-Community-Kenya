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

/**
 * Leaves sign-in, sign-up or confirmation by loading the next page as a whole
 * document. An app-router move would keep this page's rules, and the card page
 * has stricter ones (CSP, no analytics). Never back to a sign-in form, which
 * would reload for ever.
 */
export function leaveFor(raw: string | null | undefined, fallback: string, location: Pick<Location, "replace">): void {
  const path = safeCallback(raw)
  location.replace(path && !/^\/(login|signup)(?![\w-])/.test(path) ? path : fallback)
}
