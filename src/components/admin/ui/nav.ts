/** The admin menu. The rail, the phone sheet and the command bar all read this. */
import type { Action, AdminResource } from "@/lib/rbac"
import type { IconName } from "./icons"

export type Can = (resource: AdminResource, action: Action) => boolean

export interface NavItem {
  href: string
  label: string
  icon: IconName
  /** Hidden unless the role may view this resource. */
  gate?: AdminResource
}
export interface NavGroup {
  label: string
  items: NavItem[]
}

const GROUPS: NavGroup[] = [
  { label: "Now", items: [{ href: "/admin", label: "Dashboard", icon: "dashboard" }] },
  {
    label: "Programme",
    items: [
      { href: "/admin/events", label: "Events", icon: "events" },
      { href: "/admin/impact-lab", label: "Impact Lab", icon: "impactLab" },
      { href: "/admin/conversations", label: "Conversations", icon: "conversations" },
      { href: "/admin/partners", label: "Lab partners", icon: "partners", gate: "partners" },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/admin/photos", label: "Photos", icon: "photos" },
      { href: "/admin/blog", label: "Blog", icon: "blog" },
      { href: "/admin/guides", label: "Guides", icon: "guides" },
      { href: "/admin/community", label: "Community hub", icon: "community" },
      { href: "/admin/karibu", label: "Karibu", icon: "karibu" },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/admin/applications", label: "Join applications", icon: "applications" },
      { href: "/admin/speakers", label: "Speakers", icon: "speakers" },
      { href: "/admin/demos", label: "Demos", icon: "demos" },
      { href: "/admin/ideas", label: "Ideas", icon: "ideas" },
      { href: "/admin/volunteers", label: "Volunteers", icon: "volunteers" },
      { href: "/admin/contact", label: "Messages", icon: "messages" },
      { href: "/admin/reports", label: "Reports", icon: "reports", gate: "reports" },
      { href: "/admin/team", label: "Team", icon: "team" },
    ],
  },
  { label: "System", items: [{ href: "/admin/settings", label: "Settings", icon: "settings" }] },
]

const ACTIONS: (NavItem & { resource: AdminResource })[] = [
  { href: "/admin/events/new", label: "New event", icon: "newEvent", resource: "events" },
  { href: "/admin/blog/new", label: "New blog post", icon: "newPost", resource: "blog" },
  { href: "/admin/photos/new", label: "Upload photos", icon: "newPhoto", resource: "photos" },
  { href: "/admin/team/new", label: "New team member", icon: "newMember", resource: "team" },
]

export function navFor(can: Can): NavGroup[] {
  return GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.gate || can(item.gate, "view")),
  })).filter((group) => group.items.length > 0)
}

export function actionsFor(can: Can): NavItem[] {
  return ACTIONS.filter((a) => can(a.resource, "create")).map(({ href, label, icon }) => ({ href, label, icon }))
}

export function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}
