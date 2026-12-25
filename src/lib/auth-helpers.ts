import { notFound, redirect } from "next/navigation"
import { ADMIN_ROLES } from "@/lib/route-gate"
import type { Session } from "next-auth"
import { auth } from "@/auth"

/**
 * First line of every server-rendered admin page except /admin/login.
 *
 * The admin layout renders its children when there is no session (so the
 * login page gets a clean layout), and the proxy accepts any token that
 * decodes, so without this a session ended by a credential change could still
 * render admin data. Enforced by src/app/admin/__tests__/require-admin-session.test.ts.
 *
 * @returns the session, when there is one
 * @throws Next's redirect to /admin/login when there is none
 */
export async function requireAdminSession(): Promise<Session> {
  const session = await auth()
  if (!session?.user) redirect("/admin/login")
  const role = (session.user as { role?: string }).role
  if (!role || !ADMIN_ROLES.has(role)) notFound()
  return session
}

/**
 * Returns the user id of the current session, or null if not signed in.
 *
 * Used by public submission endpoints (ideas, projects, community, speaker,
 * volunteer, demo) so they attach a userId FK when the submitter is logged in.
 * Submissions remain available to anonymous users — userId is optional.
 */
export async function getSessionUserId(): Promise<string | null> {
  const session = await auth()
  const id = (session?.user as { id?: string } | undefined)?.id
  return id && id.length > 0 ? id : null
}
