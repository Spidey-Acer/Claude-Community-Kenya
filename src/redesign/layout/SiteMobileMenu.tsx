"use client";

/**
 * Phone menu (round 15 fix). A fixed, full-viewport overlay (inset 0, 100dvh) rendered into <body> through
 * a portal, so no sticky or blurred ancestor can offset it: it opens at the top of the screen at any scroll
 * position. The page behind is locked (useScrollLock), the Next meetup bar steps aside (html.modal-open), the
 * list scrolls on its own with safe-area padding, and Escape, the close button or any link closes it.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/redesign/lib/format";
import { useScrollLock } from "@/redesign/hooks/useScrollLock";
import { KeNavMark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export function SiteMobileMenu({
  open,
  onClose,
  links,
  isActive,
  whatsapp,
}: {
  open: boolean;
  onClose: () => void;
  links: { href: string; label: string }[];
  isActive: (href: string) => boolean;
  whatsapp: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useScrollLock(open);

  useEffect(() => {
    // The portal target only exists in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      back?.focus?.();
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      ref={panel}
      id="site-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      tabIndex={-1}
      className="fixed inset-0 z-[100] flex h-dvh min-h-0 flex-col bg-paper text-ink focus:outline-none"
    >
      <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-sand-2/70 pt-[env(safe-area-inset-top)] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))]">
        <Link href="/" onClick={onClose} aria-label="Claude Community Kenya home" className="block py-1">
          <KeNavMark className="block h-[30px] w-auto text-ink" />
        </Link>
        <button type="button" onClick={onClose} aria-label="Close menu" className="grid size-11 place-items-center rounded-full border border-sand-2 bg-paper-card text-ink">
          <svg viewBox="0 0 28 14" className="w-6" aria-hidden="true"><path d="M7 1l14 12M21 1L7 13" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>
      </div>
      <nav
        aria-label="Mobile"
        data-lenis-prevent
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))]"
      >
        <ul>
          {links.map((n) => (
            <li key={n.href} className="border-b border-sand-2/70">
              <Link
                href={n.href}
                onClick={onClose}
                aria-current={isActive(n.href) ? "page" : undefined}
                className="flex min-h-12 items-center justify-between py-2.5 font-serif text-[1.375rem] leading-tight text-ink"
              >
                {n.label}
                <span aria-hidden="true" className={cn("size-2 rounded-full", isActive(n.href) ? "bg-clay" : "bg-sand-2")} />
              </Link>
            </li>
          ))}
        </ul>
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" onClick={onClose} className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-clay font-semibold text-paper-card">
          Join on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
        </a>
        <div className="mt-3 flex justify-center">
          <ThemeToggle withLabel />
        </div>
      </nav>
    </div>,
    document.body,
  );
}
