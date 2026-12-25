"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { Command, ExternalLink, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react"
import { CommandBar, type BarCommand } from "./ui/CommandBar"
import { ICON } from "./ui/icons"
import { isActive, type NavGroup, type NavItem } from "./ui/nav"
import { useDialog } from "./ui/use-dialog"

const COLLAPSED_KEY = "cck-admin-sidebar-collapsed"
const PHONE_TABS = ["/admin", "/admin/events", "/admin/impact-lab"]

interface Props {
  groups: NavGroup[]
  actions: NavItem[]
  /** How many rows wait, keyed by menu href. */
  counts: Record<string, number>
}

/** The admin shell: a rail on desktop, a bottom bar and full-height menu on a phone, and the command bar. */
export function AdminSidebar({ groups, actions, counts }: Props) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const pushed = useRef(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after mount
    setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1")
  }, [])

  // The menu takes a history entry so the phone's back button closes it.
  function openMenu() {
    window.history.pushState(null, "")
    pushed.current = true
    setMenuOpen(true)
  }
  const closeMenu = useCallback(() => {
    if (pushed.current) {
      pushed.current = false
      window.history.back()
    }
    setMenuOpen(false)
  }, [])
  useEffect(() => {
    if (!menuOpen) return
    const onPop = () => {
      pushed.current = false
      setMenuOpen(false)
    }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [menuOpen])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCommandOpen((v) => !v)
        return
      }
      const typing = (e.target as HTMLElement | null)?.closest?.("input,textarea,select,[contenteditable]")
      if (e.key !== "/" || typing || e.ctrlKey || e.metaKey) return
      const search = document.querySelector<HTMLElement>('main [data-page-search], main input[type="search"]')
      if (search) {
        e.preventDefault()
        search.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])

  const sheetRef = useDialog<HTMLDivElement>(menuOpen, closeMenu)
  const closeCommand = useCallback(() => setCommandOpen(false), [])

  function toggleCollapsed() {
    localStorage.setItem(COLLAPSED_KEY, collapsed ? "0" : "1")
    setCollapsed(!collapsed)
  }

  const commands: BarCommand[] = [
    ...groups.flatMap((g) => g.items.map((i) => ({ href: i.href, label: i.label, icon: i.icon, group: g.label }))),
    ...actions.map((a) => ({ href: a.href, label: a.label, icon: a.icon, group: "Action" })),
  ]

  const nav = (inSheet: boolean) => (
    <nav className="adm-nav" aria-label="Admin">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="adm-group">{group.label}</p>
          <ul>
            {group.items.map((item) => {
              const Icon = ICON[item.icon]
              const count = counts[item.href]
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    // Replaces the menu's own history entry.
                    replace={inSheet}
                    onClick={inSheet ? () => { pushed.current = false; setMenuOpen(false) } : undefined}
                    className="adm-item"
                    aria-current={isActive(pathname, item.href) ? "page" : undefined}
                    title={!inSheet && collapsed ? item.label : undefined}
                    aria-label={count ? `${item.label}, ${count} waiting` : item.label}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>{item.label}</span>
                    {count ? <span className="adm-count">{count}</span> : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )

  const foot = (
    <div className="adm-rail-foot">
      <button type="button" className="adm-item" onClick={() => signOut({ callbackUrl: "/admin/login" })} title="Sign out">
        <LogOut size={16} aria-hidden="true" />
        <span>Sign out</span>
      </button>
      <Link href="/" className="adm-item" title="Back to site">
        <ExternalLink size={16} aria-hidden="true" />
        <span>Back to site</span>
      </Link>
    </div>
  )

  return (
    <>
      <aside className="adm-rail" data-collapsed={collapsed}>
        <div className="adm-rail-head">
          <Link href="/admin" className="adm-brand">{collapsed ? "cck" : "cck admin"}</Link>
          <button type="button" className="adm-btn" data-variant="ghost" data-icon onClick={() => setCommandOpen(true)} aria-label="Command bar" title="Command bar (Ctrl or Cmd + K)">
            <Command size={16} aria-hidden="true" />
          </button>
          <button type="button" className="adm-btn" data-variant="ghost" data-icon onClick={toggleCollapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
            {collapsed ? <PanelLeftOpen size={16} aria-hidden="true" /> : <PanelLeftClose size={16} aria-hidden="true" />}
          </button>
        </div>
        {nav(false)}
        {foot}
      </aside>

      <div className="adm-bottom">
        {groups.flatMap((g) => g.items).filter((i) => PHONE_TABS.includes(i.href)).map((item) => {
          const Icon = ICON[item.icon]
          return (
            <Link key={item.href} href={item.href} className="adm-tab" aria-current={isActive(pathname, item.href) ? "page" : undefined}>
              <Icon size={20} aria-hidden="true" />
              {item.label}
            </Link>
          )
        })}
        <button type="button" className="adm-tab" onClick={() => setCommandOpen(true)}>
          <Command size={20} aria-hidden="true" />
          Command
        </button>
        <button type="button" className="adm-tab" onClick={openMenu} aria-expanded={menuOpen}>
          <Menu size={20} aria-hidden="true" />
          Menu
        </button>
      </div>

      {menuOpen && (
        <div className="adm-overlay md:hidden">
          <div className="adm-sheet" ref={sheetRef} role="dialog" aria-modal="true" aria-label="Admin menu">
            <div className="adm-sheet-head">
              <span className="adm-brand">cck admin</span>
              <button type="button" className="adm-btn" data-icon onClick={closeMenu} aria-label="Close menu">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            {nav(true)}
            {foot}
          </div>
        </div>
      )}

      <CommandBar commands={commands} open={commandOpen} onClose={closeCommand} />
    </>
  )
}
