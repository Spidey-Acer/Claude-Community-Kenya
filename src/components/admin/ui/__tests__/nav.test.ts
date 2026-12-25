import { describe, expect, it } from "vitest"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { matchCommands } from "../command-search"
import { ICON } from "../icons"
import { actionsFor, isActive, navFor, type Can } from "../nav"
import { promptParts } from "../PromptLine"

const can = (role: UserRole): Can => (resource, action) => hasPermission(role, resource, action)
const hrefs = (role: UserRole) => navFor(can(role)).flatMap((g) => g.items.map((i) => i.href))

const EVERYONE = [
  "", "events", "impact-lab", "conversations", "photos", "blog", "guides", "community", "karibu",
  "applications", "speakers", "demos", "ideas", "volunteers", "contact", "team", "settings",
].map((s) => (s ? `/admin/${s}` : "/admin"))

describe("admin menu per role", () => {
  // The menu shows what the old sidebar showed: only Reports and Lab partners are role-gated.
  it.each([
    ["SUPER_ADMIN", ["/admin/reports", "/admin/partners"]],
    ["ADMIN", ["/admin/reports", "/admin/partners"]],
    ["MODERATOR", ["/admin/reports"]],
  ] as const)("%s", (role, extra) => {
    expect(hrefs(role).sort()).toEqual([...EVERYONE, ...extra].sort())
  })

  it("groups in the decided order", () => {
    expect(navFor(can("SUPER_ADMIN")).map((g) => g.label)).toEqual(["Now", "Programme", "Content", "People", "System"])
  })

  it("offers create actions only to roles that may create", () => {
    const labels = (role: UserRole) => actionsFor(can(role)).map((a) => a.label)
    expect(labels("SUPER_ADMIN")).toEqual(["New event", "New blog post", "Upload photos", "New team member"])
    expect(labels("ADMIN")).toEqual(["New event", "New blog post", "Upload photos"])
    expect(labels("MODERATOR")).toEqual([])
    expect(labels("MEMBER")).toEqual([])
  })

  it("gives every destination its own glyph", () => {
    const glyphs = Object.values(ICON)
    expect(new Set(glyphs).size).toBe(glyphs.length)
  })

  it("marks the section of a child page active, and Dashboard only at its own address", () => {
    expect(isActive("/admin/events/abc", "/admin/events")).toBe(true)
    expect(isActive("/admin/events", "/admin")).toBe(false)
  })
})

describe("command search", () => {
  const commands = [
    { href: "/a", label: "Join applications", group: "People" },
    { href: "/b", label: "New event", group: "Action" },
  ]
  it("needs every word, in the label or its group", () => {
    expect(matchCommands(commands, "join peo").map((c) => c.href)).toEqual(["/a"])
    expect(matchCommands(commands, "")).toHaveLength(2)
    expect(matchCommands(commands, "zzz")).toEqual([])
  })
})

describe("prompt line", () => {
  it("links each part of the path", () => {
    expect(promptParts("/admin/events/season-finale")).toEqual([
      { label: "events", href: "/admin/events" },
      { label: "season-finale", href: "/admin/events/season-finale" },
    ])
    expect(promptParts("/admin")).toEqual([])
  })
})
