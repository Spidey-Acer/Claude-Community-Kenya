/**
 * Primary navigation for the public site (spec S1): the five doors plus the
 * Join button and the phone menu. The lists below feed
 * the desktop bar and the phone menu, so they cannot drift. Every `href` must be
 * a route that exists under `src/app`; `__tests__/nav-links.test.ts` checks it.
 */

export interface NavItem {
  label: string;
  href: string;
  /** Extra path prefixes that count as "on this door" (pages that hang off it). */
  alsoActiveOn?: readonly string[];
}

/** Desktop bar and mobile sheet, in order. */
export const PRIMARY_NAV: readonly NavItem[] = [
  { label: "Events", href: "/events" },
  { label: "Learn", href: "/resources" },
  { label: "Showcase", href: "/showcase" },
  { label: "Reports", href: "/reports", alsoActiveOn: ["/impact-lab", "/conversations"] },
  { label: "About", href: "/about" },
];

/** The one button: join the community. */
export const JOIN_NAV: NavItem = { label: "Join", href: "/join" };

/** Phone menu rows: the doors that are not in the primary bar. */
export const SHEET_NAV: readonly NavItem[] = [
  { label: "Reports", href: "/reports", alsoActiveOn: ["/impact-lab", "/conversations"] },
  { label: "About", href: "/about" },
  { label: "Get involved", href: "/get-involved" },
  { label: "Questions", href: "/faq" },
  { label: "Code of conduct", href: "/code-of-conduct" },
];

export interface SheetAccountLink {
  label: string;
  href?: string;
  action?: "signOut";
}

/** Account row(s) at the foot of the menu sheet. */
export function sheetAccountLinks(isAuthed: boolean): SheetAccountLink[] {
  if (!isAuthed) return [{ label: "Sign in", href: "/login" }];
  return [
    { label: "Dashboard", href: "/dashboard" },
    { label: "Sign out", action: "signOut" },
  ];
}

/** True when `pathname` is the item's page or a page beneath it. */
export function isNavActive(pathname: string, item: NavItem): boolean {
  if (item.href === "/") return pathname === "/";
  return [item.href, ...(item.alsoActiveOn ?? [])].some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
