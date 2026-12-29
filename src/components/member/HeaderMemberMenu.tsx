"use client";

/** The signed-in member's initials in the site header, with a short menu. */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { forgetEntry } from "@/lib/member/forget-entry";
import { initialsOf } from "./initials";

const ITEM = "flex min-h-11 w-full items-center px-4 text-left font-inter text-body text-ink transition-colors hover:bg-paper-alt hover:text-clay";

export function HeaderMemberMenu({ name }: { name: string | null | undefined }) {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  // Open for the page it was opened on, so navigating closes it.
  const open = openOn === pathname;
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpenOn(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenOn(null);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={box}
      className="relative shrink-0"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpenOn(null);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="member-menu"
        aria-label="Your account"
        onClick={() => setOpenOn(open ? null : pathname)}
        className="grid size-11 place-items-center rounded-full bg-band-bg font-inter text-small font-semibold text-on-band transition-colors hover:bg-band-bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2"
      >
        {initialsOf(name)}
      </button>
      {open && (
        <ul id="member-menu" data-panel className="absolute right-0 top-[calc(100%+0.5rem)] w-52 overflow-hidden rounded-card border border-sand bg-paper-card py-1 shadow-lg">
          <li><Link href="/dashboard" onClick={() => setOpenOn(null)} className={ITEM}>Dashboard</Link></li>
          <li><Link href="/dashboard#projects" onClick={() => setOpenOn(null)} className={ITEM}>My projects</Link></li>
          <li className="border-t border-sand">
            <button type="button" onClick={() => void forgetEntry().then(() => signOut({ callbackUrl: "/" }))} className={ITEM}>Sign out</button>
          </li>
        </ul>
      )}
    </div>
  );
}
