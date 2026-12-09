"use client";

/**
 * KaribuHeader: the site navbar (UI redesign), built on the HeroUI Navbar (v2,
 * MIT) and themed with the brand tokens in src/app/hero.ts. Logo and name, the
 * five doors from nav-links.ts, the theme toggle, Sign in or Dashboard (from
 * the real NextAuth session) and the Join button. Below xl the doors move into
 * KaribuMobileMenu, a full-viewport overlay opened by the menu toggle.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Navbar, NavbarBrand, NavbarContent, NavbarItem } from "@heroui/navbar";
import { JOIN_NAV, PRIMARY_NAV, isNavActive } from "@/components/karibu/nav-links";
import { KaribuThemeToggle } from "@/components/karibu/KaribuThemeToggle";
import { KaribuMobileMenu } from "@/components/karibu/KaribuMobileMenu";

export function KaribuHeader() {
  const pathname = usePathname() ?? "/";
  const { status } = useSession();
  const isAuthed = status === "authenticated";
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);
  const [scrolled, setScrolled] = useState(false);

  // Close on navigation: compare during render rather than in an effect.
  if (open && openedOn !== pathname) setOpen(false);

  const openMenu = useCallback(() => {
    setOpenedOn(pathname);
    setOpen(true);
  }, [pathname]);
  const closeMenu = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The menu is for phones and tablets; if the window grows to xl, close it.
  useEffect(() => {
    if (!open) return;
    const query = window.matchMedia("(min-width: 1280px)");
    const onChange = (event: MediaQueryListEvent) => event.matches && setOpen(false);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [open]);

  return (
    <div className="sticky top-0 z-50">
      <Navbar
        maxWidth="full"
        height="64px"
        position="static"
        aria-label="Site"
        classNames={{
          base: `border-0 transition-[background-color,box-shadow] duration-300 bg-paper ${
            scrolled ? "shadow-[0_10px_30px_-22px_rgba(20,20,19,0.6)]" : ""
          }`,
          wrapper: "mx-auto max-w-[1180px] px-5 md:px-10",
        }}
      >
        <NavbarBrand className="min-w-0 grow-0 basis-auto">
          <Link
            href="/"
            aria-label="Claude Community Kenya, home"
            className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg"
          >
            <Image
              src="/images/cck-logo.webp"
              alt=""
              width={34}
              height={34}
              priority
              className="size-[34px] shrink-0 rounded-full"
            />
            <span className="block min-w-0 max-w-[9.5rem] whitespace-normal font-display text-[15px] leading-[1.1] text-ink sm:max-w-none sm:whitespace-nowrap sm:truncate sm:text-body sm:leading-normal lg:text-subtitle">
              Claude Community Kenya
            </span>
          </Link>
        </NavbarBrand>

        <NavbarContent justify="center" as="ul" className="hidden gap-0.5 xl:flex">
          {PRIMARY_NAV.map((item) => {
            const active = isNavActive(pathname, item);
            return (
              <NavbarItem key={item.href} isActive={active}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative rounded-full px-3.5 py-2 font-inter text-[14.5px] font-medium transition-colors ${
                    active ? "text-ink" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {item.label}
                  {active ? (
                    <span aria-hidden="true" className="absolute inset-x-3.5 -bottom-0.5 h-[3px] rounded-full bg-clay" />
                  ) : null}
                </Link>
              </NavbarItem>
            );
          })}
        </NavbarContent>

        <NavbarContent justify="end" className="shrink-0 gap-2">
          <NavbarItem className="hidden sm:flex">
            <KaribuThemeToggle />
          </NavbarItem>
          <NavbarItem className="hidden sm:flex">
            <Link
              href={isAuthed ? "/dashboard" : "/login"}
              className="rounded-full px-3.5 py-2 font-inter text-[14.5px] font-medium text-ink-soft transition-colors hover:text-ink"
            >
              {isAuthed ? "Dashboard" : "Sign in"}
            </Link>
          </NavbarItem>
          <NavbarItem>
            <Link
              href={JOIN_NAV.href}
              className="inline-flex h-10 items-center rounded-full bg-band-bg px-4 font-inter sm:px-5 text-small font-medium text-on-band transition-colors hover:bg-band-bg-hover"
            >
              {JOIN_NAV.label}
            </Link>
          </NavbarItem>
          <NavbarItem className="xl:hidden">
            <button
              type="button"
              onClick={openMenu}
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="site-menu"
              className="grid size-11 place-items-center rounded-full border border-sand-2 bg-paper-card text-ink"
            >
              <svg viewBox="0 0 28 14" className="w-6" aria-hidden="true">
                <path d="M2 3h24M8 11h18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>
          </NavbarItem>
        </NavbarContent>
      </Navbar>
      <KaribuMobileMenu open={open} onClose={closeMenu} pathname={pathname} isAuthed={isAuthed} />
    </div>
  );
}
