"use client";

/**
 * KaribuMenuSheet: the phone "More" sheet that rises from the bottom tabs.
 * Doors that are not tabs, the Appearance toggle, WhatsApp and Discord, and
 * the account links. Modal: focus moves into it on open, Tab is trapped,
 * Escape and the scrim close it, the page behind does not scroll. Focus goes
 * back to the Menu tab on close (the owner passes `returnFocusRef`).
 */

import { useEffect, useRef, type RefObject } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { forgetEntry } from "@/lib/member/forget-entry";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronRight, X } from "lucide-react";
import { SHEET_NAV, isNavActive, sheetAccountLinks } from "@/components/karibu/nav-links";
import { handleTrapKeyDown } from "@/components/karibu/focus-trap";
import { KaribuThemeToggle } from "@/components/karibu/KaribuThemeToggle";
import { TextSize } from "@/components/karibu/TextSize";
import { BTN_OUTLINE, Button } from "@/components/karibu/kit";
import { useSocialLinks } from "@/contexts/SocialLinksContext";

interface KaribuMenuSheetProps {
  open: boolean;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
}

export function KaribuMenuSheet({ open, onClose, returnFocusRef }: KaribuMenuSheetProps) {
  const pathname = usePathname();
  const { status } = useSession();
  const { whatsapp, discord } = useSocialLinks();
  const reduceMotion = useReducedMotion();
  const sheetRef = useRef<HTMLDivElement>(null);
  const accountLinks = sheetAccountLinks(status === "authenticated");

  // Scroll lock, Escape, focus in on open and back out on close.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const returnTarget = returnFocusRef.current;
    sheetRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      returnTarget?.focus();
    };
  }, [open, onClose, returnFocusRef]);

  if (!open) return null;

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className="fixed inset-0 z-[60] bg-panel-dark/60"
      />
      <motion.div
        ref={sheetRef}
        id="karibu-menu-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        tabIndex={-1}
        onKeyDown={(event) => sheetRef.current && handleTrapKeyDown(event, sheetRef.current)}
        onClick={(event) => {
          // One handler for every link in the sheet, including a link to the current page.
          if ((event.target as HTMLElement).closest("a")) onClose();
        }}
        initial={reduceMotion ? false : { y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
        className="fixed inset-x-0 bottom-0 z-[70] max-h-[85dvh] overflow-y-auto rounded-t-panel bg-paper px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 focus:outline-none"
      >
        <div aria-hidden="true" className="mx-auto mb-1.5 mt-1 h-1 w-10 rounded-full bg-sand-2" />
        <div className="flex min-h-12 items-center justify-between">
          <p className="font-inter text-caption font-semibold text-ink-muted">More</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="-mr-2.5 grid h-11 w-11 place-items-center text-ink-soft"
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>

        <ul>
          {SHEET_NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isNavActive(pathname, item) ? "page" : undefined}
                className="flex min-h-14 items-center justify-between border-t border-sand font-display text-subtitle font-medium text-ink first:border-t-0"
              >
                {item.label}
                <ChevronRight size={20} aria-hidden="true" className="text-ink-muted" />
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <p className="font-inter text-caption font-semibold text-ink-muted">Appearance</p>
            <KaribuThemeToggle variant="segmented" />
          </div>
          <div className="flex flex-col gap-2">
            <p className="font-inter text-caption font-semibold text-ink-muted">Text size</p>
            <TextSize variant="segmented" />
          </div>
          {/* Social links share a row; account links get their own row so no label wraps at 360px. */}
          <div className="grid grid-cols-2 gap-2">
            {whatsapp && (
              <Button variant="outline" href={whatsapp} external>
                WhatsApp
              </Button>
            )}
            {discord && (
              <Button variant="outline" href={discord} external>
                Discord
              </Button>
            )}
          </div>
          <div className={`grid gap-2 ${accountLinks.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
            {accountLinks.map((link) =>
              link.href ? (
                <Button key={link.label} variant="outline" href={link.href}>
                  {link.label}
                </Button>
              ) : (
                <button
                  key={link.label}
                  type="button"
                  onClick={() => void forgetEntry().then(() => signOut({ callbackUrl: "/" }))}
                  className={BTN_OUTLINE}
                >
                  {link.label}
                </button>
              ),
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
