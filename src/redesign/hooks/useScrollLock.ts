"use client";

/**
 * Page scroll lock for modals, drawers and the search palette (round 7).
 * While any lock is held: html gets .modal-open (overflow hidden on html and body, see globals.css), the
 * scrollbar width is padded back so nothing shifts, and SummitMotion stops Lenis. Locks are counted, so two
 * overlays can open and close in any order. Scrollable panels inside an overlay should carry data-lenis-prevent
 * and overscroll-behavior: contain so the wheel and touch scroll the panel, not the page.
 */
import { useEffect } from "react";

let held = 0;

export function lockScroll(): () => void {
  const html = document.documentElement;
  if (held++ === 0) {
    html.style.setProperty("--scrollbar-comp", `${Math.max(0, window.innerWidth - html.clientWidth)}px`);
    html.classList.add("modal-open");
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--held === 0) {
      html.classList.remove("modal-open");
      html.style.removeProperty("--scrollbar-comp");
    }
  };
}

export function useScrollLock(active: boolean) {
  useEffect(() => (active ? lockScroll() : undefined), [active]);
}
