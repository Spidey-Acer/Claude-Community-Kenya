"use client";

/**
 * KaribuMobileMenu: the phone menu for the HeroUI navbar (UI redesign).
 *
 * A fixed, full-viewport overlay (inset 0, 100dvh) rendered into <body>
 * through a portal, so no sticky or blurred ancestor can offset it and it
 * opens in the same place at any scroll position. While it is open the page
 * behind is locked (html.cck-menu-open) and fixed bottom bars are hidden. The
 * list scrolls on its own, with safe-area padding, so every row, the account
 * link and the theme control can always be reached. Escape, the close button
 * and any link close it; the navbar also closes it on route change.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { signOut } from "next-auth/react";
import { X } from "lucide-react";
import { handleTrapKeyDown } from "@/components/karibu/focus-trap";
import { KaribuThemeToggle } from "@/components/karibu/KaribuThemeToggle";
import {
  JOIN_NAV,
  PRIMARY_NAV,
  SHEET_NAV,
  isNavActive,
  sheetAccountLinks,
  type NavItem,
} from "@/components/karibu/nav-links";

interface Props {
  open: boolean;
  onClose: () => void;
  pathname: string;
  isAuthed: boolean;
}

/** Primary doors first, then the extra sheet rows that are not already doors. */
function menuItems(): NavItem[] {
  const seen = new Set(PRIMARY_NAV.map((item) => item.href));
  return [...PRIMARY_NAV, ...SHEET_NAV.filter((item) => !seen.has(item.href))];
}

const ROW =
  "flex min-h-12 items-center justify-between gap-3 border-b border-sand py-2.5 font-display text-[1.375rem] leading-tight text-ink transition-colors hover:text-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay";

export function KaribuMobileMenu({ open, onClose, pathname, isAuthed }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the portal target only exists in the browser
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.classList.add("cck-menu-open");
    const returnTo = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (panelRef.current) handleTrapKeyDown(event, panelRef.current);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      root.classList.remove("cck-menu-open");
      document.removeEventListener("keydown", onKey);
      returnTo?.focus?.();
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      ref={panelRef}
      id="site-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      tabIndex={-1}
      className="fixed inset-0 z-[100] flex h-dvh font-inter min-h-0 flex-col bg-paper text-ink focus:outline-none"
    >
      <div className="flex h-[64px] shrink-0 items-center justify-between gap-3 border-b border-sand px-5 pt-[env(safe-area-inset-top)] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))]">
        <Link href="/" onClick={onClose} className="flex min-h-11 items-center gap-2.5" aria-label="Claude Community Kenya, home">
          <Image src="/images/cck-logo.webp" alt="" width={30} height={30} className="size-[30px] rounded-full" />
          <span className="font-display text-body text-ink">Claude Community Kenya</span>
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="grid size-11 place-items-center rounded-full border border-sand-2 bg-paper-card text-ink"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>

      <nav
        aria-label="Mobile"
        data-lenis-prevent
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2 pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))]"
      >
        <ul>
          {menuItems().map((item) => {
            const active = isNavActive(pathname, item);
            return (
              <li key={item.href}>
                <Link href={item.href} onClick={onClose} aria-current={active ? "page" : undefined} className={ROW}>
                  {item.label}
                  <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${active ? "bg-clay" : "bg-sand-2"}`} />
                </Link>
              </li>
            );
          })}
          {sheetAccountLinks(isAuthed).map((link) => (
            <li key={link.label}>
              {link.href ? (
                <Link href={link.href} onClick={onClose} className={ROW}>
                  {link.label}
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-sand-2" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    void signOut({ callbackUrl: "/" });
                  }}
                  className={`${ROW} w-full text-left`}
                >
                  {link.label}
                </button>
              )}
            </li>
          ))}
        </ul>
        <Link
          href={JOIN_NAV.href}
          onClick={onClose}
          className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-band-bg font-inter text-body font-medium text-on-band"
        >
          {JOIN_NAV.label} the community
        </Link>
        <div className="mt-5">
          <p className="mb-2 font-inter text-small text-ink-muted">Appearance</p>
          <KaribuThemeToggle variant="segmented" />
        </div>
      </nav>
    </div>,
    document.body,
  );
}
