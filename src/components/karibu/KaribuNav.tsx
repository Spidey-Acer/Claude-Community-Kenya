"use client";

/**
 * KaribuNav: the public site's navigation chrome. A thin wrapper that owns
 * whether the phone menu sheet is open and renders the header, the fixed
 * bottom tabs and the sheet. No scroll listeners: the header never changes
 * and the tabs are always there. The sheet closes whenever the route changes.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { KaribuHeader } from "@/components/karibu/KaribuHeader";
import { KaribuTabs } from "@/components/karibu/KaribuTabs";
import { KaribuMenuSheet } from "@/components/karibu/KaribuMenuSheet";

export function KaribuNav() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openedOnPath, setOpenedOnPath] = useState(pathname);
  const menuTabRef = useRef<HTMLAnchorElement>(null);

  // Close on route change: compare during render rather than in an effect.
  if (menuOpen && openedOnPath !== pathname) setMenuOpen(false);

  const openMenu = useCallback(() => {
    setOpenedOnPath(pathname);
    setMenuOpen(true);
  }, [pathname]);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // The sheet is lg:hidden; if the viewport grows to lg while open, close it so the scroll lock releases.
  useEffect(() => {
    if (!menuOpen) return;
    const query = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMenuOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [menuOpen]);

  return (
    <>
      <KaribuHeader />
      <KaribuTabs menuOpen={menuOpen} onOpenMenu={openMenu} menuTabRef={menuTabRef} />
      <KaribuMenuSheet open={menuOpen} onClose={closeMenu} returnFocusRef={menuTabRef} />
    </>
  );
}
