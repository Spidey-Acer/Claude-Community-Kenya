/**
 * Nav guard: every nav target is a real route, the lists match spec S1, and
 * active-state matching covers pages beneath a door.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { JOIN_NAV, PRIMARY_NAV, SHEET_NAV, TAB_NAV, isNavActive, sheetAccountLinks } from "../nav-links";

function routeExists(href: string): boolean {
  const dir = href === "/" ? "" : href;
  const base = join(process.cwd(), "src/app", dir);
  if (existsSync(join(base, "page.tsx"))) return true;
  // Next.js route groups: check for page.tsx inside any (...) subdirectory
  if (existsSync(base)) {
    return readdirSync(base).some(
      (entry) => entry.startsWith("(") && existsSync(join(base, entry, "page.tsx")),
    );
  }
  return false;
}

describe("nav-links", () => {
  it("lists the spec doors in order", () => {
    expect(PRIMARY_NAV.map((item) => item.label)).toEqual(["Events", "Learn", "Showcase", "Reports", "About"]);
    expect(TAB_NAV.map((item) => item.label)).toEqual(["Home", "Events", "Learn", "Showcase"]);
    expect(JOIN_NAV.label).toBe("Join");
  });

  it.each([...PRIMARY_NAV, ...TAB_NAV, ...SHEET_NAV, JOIN_NAV].map((item) => [item.label, item.href]))(
    "%s -> %s is an existing route",
    (_label, href) => {
      expect(routeExists(href)).toBe(true);
    },
  );

  it("marks a door active on its own page and pages beneath it", () => {
    const events = PRIMARY_NAV[0];
    expect(isNavActive("/events", events)).toBe(true);
    expect(isNavActive("/events/some-slug", events)).toBe(true);
    expect(isNavActive("/eventsfoo", events)).toBe(false);
  });

  it("keeps Reports active on the pages that hang off it", () => {
    const reports = PRIMARY_NAV[3];
    expect(isNavActive("/impact-lab/cohort-1", reports)).toBe(true);
    expect(isNavActive("/conversations/x", reports)).toBe(true);
  });

  it("matches Home only on the root", () => {
    expect(isNavActive("/", TAB_NAV[0])).toBe(true);
    expect(isNavActive("/events", TAB_NAV[0])).toBe(false);
  });

  it("gives phones four tabs and five sheet links, with no route in both", () => {
    expect(TAB_NAV.map((i) => i.label)).toEqual(["Home", "Events", "Learn", "Showcase"]);
    expect(SHEET_NAV.map((i) => i.label)).toEqual([
      "Reports", "About", "Get involved", "Questions", "Code of conduct",
    ]);
    const tabs = new Set(TAB_NAV.map((i) => i.href));
    expect(SHEET_NAV.some((i) => tabs.has(i.href))).toBe(false);
  });

  it("offers sign out only to a signed-in visitor", () => {
    expect(sheetAccountLinks(false)).toEqual([{ label: "Sign in", href: "/login" }]);
    expect(sheetAccountLinks(true)).toEqual([
      { label: "Dashboard", href: "/dashboard" },
      { label: "Sign out", action: "signOut" },
    ]);
  });

  it.each(
    [...sheetAccountLinks(false), ...sheetAccountLinks(true)]
      .filter((link): link is { label: string; href: string } => Boolean(link.href))
      .map((link) => [link.label, link.href]),
  )("account link %s -> %s is an existing route", (_label, href) => {
    expect(routeExists(href)).toBe(true);
  });
});
