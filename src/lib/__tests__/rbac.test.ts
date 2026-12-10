import { describe, it, expect } from "vitest"
import {
  hasPermission,
  requirePermission,
  ROLE_LABELS,
  ROLE_COLORS,
  type UserRole,
  type AdminResource,
  type Action,
} from "@/lib/rbac"

const ALL_RESOURCES: AdminResource[] = [
  "dashboard", "speakers", "demos", "ideas", "applications", "volunteers",
  "contact", "events", "blog", "guides", "projects", "users", "settings",
  "community", "team", "photos", "impact-lab", "reports", "conversations",
]

const ALL_ACTIONS: Action[] = ["view", "create", "edit", "delete", "approve"]

describe("hasPermission", () => {
  describe("SUPER_ADMIN", () => {
    const matrix: Record<string, Action[]> = {
      dashboard: ["view"],
      speakers: ["view", "create", "edit", "delete", "approve"],
      demos: ["view", "create", "edit", "delete", "approve"],
      ideas: ["view", "create", "edit", "delete", "approve"],
      applications: ["view", "create", "edit", "delete", "approve"],
      volunteers: ["view", "create", "edit", "delete", "approve"],
      contact: ["view", "edit", "delete"],
      events: ["view", "create", "edit", "delete"],
      blog: ["view", "create", "edit", "delete"],
      guides: ["view", "create", "edit", "delete"],
      projects: ["view", "create", "edit", "delete"],
      users: ["view", "create", "edit", "delete"],
      settings: ["view", "edit"],
      community: ["view", "create", "edit", "delete", "approve"],
      team: ["view", "create", "edit", "delete"],
      photos: ["view", "create", "edit", "delete"],
      "impact-lab": ["view", "create", "edit", "delete", "approve"],
      reports: ["view", "edit", "approve"],
      conversations: ["view", "create", "edit", "delete", "approve"],
    }

    it("matches the full permission matrix", () => {
      for (const resource of ALL_RESOURCES) {
        const allowed = matrix[resource] ?? []
        for (const action of ALL_ACTIONS) {
          expect(
            hasPermission("SUPER_ADMIN", resource, action),
            `SUPER_ADMIN ${action} ${resource}`,
          ).toBe(allowed.includes(action))
        }
      }
    })
  })

  describe("ADMIN", () => {
    it("cannot write to settings", () => {
      expect(hasPermission("ADMIN", "settings", "view")).toBe(false)
      expect(hasPermission("ADMIN", "settings", "edit")).toBe(false)
    })

    it("can only view users", () => {
      expect(hasPermission("ADMIN", "users", "view")).toBe(true)
      expect(hasPermission("ADMIN", "users", "edit")).toBe(false)
      expect(hasPermission("ADMIN", "users", "delete")).toBe(false)
    })

    it("has full impact-lab access including approve", () => {
      expect(hasPermission("ADMIN", "impact-lab", "view")).toBe(true)
      expect(hasPermission("ADMIN", "impact-lab", "create")).toBe(true)
      expect(hasPermission("ADMIN", "impact-lab", "edit")).toBe(true)
      expect(hasPermission("ADMIN", "impact-lab", "delete")).toBe(true)
      expect(hasPermission("ADMIN", "impact-lab", "approve")).toBe(true)
    })

    it("has full conversations access", () => {
      for (const action of ALL_ACTIONS) {
        expect(hasPermission("ADMIN", "conversations", action)).toBe(true)
      }
    })
  })

  describe("MODERATOR", () => {
    it("has only view on impact-lab", () => {
      expect(hasPermission("MODERATOR", "impact-lab", "view")).toBe(true)
      expect(hasPermission("MODERATOR", "impact-lab", "edit")).toBe(false)
      expect(hasPermission("MODERATOR", "impact-lab", "create")).toBe(false)
      expect(hasPermission("MODERATOR", "impact-lab", "delete")).toBe(false)
      expect(hasPermission("MODERATOR", "impact-lab", "approve")).toBe(false)
    })

    it("can view and approve on most resources, not create/edit/delete", () => {
      for (const resource of ["speakers", "demos", "ideas", "applications", "volunteers"] as AdminResource[]) {
        expect(hasPermission("MODERATOR", resource, "view")).toBe(true)
        expect(hasPermission("MODERATOR", resource, "approve")).toBe(true)
        expect(hasPermission("MODERATOR", resource, "create")).toBe(false)
        expect(hasPermission("MODERATOR", resource, "edit")).toBe(false)
        expect(hasPermission("MODERATOR", resource, "delete")).toBe(false)
      }
    })

    it("has no access to users or settings", () => {
      for (const action of ALL_ACTIONS) {
        expect(hasPermission("MODERATOR", "users", action)).toBe(false)
        expect(hasPermission("MODERATOR", "settings", action)).toBe(false)
      }
    })

    it("can view and approve conversations but not edit", () => {
      expect(hasPermission("MODERATOR", "conversations", "view")).toBe(true)
      expect(hasPermission("MODERATOR", "conversations", "approve")).toBe(true)
      expect(hasPermission("MODERATOR", "conversations", "edit")).toBe(false)
    })
  })

  describe("MEMBER", () => {
    it("can view events, blog, guides, projects and community", () => {
      for (const resource of ["events", "blog", "guides", "projects", "community"] as AdminResource[]) {
        expect(hasPermission("MEMBER", resource, "view")).toBe(true)
      }
    })

    it("cannot create, edit or delete anything", () => {
      for (const resource of ALL_RESOURCES) {
        expect(hasPermission("MEMBER", resource, "create")).toBe(false)
        expect(hasPermission("MEMBER", resource, "edit")).toBe(false)
        expect(hasPermission("MEMBER", resource, "delete")).toBe(false)
      }
    })

    it("has no access to admin-only resources", () => {
      for (const resource of ["dashboard", "speakers", "demos", "users", "settings", "impact-lab"] as AdminResource[]) {
        expect(hasPermission("MEMBER", resource, "view")).toBe(false)
      }
    })
  })

  it("returns false for an unknown role", () => {
    expect(hasPermission("UNKNOWN" as UserRole, "events", "view")).toBe(false)
  })
})

describe("requirePermission", () => {
  it("does not throw when the role has the permission", () => {
    expect(() => requirePermission("SUPER_ADMIN", "events", "edit")).not.toThrow()
  })

  it("throws when the role lacks the permission", () => {
    expect(() => requirePermission("MEMBER", "events", "edit")).toThrow("Permission denied")
  })
})

describe("ROLE_LABELS and ROLE_COLORS", () => {
  const roles: UserRole[] = ["SUPER_ADMIN", "ADMIN", "MODERATOR", "MEMBER"]

  it("ROLE_LABELS has an entry for every role", () => {
    for (const role of roles) {
      expect(ROLE_LABELS[role]).toBeDefined()
      expect(typeof ROLE_LABELS[role]).toBe("string")
    }
  })

  it("ROLE_COLORS has a hex color for every role", () => {
    for (const role of roles) {
      expect(ROLE_COLORS[role]).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })
})
