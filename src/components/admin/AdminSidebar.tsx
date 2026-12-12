"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut, useSession } from "next-auth/react"
import {
  LayoutDashboard,
  Mic2,
  Presentation,
  Lightbulb,
  Users,
  HandHeart,
  Calendar,
  FileText,
  MessageSquare,
  Settings,
  LogOut,
  Library,
  BookOpen,
  UsersRound,
  Sparkles,
  Camera,
  Network,
  ShieldAlert,
  MessagesSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Search,
} from "lucide-react"
import { LogoMark } from "@/redesign/layout/Logo"
import { cn } from "@/lib/utils"

const navItems = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/speakers", label: "Speaker Apps", icon: Mic2 },
  { href: "/admin/demos", label: "Demo Requests", icon: Presentation },
  { href: "/admin/ideas", label: "Idea Submissions", icon: Lightbulb },
  { href: "/admin/applications", label: "Join Applications", icon: Users },
  { href: "/admin/karibu", label: "Karibu", icon: Sparkles },
  { href: "/admin/volunteers", label: "Volunteers", icon: HandHeart },
  { href: "/admin/events", label: "Events", icon: Calendar },
  { href: "/admin/conversations", label: "Conversations", icon: MessagesSquare },
  { href: "/admin/photos", label: "Photos", icon: Camera },
  { href: "/admin/blog", label: "Blog Posts", icon: FileText },
  { href: "/admin/guides", label: "Guides", icon: BookOpen },
  { href: "/admin/community", label: "Community Hub", icon: Library },
  { href: "/admin/reports", label: "Reports", icon: ShieldAlert },
  { href: "/admin/impact-lab", label: "Impact Lab", icon: Network },
  { href: "/admin/contact", label: "Contact Messages", icon: MessageSquare },
  { href: "/admin/team", label: "Team", icon: UsersRound },
  { href: "/admin/settings", label: "Settings", icon: Settings },
]

const COLLAPSED_KEY = "cck-admin-sidebar-collapsed"

// Duplicated from rolePermissions in @/lib/rbac rather than imported: rbac.ts
// pulls in @/auth (bcryptjs, a Prisma dynamic import) at module scope, which
// breaks the client bundle. Keep in sync with rbac.ts's `reports` entry.
const REPORTS_VISIBLE_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MODERATOR"])

const focus =
  "outline-none focus-visible:ring-2 focus-visible:ring-[var(--select)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"

/**
 * Admin navigation. Same shell as the Stacks CRM preview: 240px column,
 * pill search, 36px nav rows, active row on --subtle. Below 1024px it
 * becomes a menu over the page.
 */
export function AdminSidebar() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [hydrated, setHydrated] = useState(false)
  const [query, setQuery] = useState("")

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount
    setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1")
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!drawerOpen) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawerOpen(false)
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [drawerOpen])

  const role = (session?.user as { role?: string } | undefined)?.role
  const name = session?.user?.name ?? "Staff"
  const initials = name.charAt(0).toUpperCase() || "A"
  const visibleNavItems = navItems.filter(
    (item) => item.href !== "/admin/reports" || REPORTS_VISIBLE_ROLES.has(role ?? "")
  )
  const q = query.trim().toLowerCase()
  const shown = q ? visibleNavItems.filter((item) => item.label.toLowerCase().includes(q)) : visibleNavItems

  function toggleCollapsed() {
    setCollapsed((prev) => {
      localStorage.setItem(COLLAPSED_KEY, prev ? "0" : "1")
      return !prev
    })
  }

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href
    return pathname.startsWith(href)
  }

  const renderNav = (rail: boolean, onNavigate?: () => void) => (
    <nav className="mt-4 flex-1 overflow-y-auto" aria-label="Admin">
      {!rail && <p className="px-2 text-[12px] leading-4 text-fg-subtle">Menu</p>}
      <ul className={cn("space-y-0.5", !rail && "mt-1")}>
        {shown.map(({ href, label, icon: Icon, exact }) => {
          const active = isActive(href, exact)
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                title={rail ? label : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-9 items-center gap-2.5 rounded-[10px] px-2 text-[14px] transition-colors",
                  focus,
                  rail && "justify-center px-0",
                  active ? "bg-subtle text-fg" : "text-fg-muted hover:bg-subtle hover:text-fg",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {rail ? <span className="sr-only">{label}</span> : <span className="truncate">{label}</span>}
              </Link>
            </li>
          )
        })}
        {shown.length === 0 && !rail && (
          <li className="px-2 py-2 text-[13px] text-fg-subtle">No matches</li>
        )}
      </ul>
    </nav>
  )

  const footer = (rail: boolean) => (
    <div className="mt-auto pt-3">
      <button
        type="button"
        onClick={() => signOut({ callbackUrl: "/admin/login" })}
        title={rail ? "Sign out" : undefined}
        className={cn(
          "flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2 text-[14px] text-fg-muted hover:bg-subtle hover:text-fg",
          focus,
          rail && "justify-center px-0",
        )}
      >
        <LogOut className="size-4 shrink-0" />
        {rail ? <span className="sr-only">Sign out</span> : "Sign out"}
      </button>
      <div className={cn("mt-1 flex items-center gap-2.5 rounded-[10px] px-2 py-1.5", rail && "justify-center px-0")}>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-raised text-[13px] font-medium text-fg shadow-[var(--shadow-control)]">
          {initials}
        </span>
        {!rail && (
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[14px] text-fg">{name}</span>
            <span className="block truncate text-[12px] leading-4 text-fg-subtle">{role?.replaceAll("_", " ").toLowerCase() ?? "Staff"}</span>
          </span>
        )}
      </div>
    </div>
  )

  const brand = (rail: boolean, onNavigate?: () => void) => (
    <div className={cn("flex items-center gap-1", rail && "flex-col")}>
      <Link
        href="/admin"
        onClick={onNavigate}
        className={cn(
          "flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-2 hover:bg-subtle",
          focus,
          rail && "flex-none justify-center px-0",
        )}
      >
        <LogoMark size={22} />
        {!rail && (
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[14px] font-medium text-fg">Claude Kenya</span>
            <span className="block truncate text-[12px] leading-4 text-fg-subtle">Admin</span>
          </span>
        )}
      </Link>
    </div>
  )

  const body = (rail: boolean, onNavigate?: () => void, onClose?: () => void) => (
    <>
      <div className={cn("flex items-start gap-1", rail && "flex-col items-center")}>
        <div className="min-w-0 flex-1">{brand(rail, onNavigate)}</div>
        {!rail && onClose && (
          <button type="button" onClick={onClose} aria-label="Close menu" className={cn("grid size-9 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-subtle hover:text-fg", focus)}>
            <X className="size-4" />
          </button>
        )}
        {!onClose && (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={rail ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!rail}
            className={cn("grid size-9 shrink-0 place-items-center rounded-full text-fg-muted hover:bg-subtle hover:text-fg", focus)}
          >
            {rail ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        )}
      </div>

      {rail ? (
        <button
          type="button"
          aria-label="Search menu"
          onClick={() => {
            setCollapsed(false)
            localStorage.setItem(COLLAPSED_KEY, "0")
          }}
          className={cn("mt-3 grid size-9 place-items-center self-center rounded-full bg-surface text-fg-subtle shadow-[var(--shadow-control)] hover:text-fg-muted", focus)}
        >
          <Search className="size-4" />
        </button>
      ) : (
        <label className="mt-3 flex h-9 items-center gap-2 rounded-full bg-surface px-3 text-[14px] text-fg-subtle shadow-[var(--shadow-control)]">
          <Search className="size-4 shrink-0" />
          <span className="sr-only">Search menu</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="min-w-0 flex-1 bg-transparent text-[14px] text-fg outline-none placeholder:text-fg-subtle shadow-none"
          />
        </label>
      )}

      {renderNav(rail, onNavigate)}
      {footer(rail)}
    </>
  )

  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-[var(--border)] bg-bg px-3 lg:hidden">
        <Link href="/admin" className="flex items-center gap-2.5">
          <LogoMark size={22} />
          <span className="text-[14px] font-medium text-fg">Admin</span>
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open admin menu"
          aria-expanded={drawerOpen}
          className={cn("grid size-9 place-items-center rounded-full text-fg-muted hover:bg-subtle hover:text-fg", focus)}
        >
          <Menu className="size-4" />
        </button>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" aria-hidden="true" onClick={() => setDrawerOpen(false)} />
          <aside
            role="dialog"
            aria-label="Admin navigation"
            className="absolute inset-y-0 left-0 flex w-[240px] max-w-[85vw] flex-col overflow-y-auto border-r border-[var(--border)] bg-bg px-3 pb-3 pt-4"
          >
            {body(false, () => setDrawerOpen(false), () => setDrawerOpen(false))}
          </aside>
        </div>
      )}

      <aside
        className={cn(
          "hidden h-dvh shrink-0 flex-col border-r border-[var(--border)] bg-bg px-3 pb-3 pt-4 lg:flex",
          hydrated && "transition-[width] duration-200 motion-reduce:transition-none",
          collapsed ? "w-[68px] px-2" : "w-[240px]",
        )}
      >
        {body(collapsed)}
      </aside>
    </>
  )
}
