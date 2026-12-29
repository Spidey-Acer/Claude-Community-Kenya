"use client";

/**
 * KaribuHeader: the 56px top bar. Logo, the community name on one line and
 * Sign in on phones (Join is on the cover and at the foot of the pages); from `lg` it also carries the five doors, a sign-in link and the theme toggle (the phone menu sheet, which holds
 * Appearance, does not exist on desktop). Only Home overlays its cover.
 */

import Link from "next/link";
import { useSyncExternalStore } from "react";
import styles from "./Home.module.css";
import { SiteImage } from "@/components/karibu/kit/SiteImage";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { JOIN_NAV, PRIMARY_NAV, isNavActive } from "@/components/karibu/nav-links";
import { NavPending } from "@/components/karibu/NavPending";
import { KaribuThemeToggle } from "@/components/karibu/KaribuThemeToggle";
import { TextSize } from "@/components/karibu/TextSize";
import { WRAP } from "@/components/karibu/kit";
import { HeaderMemberMenu } from "@/components/member/HeaderMemberMenu";

function onScroll(update: () => void) {
  window.addEventListener("scroll", update, { passive: true });
  return () => window.removeEventListener("scroll", update);
}

function idle() { return () => {}; }

export function KaribuHeader() {
  const pathname = usePathname();
  const home = pathname === "/";
  const scrolled = useSyncExternalStore(home ? onScroll : idle, () => window.scrollY > 8, () => false);
  const { data: session, status } = useSession();
  const isAuthed = status === "authenticated";

  return (
    <header className={`${home ? styles.header : "sticky"} top-0 z-50 h-header border-b border-sand bg-paper pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]`}
      data-cover={home && !scrolled || undefined}>
      <div className={`${WRAP} flex h-full items-center gap-3`}>
        <Link
          href="/"
          aria-label="Claude Community Kenya, home"
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 lg:flex-none"
        >
          <SiteImage
            fallback={false}
            src="/images/cck-logo.webp"
            alt=""
            width={34}
            height={34}
            priority
            className="h-[34px] w-[34px] shrink-0 rounded-full"
          />
          <span className="min-w-0 truncate font-display text-small font-semibold leading-tight tracking-tight text-ink sm:text-body lg:text-subtitle">
            Claude Community Kenya
          </span>
        </Link>

        <nav aria-label="Main" className="ml-auto hidden items-center gap-1 lg:flex">
          <ul className="flex items-center gap-1">
            {PRIMARY_NAV.map((item) => {
              const active = isNavActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative inline-flex min-h-11 items-center px-3 font-inter text-small font-medium transition-colors lg:text-body ${
                      active ? "text-clay" : "text-ink-soft hover:text-clay"
                    }`}
                  >
                    {item.label}
                    <NavPending href={item.href} label={item.label} />
                  </Link>
                </li>
              );
            })}
          </ul>
          {status === "unauthenticated" && (
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center px-3 font-inter text-small font-medium text-ink-soft transition-colors hover:text-clay lg:text-body"
            >
              Sign in
            </Link>
          )}
          <TextSize />
          <KaribuThemeToggle />
        </nav>

        {status === "unauthenticated" && (
          <Link href="/login" className="inline-flex h-11 shrink-0 items-center rounded-ctl bg-band-bg px-4 font-inter text-small font-semibold text-on-band transition-colors hover:bg-band-bg-hover lg:hidden">
            Sign in
          </Link>
        )}

        {isAuthed ? (
          <HeaderMemberMenu name={session.user?.name} />
        ) : (
          // Held in place but unseen while the session loads, so a member never sees "Join" flash.
          <Link
            href={JOIN_NAV.href}
            className={`hidden h-11 shrink-0 items-center rounded-ctl bg-band-bg px-4 font-inter text-small font-semibold text-on-band transition-colors hover:bg-band-bg-hover lg:inline-flex ${status === "loading" ? "invisible" : ""}`}
          >
            {JOIN_NAV.label}
          </Link>
        )}
      </div>
    </header>
  );
}
