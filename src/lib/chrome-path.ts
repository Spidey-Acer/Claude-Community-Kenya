/**
 * Decides which chrome a path wears. Karibu (warm light) is the default, so
 * unknown paths (404s) stay on-brand. Only the paths listed here still wear the
 * legacy Terminal Noir chrome; remove an entry when that area is converted.
 */

const LEGACY_CHROME_PREFIXES = ["/dashboard"] as const;

/** True when `pathname` is a legacy prefix or sits under it, matched by whole path segment. */
export function isLegacyChromePath(pathname: string): boolean {
  return LEGACY_CHROME_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
