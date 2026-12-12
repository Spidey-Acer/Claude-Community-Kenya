/**
 * Same-origin guard for the callbackUrl query parameter on the sign-in page.
 *
 * Only a same-site relative path is returned, normalised through the URL parser so the
 * result always starts with a single "/". Absolute URLs to other origins, protocol-relative
 * URLs (//evil.example), backslash tricks (/\evil.example), control characters and any other
 * scheme (javascript:, data:) return null, and the caller falls back to /dashboard.
 */

const SAFE_BASE = "https://callback.invalid";
const UNSAFE_CHARACTERS = /[\\\u0000-\u001f\u007f]/;

export const DEFAULT_AFTER_SIGN_IN = "/dashboard";

export function safeCallbackPath(raw: string | null | undefined, base: string = SAFE_BASE): string | null {
  if (!raw) return null;
  // Browsers strip tabs and newlines inside URLs, so "/<tab>/evil.example" would become
  // "//evil.example". Backslashes are treated as slashes for http(s). Reject both up front.
  if (UNSAFE_CHARACTERS.test(raw)) return null;
  if (/^\s*\/\s*\//.test(raw)) return null;
  // The value must itself be a path (one leading slash) or a full http(s) URL. A bare word such as
  // "dashboard" would otherwise resolve against the base and slip through.
  if (!raw.startsWith("/") && !/^https?:\/\//i.test(raw)) return null;

  let url: URL;
  let origin: string;
  try {
    url = new URL(raw, base);
    origin = new URL(base).origin;
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  if (url.username || url.password) return null;

  const path = url.pathname + url.search;
  if (!path.startsWith("/") || path.startsWith("//")) return null;

  // An encoded slash or backslash right after the leading slash could be read as
  // protocol-relative by something that decodes the path.
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return null;
  }
  if (decoded.startsWith("//") || UNSAFE_CHARACTERS.test(decoded)) return null;

  return path;
}

/** The path to open after sign-in: the guarded callbackUrl, or /dashboard. */
export function afterSignInPath(raw: string | null | undefined, base?: string): string {
  return safeCallbackPath(raw, base) ?? DEFAULT_AFTER_SIGN_IN;
}
