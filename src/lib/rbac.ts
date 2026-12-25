import { auth } from "@/auth"
import { headers } from "next/headers"
import { NextResponse } from "next/server"
import { hasBearerHeader, isServiceTokenRequest, logRefusedServiceKey } from "@/lib/service-token"
import type { NextRequest } from "next/server"

export type UserRole = "SUPER_ADMIN" | "ADMIN" | "MODERATOR" | "MEMBER"

export type AdminResource =
  | "dashboard"
  | "speakers"
  | "demos"
  | "ideas"
  | "applications"
  | "volunteers"
  | "contact"
  | "events"
  | "blog"
  | "guides"
  | "projects"
  | "users"
  | "settings"
  | "community"
  | "team"
  | "photos"
  | "impact-lab"
  | "reports"
  | "conversations"
  // Impact Lab partner applications: organisations' contact details and
  // problem statements. Admins only; moderators, members and the service
  // token get nothing. Deleting is super admin only.
  | "partners"

export type Action = "view" | "create" | "edit" | "delete" | "approve"

const rolePermissions: Record<
  UserRole,
  Record<AdminResource, Action[]>
> = {
  SUPER_ADMIN: {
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
    partners: ["view", "edit", "delete"],
  },
  ADMIN: {
    dashboard: ["view"],
    speakers: ["view", "edit", "approve"],
    demos: ["view", "edit", "approve"],
    ideas: ["view", "edit", "approve"],
    applications: ["view", "edit", "approve"],
    volunteers: ["view", "edit", "approve"],
    contact: ["view", "edit"],
    events: ["view", "create", "edit", "delete"],
    blog: ["view", "create", "edit", "delete"],
    guides: ["view", "create", "edit", "delete"],
    projects: ["view", "create", "edit"],
    users: ["view"],
    settings: [],
    community: ["view", "edit", "approve"],
    team: ["view", "edit"],
    photos: ["view", "create", "edit", "delete"],
    // `approve` is what marks a match run final, which is the action that
    // publishes teams to participants' dashboards. Withholding it from ADMIN
    // left organisers able to generate, save and even delete runs but not
    // reveal them — the one step the whole event depends on. ADMIN already
    // holds `delete` here, which is strictly more destructive.
    "impact-lab": ["view", "create", "edit", "delete", "approve"],
    reports: ["view", "edit", "approve"],
    // ADMIN gets the same full range as SUPER_ADMIN here — attach/config/
    // result-publish for Conversations events is organiser work, not a
    // super-admin-only privilege, matching this resource's "impact-lab" peer.
    conversations: ["view", "create", "edit", "delete", "approve"],
    partners: ["view", "edit"],
  },
  MODERATOR: {
    dashboard: ["view"],
    speakers: ["view", "approve"],
    demos: ["view", "approve"],
    ideas: ["view", "approve"],
    applications: ["view", "approve"],
    volunteers: ["view", "approve"],
    contact: ["view"],
    events: ["view"],
    blog: ["view"],
    guides: ["view"],
    projects: ["view"],
    users: [],
    settings: [],
    community: ["view", "approve"],
    team: ["view"],
    photos: ["view"],
    "impact-lab": ["view"],
    reports: ["view", "edit", "approve"],
    // Queue moderation only — no page-config edits or result publish. Result
    // publish/clear routes require "edit" (not "approve") specifically to
    // keep that Saturday-5pm action out of MODERATOR's reach.
    conversations: ["view", "approve"],
    partners: [],
  },
  MEMBER: {
    // "dashboard" here means the admin dashboard. MEMBER must not have access —
    // the user-facing /dashboard route does its own auth check.
    dashboard: [],
    speakers: [],
    demos: [],
    ideas: [],
    applications: [],
    volunteers: [],
    contact: [],
    events: ["view"],
    blog: ["view"],
    guides: ["view"],
    projects: ["view"],
    users: [],
    settings: [],
    community: ["view"],
    team: [],
    photos: [],
    "impact-lab": [],
    reports: [],
    conversations: [],
    partners: [],
  },
}

export function hasPermission(
  role: UserRole,
  resource: AdminResource,
  action: Action
): boolean {
  const permissions = rolePermissions[role]
  if (!permissions) return false
  return permissions[resource]?.includes(action) ?? false
}

export function requirePermission(
  role: UserRole,
  resource: AdminResource,
  action: Action
): void {
  if (!hasPermission(role, resource, action)) {
    throw new Error(
      `Permission denied: ${role} cannot ${action} ${resource}`
    )
  }
}

type ApiUser = { id: string; name: string; email: string; role: UserRole }

/**
 * Identity reported for a valid service token. ADMIN is the closest existing
 * role for routes that branch on role; UserRole is persisted, so no new value.
 */
const SERVICE_IDENTITY: ApiUser = {
  id: "mcp-service",
  name: "Claude MCP",
  email: "mcp@claudekenya.org",
  role: "ADMIN",
}

/**
 * Least privilege: the service token views, creates and edits events and blog
 * posts and uploads photos. It deletes nothing and reads no community data. It
 * does NOT inherit its reported role's permissions (ADMIN holds more).
 */
const servicePermissions: Partial<Record<AdminResource, Action[]>> = {
  events: ["view", "create", "edit"],
  blog: ["view", "create", "edit"],
  photos: ["create"],
}

export { isServiceTokenRequest }

export async function checkApiPermission(
  resource: AdminResource,
  action: Action
): Promise<
  | { authorized: true; user: ApiUser }
  | { authorized: false; response: NextResponse }
> {
  const authorization = (await headers()).get("authorization")

  // A Bearer header commits the request to the service-token path. A wrong
  // token is a 401 on its own: it must never be rescued by a cookie session.
  if (hasBearerHeader(authorization)) {
    if (!isServiceTokenRequest(authorization)) {
      logRefusedServiceKey()
      return {
        authorized: false,
        response: NextResponse.json(
          { success: false, error: "Unauthorized" },
          { status: 401 }
        ),
      }
    }
    if (!servicePermissions[resource]?.includes(action)) {
      return {
        authorized: false,
        response: NextResponse.json(
          {
            success: false,
            error: "Forbidden: service token is scoped to content resources",
          },
          { status: 403 }
        ),
      }
    }
    return { authorized: true, user: { ...SERVICE_IDENTITY } }
  }

  const session = await auth()

  if (!session?.user) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      ),
    }
  }

  const role = (session.user as { role?: string }).role as UserRole
  if (!hasPermission(role, resource, action)) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 }
      ),
    }
  }

  return {
    authorized: true,
    user: {
      id: session.user.id ?? "",
      name: session.user.name ?? "",
      email: session.user.email ?? "",
      role,
    },
  }
}

export function withPermission(resource: AdminResource, action: Action) {
  return function (
    handler: (
      request: NextRequest,
      context: { user: { id: string; name: string; email: string; role: UserRole } }
    ) => Promise<NextResponse>
  ) {
    return async (request: NextRequest) => {
      const check = await checkApiPermission(resource, action)
      if (!check.authorized) return check.response
      return handler(request, { user: check.user })
    }
  }
}

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  MODERATOR: "Moderator",
  MEMBER: "Member",
}

export const ROLE_COLORS: Record<UserRole, string> = {
  SUPER_ADMIN: "#00ff41",
  ADMIN: "#ffb000",
  MODERATOR: "#00d4ff",
  MEMBER: "#8a8a8a",
}
