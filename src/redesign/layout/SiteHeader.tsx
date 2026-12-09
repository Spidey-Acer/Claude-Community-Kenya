"use client";

/**
 * Site navbar, built on the HeroUI Navbar (v2, MIT) and themed with the brand tokens in
 * src/app/hero.ts. Same links, logo, ⌘K search trigger, Sign in or Dashboard, and Join button.
 * Round 15: the mobile menu is SiteMobileMenu, a full-viewport overlay (Escape, the close button or a link closes it).
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Navbar, NavbarBrand, NavbarContent, NavbarItem } from "@heroui/navbar";
import { site } from "@/redesign/data/site";
import { cn } from "@/redesign/lib/format";
import { KeNavMark } from "./Logo";
import { openSearch } from "./SearchPalette";
import { ThemeToggle } from "./ThemeToggle";
import { SiteMobileMenu } from "./SiteMobileMenu";
import { isChromelessRoute } from "./FooterGate";

const SearchIcon = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
);

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);
  const [scrolled, setScrolled] = useState(false);
  // Round 15: the phone menu closes on navigation (compared during render, not in an effect).
  if (open && openedOn !== pathname) setOpen(false);
  const shell = useRef<HTMLDivElement>(null);
  // Belt and braces for the home hero hand-over: away from the home page nothing may keep the bar logo hidden.
  useEffect(() => {
    if (pathname === "/") return;
    const show = () => {
      const logo = shell.current?.querySelector<HTMLElement>("[data-site-logo]");
      logo?.style.removeProperty("opacity");
      logo?.style.removeProperty("visibility");
    };
    show();
    const id = requestAnimationFrame(show);
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  // Round 15: the phone menu is a full-viewport overlay (SiteMobileMenu), so no offset is measured any more.
  const onMenuOpenChange = useCallback((next: boolean) => {
    if (next) setOpenedOn(pathname);
    setOpen(next);
  }, [pathname]);
  const closeMenu = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The two-line menu icon in the season section opens this same menu.
  useEffect(() => {
    const onOpen = () => onMenuOpenChange(true);
    window.addEventListener("cck:open-menu", onOpen);
    return () => window.removeEventListener("cck:open-menu", onOpen);
  }, [onMenuOpenChange]);

  // Auth screens use their own framed card and member routes their own app shell, so the site bar stays out of the way.
  if (isChromelessRoute(pathname ?? "")) {
    return (
      <a href="#main-content" className="sr-only z-[100] rounded-full bg-ink px-4 py-2 text-paper-card focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to main content
      </a>
    );
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const signedIn = pathname.startsWith("/dashboard") || pathname.startsWith("/profile") || pathname.startsWith("/account");
  const menuLinks = [...site.nav, { href: "/join", label: "Join" }, { href: signedIn ? "/dashboard" : "/login", label: signedIn ? "Dashboard" : "Sign in" }];

  return (
    <>
      <a href="#main-content" className="sr-only z-[100] rounded-full bg-ink px-4 py-2 text-paper-card focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to main content
      </a>
      <div className="bg-clay text-paper-card">
        <p className="mx-auto max-w-7xl px-5 py-2 text-center font-display text-[13.5px] sm:px-8">
          <span aria-hidden="true" className="mr-2 not-italic">✳</span>
          Kenya&apos;s independent Claude builder community<span className="hidden sm:inline">. Nairobi, Mombasa, Kisumu.</span>
        </p>
      </div>
      <div ref={shell} data-site-header className="sticky top-0 z-50">
        <Navbar
          maxWidth="xl"
          height="68px"
          position="static"
          aria-label="Site"
          classNames={{
            base: cn(
              // Round 8: no border line under the bar in any state; a soft shadow only once scrolled.
              "border-0 transition-[background-color,box-shadow] duration-300 backdrop-saturate-100",
              scrolled ? "bg-paper/90 shadow-[0_10px_30px_-22px_rgba(35,32,27,0.35)] backdrop-blur-md" : "bg-paper backdrop-blur-none",
            ),
            wrapper: "max-w-7xl px-5 sm:px-8",
            item: "data-[active=true]:font-medium",
          }}
        >
          <NavbarBrand className="shrink-0 grow-0 basis-auto">
            {/* Round 8: the KE mark is the logo on every page; on the home page the hero mark shrinks into this slot. */}
            <Link
              href="/"
              data-site-logo
              // Only the home page hides the bar logo at first: its hero mark is the logo there and flies into
              // this slot on scroll (the hero script then shows it). Every other page shows it straight away.
              className={cn(
                "block rounded-lg py-1 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-clay",
                pathname === "/" && "motion-safe:invisible",
              )}
              aria-label="Claude Community Kenya home"
            >
              <KeNavMark className="block h-[30px] w-auto text-ink sm:h-[34px]" />
              <span className="sr-only">Claude Community Kenya</span>
            </Link>
          </NavbarBrand>

          <NavbarContent justify="center" className="hidden gap-0.5 xl:flex 2xl:gap-1" as="ul">
            {site.nav.map((n) => (
              <NavbarItem key={n.href} isActive={isActive(n.href)}>
                <Link
                  href={n.href}
                  aria-current={isActive(n.href) ? "page" : undefined}
                  className={cn("relative rounded-full px-3 py-2 text-[14.5px] 2xl:px-3.5 font-medium transition-colors", isActive(n.href) ? "text-ink" : "text-ink-soft hover:text-ink")}
                >
                  {n.label}
                  {isActive(n.href) && <span aria-hidden="true" className="absolute inset-x-3 -bottom-0.5 2xl:inset-x-3.5 h-[3px] rounded-full kikoi" />}
                </Link>
              </NavbarItem>
            ))}
          </NavbarContent>

          <NavbarContent justify="end" className="shrink-0 gap-2">
            <NavbarItem className="hidden md:flex">
              <button type="button" onClick={openSearch} aria-label="Search the site" className="inline-flex h-10 items-center gap-2 rounded-full border border-sand-2 bg-paper-card pl-3.5 pr-2 text-sm text-ink-muted hover:border-ink-faint">
                <SearchIcon className="size-4" />
                <span className={signedIn ? "hidden 2xl:inline" : "hidden xl:inline"}>Search</span>
                <kbd className="rounded-md border border-sand-2 bg-paper px-1.5 py-0.5 font-mono text-[11px]">⌘K</kbd>
              </button>
            </NavbarItem>
            <NavbarItem className="md:hidden">
              <button type="button" onClick={openSearch} aria-label="Search the site" className="grid size-11 place-items-center rounded-full border border-sand-2 bg-paper-card">
                <SearchIcon className="size-5" />
              </button>
            </NavbarItem>
            <NavbarItem className="hidden sm:flex">
              <ThemeToggle />
            </NavbarItem>
            <NavbarItem className="hidden sm:flex">
              {signedIn ? (
                <Link href="/dashboard" className="inline-flex h-10 items-center gap-2 rounded-full border border-sand-2 bg-paper-card pl-1.5 pr-4 text-sm font-semibold text-ink hover:border-clay">
                  <span className="grid size-7 place-items-center rounded-full bg-clay text-xs text-paper-card">WM</span>
                  Dashboard
                </Link>
              ) : (
                <Link href="/login" className="rounded-full px-3.5 py-2 text-[14.5px] font-medium text-ink-soft hover:text-ink">Sign in</Link>
              )}
            </NavbarItem>
            <NavbarItem className="hidden lg:flex">
              <a href={site.links.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-full bg-clay px-5 text-sm font-semibold text-paper-card shadow-[0_10px_24px_-14px_rgba(168,78,45,0.9)] hover:bg-clay-dark">
                Join on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </NavbarItem>
            <NavbarItem className="xl:hidden">
              <button
                type="button"
                onClick={() => onMenuOpenChange(true)}
                aria-label="Open menu"
                aria-expanded={open}
                aria-controls="site-menu"
                className="grid size-11 place-items-center rounded-full border border-sand-2 bg-paper-card text-ink"
              >
                <svg viewBox="0 0 28 14" className="w-6" aria-hidden="true"><path d="M2 3h24M8 11h18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
              </button>
            </NavbarItem>
          </NavbarContent>

        </Navbar>
      </div>
      <SiteMobileMenu open={open} onClose={closeMenu} links={menuLinks} isActive={isActive} whatsapp={site.links.whatsapp} />
    </>
  );
}
