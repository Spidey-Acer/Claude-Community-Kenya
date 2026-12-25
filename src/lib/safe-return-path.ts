/**
 * safe-return-path: decides where a `callbackUrl` may send someone after they
 * sign in. The answer is a path on this site, or `null` so the caller uses its
 * default.
 *
 * Checking the parsed origin is not enough. The parser folds dot segments, so
 * the path it hands back can begin with two slashes, which a browser reads as
 * another host. The returned string is therefore checked as well: exactly one
 * leading "/", followed by neither "/" nor "\".
 */

const SITE_PATH = /^\/(?![/\\])/

/** @param origin this site's own origin, e.g. `window.location.origin`. */
export function safeReturnPath(raw: string | null | undefined, origin: string): string | null {
  if (!raw) return null
  let url: URL
  try {
    url = new URL(raw, origin)
  } catch {
    return null
  }
  if (url.origin !== origin) return null
  const path = url.pathname + url.search + url.hash
  return SITE_PATH.test(path) ? path : null
}
