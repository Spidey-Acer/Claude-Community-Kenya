"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { LogoMark } from "@/redesign/layout/Logo";
import { ThemeToggle } from "@/redesign/layout/ThemeToggle";
import { openSearch } from "@/redesign/layout/SearchPalette";
import { useScrollLock } from "@/redesign/hooks/useScrollLock";
import { cn } from "@/redesign/lib/format";
import { SignOutButton } from "@/app/dashboard/SignOutButton";
import { DashSearch } from "./DashSearch";
import { DashIcon, type DashIconName } from "./DashIcons";

type NavItem = { href: string; label: string; icon: DashIconName };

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

/** Sidebar navigation. Events and My submissions are sections of the home page. Profile is its own page. */
const workspace: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/dashboard#events", label: "Events", icon: "events" },
  { href: "/dashboard/impact-lab", label: "Impact Lab", icon: "lab" },
  { href: "/dashboard#submissions", label: "My submissions", icon: "builds" },
];
const account: NavItem[] = [{ href: "/dashboard/profile", label: "Profile", icon: "profile" }];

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

const focus =
  "outline-none focus-visible:ring-2 focus-visible:ring-[var(--select)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]";

/**
 * Member app shell, measured off the Stacks CRM preview: a 240px sidebar on
 * the page background, a 56px header, and one scrolling column. Below 1024px
 * the sidebar becomes a menu over the page.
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
    <div className="us cck-dash flex h-dvh overflow-hidden bg-bg text-fg">
      <aside
        aria-label="Member navigation"
        className={cn(
          "hidden shrink-0 flex-col border-r border-[var(--border)] bg-bg pb-3 pt-4 lg:flex",
          rail ? "w-[68px] px-2" : "w-[240px] px-3",
        )}
      >
        <Sidebar path={path} rail={rail} member={member} initials={initials} nextUp={nextUp} onToggle={() => setRail(!rail)} />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Member navigation">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[240px] max-w-[85vw] flex-col overflow-y-auto border-r border-[var(--border)] bg-bg px-3 pb-3 pt-4">
            <Sidebar path={path} rail={false} member={member} initials={initials} nextUp={nextUp} onNavigate={() => setDrawer(false)} onClose={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[var(--border)] bg-bg pl-3 pr-4 lg:pl-6">
          <button
            type="button"
            onClick={() => setDrawer(true)}
            aria-label="Open menu"
            className={cn("grid size-9 place-items-center rounded-full text-fg-muted hover:bg-subtle hover:text-fg lg:hidden", focus)}
          >
            <DashIcon name="menu" />
          </button>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[14px]">
            <Link href="/dashboard" className="truncate text-fg-muted hover:text-fg">Member</Link>
            <span aria-hidden="true" className="text-fg-subtle">/</span>
            <span className="truncate text-fg" aria-current="page">{title}</span>
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={openSearch}
              aria-label="Find a feature"
              className={cn("grid size-9 place-items-center rounded-full text-fg-muted hover:bg-subtle hover:text-fg lg:hidden", focus)}
            >
              <DashIcon name="search" />
            </button>
            <ThemeToggle bare className={focus} />
            <Link
              href="/dashboard/profile"
              aria-label={`${member.firstName} ${member.lastName}, your profile`}
              className="grid size-8 place-items-center rounded-full bg-raised text-[13px] font-medium text-fg shadow-[var(--shadow-control)]"
            >
              {initials}
            </Link>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-6">{children}</div>
      </div>
      <DashSearch role={member.role} />
    </div>
  );
}

function Sidebar({ path, rail, member, initials, nextUp, onToggle, onNavigate, onClose }: {
  path: string; rail: boolean; member: ShellMember; initials: string; nextUp: NextUpItem[];
  onToggle?: () => void; onNavigate?: () => void; onClose?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center gap-1", rail && "flex-col")}>
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className={cn("flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-2 text-left hover:bg-subtle", focus, rail && "flex-none justify-center px-0")}
        >
          <LogoMark size={22} />
          {!rail && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[14px] font-medium text-fg">Claude Kenya</span>
              <span className="block truncate text-[12px] leading-4 text-fg-subtle">Member</span>
            </span>
          )}
        </Link>
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={rail ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!rail}
            className={cn("grid size-9 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-subtle hover:text-fg", focus)}
          >
            <DashIcon name="sidebar" />
          </button>
        )}
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close menu" className={cn("grid size-9 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-subtle hover:text-fg", focus)}>
            <DashIcon name="close" />
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={openSearch}
        className={cn(
          "mt-3 flex h-9 items-center gap-2 rounded-full bg-surface text-left text-[14px] text-fg-subtle shadow-[var(--shadow-control)] hover:text-fg-muted",
          focus,
          rail ? "justify-center px-0" : "px-3",
        )}
      >
        <DashIcon name="search" className="size-4 shrink-0" />
        {rail ? <span className="sr-only">Find a feature</span> : <span className="truncate">Find a feature</span>}
        {!rail && <kbd className="ml-auto text-[12px] text-fg-subtle">⌘K</kbd>}
      </button>

      <NavGroup label="Workspace" items={workspace} path={path} rail={rail} onNavigate={onNavigate} />
      <NavGroup label="Account" items={account} path={path} rail={rail} onNavigate={onNavigate} />

      {!rail && nextUp.length > 0 && (
        <div className="mt-5">
          <p className="px-2 text-[12px] leading-4 text-fg-subtle">Next up</p>
          <ul className="mt-1 space-y-0.5">
            {nextUp.map((n) => (
              <li key={n.id}>
                <Link href={n.href} onClick={onNavigate} className={cn("flex h-9 items-center gap-2.5 rounded-[10px] px-2 text-[14px] text-fg-muted hover:bg-subtle hover:text-fg", focus)}>
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-fg-subtle" />
                  <span className="truncate">{n.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-auto space-y-1 pt-3">
        <Link href="/" onClick={onNavigate} title={rail ? "Back to the site" : undefined} className={cn("flex h-9 items-center gap-2.5 rounded-[10px] px-2 text-[14px] text-fg-muted hover:bg-subtle hover:text-fg", focus, rail && "justify-center px-0")}>
          <DashIcon name="back" />
          {rail ? <span className="sr-only">Back to the site</span> : "Back to the site"}
        </Link>
        <SignOutButton
          variant="redesign"
          iconOnly={rail}
          className={cn("flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2 text-[14px] text-fg-muted hover:bg-subtle hover:text-fg", focus, rail && "justify-center px-0")}
        />
        <Link
          href="/dashboard/profile"
          onClick={onNavigate}
          aria-label={`${member.firstName} ${member.lastName}, your profile`}
          title={rail ? "Profile" : undefined}
          className={cn("flex items-center gap-2.5 rounded-[10px] px-2 py-1.5 hover:bg-subtle", focus, rail && "justify-center px-0")}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-raised text-[13px] font-medium text-fg shadow-[var(--shadow-control)]">{initials}</span>
          {!rail && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[14px] text-fg">{member.firstName} {member.lastName}</span>
              <span className="block truncate text-[12px] leading-4 text-fg-subtle">{roleLabel(member.role)}</span>
            </span>
          )}
        </Link>
      </div>
    </div>
  );
}

function NavGroup({ label, items, path, rail, onNavigate }: { label: string; items: NavItem[]; path: string; rail: boolean; onNavigate?: () => void }) {
  return (
    <div className="mt-5">
      {rail ? <div aria-hidden="true" className="mx-auto mb-2 h-px w-4 bg-[var(--border)]" /> : <p className="px-2 text-[12px] leading-4 text-fg-subtle">{label}</p>}
      <ul className="mt-1 space-y-0.5">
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
                  "relative flex h-9 items-center gap-2.5 rounded-[10px] px-2 text-[14px] transition-colors",
                  focus,
                  rail && "justify-center px-0",
                  active ? "bg-subtle text-fg" : "text-fg-muted hover:bg-subtle hover:text-fg",
                )}
              >
                <DashIcon name={n.icon} className="size-4 shrink-0" />
                {rail ? <span className="sr-only">{n.label}</span> : n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
