import { auth } from "@/auth"
import { hasPermission, type UserRole } from "@/lib/rbac"
import type { Can } from "./nav"

/** What the signed-in admin may do. No role, nothing. */
export async function adminCan(): Promise<Can> {
  const session = await auth()
  const role = (session?.user as { role?: string } | undefined)?.role as UserRole | undefined
  return (resource, action) => Boolean(role && hasPermission(role, resource, action))
}
