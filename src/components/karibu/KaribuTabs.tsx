"use client";

/**
 * KaribuTabs: the fixed bottom tab bar on phones. Home, Events, Learn,
 * Showcase and a Menu cell that opens the sheet. Always rendered (no scroll
 * trigger), so it is in the server HTML. The Menu cell is an anchor to
 * `#site-links` (the footer link block): without JavaScript it jumps there,
 * with JavaScript the click is intercepted and the sheet opens.
 */

import type { KeyboardEvent, MouseEvent, Ref } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CalendarDays, Home, LayoutGrid, Menu, type LucideIcon } from "lucide-react";
import { NavPending } from "@/components/karibu/NavPending";
import { SHEET_NAV, TAB_NAV, isNavActive } from "@/components/karibu/nav-links";

const TAB_ICONS: Record<string, LucideIcon> = {
  "/": Home,
  "/events": CalendarDays,
  "/resources": BookOpen,
  "/showcase": LayoutGrid,
};

const CELL =
  "flex min-h-[var(--spacing-tabs)] w-full flex-col items-center justify-center gap-1 font-inter text-caption leading-none";
const WELL = "grid h-7 w-[52px] place-items-center rounded-full transition-colors";

interface KaribuTabsProps {
  menuOpen: boolean;
  onOpenMenu: () => void;
  menuTabRef: Ref<HTMLAnchorElement>;
}

export function KaribuTabs({ menuOpen, onOpenMenu, menuTabRef }: KaribuTabsProps) {
  const pathname = usePathname();

  const handleMenuClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    onOpenMenu();
  };

  // role="button" must answer Space like a real button (Enter already follows the anchor click).
  const handleMenuKeyDown = (event: KeyboardEvent<HTMLAnchorElement>) => {
    if (event.key !== " ") return;
    event.preventDefault();
    onOpenMenu();
  };

  // Lit while the sheet is open or the current page is one of the sheet's doors.
  const menuLit = menuOpen || SHEET_NAV.some((item) => isNavActive(pathname, item));

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-sand bg-paper-card pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {TAB_NAV.map((item) => {
          const Icon = TAB_ICONS[item.href] ?? Home;
          const active = isNavActive(pathname, item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative ${CELL} ${active ? "font-semibold text-clay" : "font-medium text-ink-muted"}`}
              >
                <span className={`${WELL} ${active ? "bg-clay/10" : ""}`}>
                  <Icon size={22} aria-hidden="true" />
                </span>
                {item.label}
                <NavPending href={item.href} label={item.label} />
              </Link>
            </li>
          );
        })}
        <li>
          <a
            ref={menuTabRef}
            href="#site-links"
            role="button"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            aria-controls="karibu-menu-sheet"
            onClick={handleMenuClick}
            onKeyDown={handleMenuKeyDown}
            className={`${CELL} ${menuLit ? "font-semibold text-clay" : "font-medium text-ink-muted"}`}
          >
            <span className={`${WELL} ${menuLit ? "bg-clay/10" : ""}`}>
              <Menu size={22} aria-hidden="true" />
            </span>
            Menu
          </a>
        </li>
      </ul>
    </nav>
  );
}
