/**
 * Route knowledge for the "I'm attending" card page, shared by the analytics
 * switch-off (GoogleAnalytics.tsx) and the Content-Security-Policy header
 * (next.config.ts). Pure strings, importable from both client and config.
 */

/** Next.js header-source pattern for the page, used by next.config.ts. */
export const ATTENDING_HEADER_SOURCE = "/dashboard/card"

const ATTENDING_PATH = /^\/dashboard\/card\/?$/

/** True for /dashboard/card. */
export function isAttendingPath(pathname: string | null): boolean {
  return pathname !== null && ATTENDING_PATH.test(pathname)
}

/**
 * Content-Security-Policy for the page. `connect-src 'self'` means script on
 * the page can only talk to this site (the session and the confirmation mail), so a photo cannot be
 * sent anywhere else. Inline scripts and styles stay allowed because Next.js
 * hydration and next/font emit them and the site has no nonce pipeline;
 * `unsafe-eval` is added only in development for React's debugging tools.
 */
export function buildAttendingCsp(isDevelopment: boolean): string {
  const scriptSrc = ["'self'", "'unsafe-inline'", ...(isDevelopment ? ["'unsafe-eval'"] : [])].join(" ")
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ")
}

/** True when analytics must be off for this path (the attending page promises no tracking). */
export function isAnalyticsDisabled(pathname: string | null): boolean {
  return isAttendingPath(pathname)
}

/** How this document was first loaded, from the browser's navigation timing. */
export interface DocumentEntry {
  url: string
  type: string
}

/**
 * True when the card page was reached without a document load of its own, so
 * its Content-Security-Policy is not in force, or with analytics already in the
 * document. A reload of the card page never asks for another.
 */
export function needsFullLoad(entry: DocumentEntry | undefined, hasTracker: boolean): boolean {
  if (!entry) return hasTracker
  if (!isAttendingPath(new URL(entry.url).pathname)) return true
  return hasTracker && entry.type !== "reload"
}
