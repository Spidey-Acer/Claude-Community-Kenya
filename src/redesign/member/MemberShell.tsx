"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { KeNavMark } from "@/redesign/layout/Logo";
import { ThemeToggle } from "@/redesign/layout/ThemeToggle";
import { openSearch } from "@/redesign/layout/SearchPalette";
import { useScrollLock } from "@/redesign/hooks/useScrollLock";
import { cn } from "@/redesign/lib/format";
import { SignOutButton } from "@/app/dashboard/SignOutButton";
import { DashIcon, type DashIconName } from "./DashIcons";

type NavItem = { href: string; label: string; icon: DashIconName; short?: string };

/** Short "needs your attention" items for the sidebar. Built from the member's real account state. */
export interface NextUpItem {
  id: string;
  label: string;
  href: string;
}

export interface ShellMember {
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}

/** Sidebar navigation. Events, My submissions and Profile are sections of the home page. */
const workspace: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/dashboard#events", label: "Events", icon: "events" },
  { href: "/dashboard/impact-lab", label: "Impact Lab", icon: "lab", short: "Lab" },
  { href: "/dashboard#submissions", label: "My submissions", icon: "builds", short: "Submissions" },
];
const account: NavItem[] = [{ href: "/dashboard#profile", label: "Profile", icon: "profile" }];
const bottomNav: NavItem[] = [workspace[0], workspace[1], workspace[2], workspace[3], account[0]];

function isActive(path: string, href: string) {
  if (href.includes("#")) return false;
  if (href === "/dashboard") return path === "/dashboard";
  return path === href || path.startsWith(href + "/");
}

/* The collapsed rail is remembered per browser. */
const RAIL_KEY = "cck-dash-rail";
const railListeners = new Set<() => void>();
const subscribeRail = (cb: () => void) => {
  railListeners.add(cb);
  return () => {
    railListeners.delete(cb);
  };
};
const readRail = () => localStorage.getItem(RAIL_KEY) === "1";
const setRail = (v: boolean) => {
  localStorage.setItem(RAIL_KEY, v ? "1" : "0");
  railListeners.forEach((l) => l());
};

const roleLabel = (role: string) => (role === "MEMBER" ? "Member" : role.charAt(0) + role.slice(1).toLowerCase().replace("_", " "));

/**
 * Member app shell from our redesign (summit-season): a slim collapsible sidebar, a compact top bar with search,
 * theme and avatar, and one calm canvas. Below 1024px the sidebar becomes a drawer and a five-item bottom bar.
 */
export function MemberShell({ children, member, nextUp, title = "Home" }: { children: ReactNode; member: ShellMember; nextUp: NextUpItem[]; title?: string }) {
  const path = usePathname() ?? "/dashboard";
  const rail = useSyncExternalStore(subscribeRail, readRail, () => false);
  const [drawer, setDrawer] = useState(false);
  useScrollLock(drawer);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawer]);

  const initials = `${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`.toUpperCase();

  return (
    <div className="cck-dash min-h-dvh bg-[var(--dash-stage)] text-ink">
      {/* Desktop sidebar */}
      <aside
        aria-label="Member navigation"
        className={cn("fixed inset-y-0 left-0 z-30 hidden flex-col transition-[width] duration-200 lg:flex", rail ? "w-[60px]" : "w-[236px]")}
      >
        <Sidebar path={path} rail={rail} member={member} initials={initials} nextUp={nextUp} onToggle={() => setRail(!rail)} />
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Member navigation">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/45" onClick={() => setDrawer(false)} />
          <div data-lenis-prevent className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col overflow-y-auto overscroll-contain border-r border-[var(--dash-line)] bg-[var(--dash-stage)]">
            <Sidebar path={path} rail={false} member={member} initials={initials} nextUp={nextUp} onNavigate={() => setDrawer(false)} onClose={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <div className={cn("min-h-dvh transition-[padding] duration-200 lg:py-2 lg:pr-2", rail ? "lg:pl-[60px]" : "lg:pl-[236px]")}>
        <div className="flex min-h-dvh flex-col bg-[var(--dash-canvas)] lg:min-h-[calc(100dvh-1rem)] lg:rounded-[12px] lg:border lg:border-[var(--dash-line)]">
          {/* Top bar */}
          <header className="sticky top-0 z-20 flex h-[52px] items-center gap-2 border-b border-[var(--dash-line)] bg-[var(--dash-canvas)]/90 px-3 backdrop-blur-md sm:px-5 lg:rounded-t-[12px]">
            <button type="button" onClick={() => setDrawer(true)} aria-label="Open menu" className="grid size-8 place-items-center rounded-[6px] text-ink-soft hover:bg-[var(--dash-hover)] hover:text-ink lg:hidden">
              <DashIcon name="menu" />
            </button>
            <Link href="/dashboard" aria-label="Member home" className="mr-1 inline-flex items-center lg:hidden"><KeNavMark className="h-[15px] w-auto text-ink" /></Link>
            <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[13px] lg:flex">
              <Link href="/dashboard" className="text-ink-muted hover:text-ink">Member area</Link>
              <span aria-hidden="true" className="text-ink-faint">/</span>
              <span className="truncate text-ink" aria-current="page">{title}</span>
            </nav>
            <div className="ml-auto flex items-center gap-1.5">
              <button type="button" onClick={openSearch} className="hidden h-8 w-[260px] items-center gap-2 whitespace-nowrap rounded-[6px] border border-[var(--dash-line)] bg-[var(--dash-surface)] px-2.5 text-[13px] text-ink-muted hover:text-ink md:inline-flex">
                <DashIcon name="search" className="size-3.5" />
                <span className="truncate">Search events, guides, people</span>
                <kbd className="ml-auto rounded-[4px] border border-[var(--dash-line)] px-1.5 text-[11px] leading-[18px] text-ink-muted">/</kbd>
              </button>
              <button type="button" onClick={openSearch} aria-label="Search" className="grid size-8 place-items-center rounded-[6px] text-ink-soft hover:bg-[var(--dash-hover)] hover:text-ink md:hidden">
                <DashIcon name="search" />
              </button>
              <ThemeToggle className="size-8! px-0! rounded-[6px]! border-[var(--dash-line)]! bg-transparent! hover:bg-[var(--dash-hover)]!" />
              <Link href="/dashboard#profile" aria-label={`${member.firstName} ${member.lastName}, your profile`} className="ml-0.5 grid size-8 place-items-center rounded-full bg-[var(--dash-bar)] text-[12px] font-medium text-ink ring-1 ring-[var(--dash-line)] hover:ring-ink-faint">
                {initials}
              </Link>
            </div>
          </header>

          <div className="mx-auto w-full max-w-[1240px] flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-7">{children}</div>

          <footer className="hidden items-center justify-between border-t border-[var(--dash-line)] px-8 py-3 text-[12px] text-ink-muted lg:flex">
            <span>Copyright © {new Date().getFullYear()} Claude Community Kenya.</span>
            <span className="flex gap-4"><Link href="/privacy" className="hover:text-ink">Privacy</Link><Link href="/feedback" className="hover:text-ink">Feedback</Link></span>
          </footer>
        </div>
      </div>

      {/* Mobile bottom bar */}
      <nav aria-label="Member sections" className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--dash-line)] bg-[var(--dash-stage)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <ul className="mx-auto grid h-14 max-w-md grid-cols-5">
          {bottomNav.map((n) => {
            const active = isActive(path, n.href);
            return (
              <li key={n.href}>
                <Link href={n.href} aria-current={active ? "page" : undefined} className={cn("flex h-full flex-col items-center justify-center gap-1 text-[11px]", active ? "text-ink" : "text-ink-muted hover:text-ink")}>
                  <DashIcon name={n.icon} className="size-[18px]" />
                  {n.short ?? n.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function Sidebar({ path, rail, member, initials, nextUp, onToggle, onNavigate, onClose }: {
  path: string; rail: boolean; member: ShellMember; initials: string; nextUp: NextUpItem[];
  onToggle?: () => void; onNavigate?: () => void; onClose?: () => void;
}) {
  const rowClass = cn("flex h-[30px] w-full items-center gap-2.5 rounded-[6px] px-2 text-[13px] text-ink-soft hover:bg-[var(--dash-hover)] hover:text-ink", rail && "justify-center px-0");
  return (
    <div className="flex h-full flex-col px-2.5 pb-3 pt-3">
      <div className={cn("flex h-8 items-center", rail ? "justify-center" : "justify-between pl-1.5")}>
        {!rail && (
          <Link href="/dashboard" onClick={onNavigate} className="inline-flex items-center gap-2 text-[14px] font-medium text-ink">
            <KeNavMark className="h-[14px] w-auto text-ink" />
            <span className="sr-only">Claude Community Kenya, member home</span>
          </Link>
        )}
        {onToggle && (
          <button type="button" onClick={onToggle} aria-label={rail ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!rail} className="grid size-7 place-items-center rounded-[6px] text-ink-muted hover:bg-[var(--dash-hover)] hover:text-ink">
            <DashIcon name="sidebar" />
          </button>
        )}
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close menu" className="grid size-7 place-items-center rounded-[6px] text-ink-muted hover:bg-[var(--dash-hover)] hover:text-ink">
            <DashIcon name="close" />
          </button>
        )}
      </div>

      <NavGroup label="Member" items={workspace} path={path} rail={rail} onNavigate={onNavigate} />
      <NavGroup label="Account" items={account} path={path} rail={rail} onNavigate={onNavigate} />

      {!rail && nextUp.length > 0 && (
        <div className="mt-6">
          <p className="px-2 pb-1.5 text-[12px] text-ink-muted">Next up</p>
          <ul className="space-y-px">
            {nextUp.map((n) => (
              <li key={n.id}>
                <Link href={n.href} onClick={onNavigate} className="flex h-[30px] items-center gap-2 rounded-[6px] px-2 text-[13px] text-ink-soft hover:bg-[var(--dash-hover)] hover:text-ink">
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-ink-muted" />
                  <span className="truncate">{n.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-auto space-y-1 pt-6">
        <Link href="/" onClick={onNavigate} title={rail ? "Back to the site" : undefined} className={rowClass}>
          <DashIcon name="back" />
          {rail ? <span className="sr-only">Back to the site</span> : "Back to the site"}
        </Link>
        <SignOutButton variant="redesign" className={rowClass} iconOnly={rail} />
        <div className={cn("flex flex-row items-center gap-2.5 cck-card tone-paper p-2", rail && "justify-center border-0 bg-transparent p-0")}>
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--dash-bar)] text-[11px] font-medium text-ink">{initials}</span>
          {!rail && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13px] font-medium text-ink">{member.firstName} {member.lastName}</span>
              <span className="block truncate text-[11.5px] text-ink-muted">{roleLabel(member.role)} · {member.email}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function NavGroup({ label, items, path, rail, onNavigate }: { label: string; items: NavItem[]; path: string; rail: boolean; onNavigate?: () => void }) {
  return (
    <div className="mt-5">
      {rail ? <div aria-hidden="true" className="mx-auto mb-2 h-px w-6 bg-[var(--dash-line)]" /> : <p className="px-2 pb-1.5 text-[12px] text-ink-muted">{label}</p>}
      <ul className="space-y-px">
        {items.map((n) => {
          const active = isActive(path, n.href);
          return (
            <li key={n.href}>
              <Link
                href={n.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                title={rail ? n.label : undefined}
                className={cn(
                  "flex h-[30px] items-center gap-2.5 rounded-[6px] px-2 text-[13px] transition-colors",
                  rail && "justify-center px-0",
                  active ? "bg-[var(--dash-hover)] font-medium text-ink ring-1 ring-[var(--dash-line)]" : "text-ink-soft hover:bg-[var(--dash-hover)] hover:text-ink",
                )}
              >
                <DashIcon name={n.icon} />
                {rail ? <span className="sr-only">{n.label}</span> : n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
