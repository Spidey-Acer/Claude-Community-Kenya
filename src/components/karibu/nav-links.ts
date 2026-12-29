/**
 * Primary navigation for the public site (spec S1): the five doors plus the
 * Join button, the phone tabs and the phone menu sheet. The lists below feed
 * the desktop bar, the tabs and the sheet, so they cannot drift. Every `href` must be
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

/** Phone bottom tabs: Home, Events, Learn, Showcase. The fifth tab is Menu, a button, not a NavItem. */
export const TAB_NAV: readonly NavItem[] = [
  { label: "Home", href: "/" },
  PRIMARY_NAV[0],
  PRIMARY_NAV[1],
  PRIMARY_NAV[2],
];

/** Phone menu sheet rows: the doors that are not tabs. */
export const SHEET_NAV: readonly NavItem[] = [
  { label: "Reports", href: "/reports", alsoActiveOn: ["/impact-lab", "/conversations"] },
  { label: "Blog", href: "/blog" },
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
  if (!isAuthed) return [{ label: "Sign in", href: "/login" }, JOIN_NAV];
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
