/**
 * The proxy's admin and dashboard gate, as a pure function so the redirect
 * chains it can produce are testable (src/lib/__tests__/route-gate.test.ts).
 *
 * It is DB-free on purpose: it accepts any session token that decodes. The
 * Node layer is stricter (it also drops tokens issued before a credential
 * change, and tokens of a deactivated user or one whose role changed; it never
 * rewrites the token's role), so disagreement only runs one way: whatever Node accepts, this
 * accepts too, and no redirect chain between them can loop.
 */

export const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MODERATOR"])

/** The slice of an Auth.js session the gate reads. */
export type GateSession = { user?: { role?: string } | null } | null | undefined

export type GateDecision = { kind: "next" } | { kind: "redirect"; location: URL }

/**
 * Decides whether a request passes the gate.
 *
 * - /admin/* except /admin/login: needs a session with an admin-tier role,
 *   else redirect to /admin/login.
 * - /dashboard/*: needs any session, else redirect to /login?callbackUrl=<path>.
 * - Everything else passes.
 *
 * @param pathname the request path
 * @param session the decoded session, or null
 * @param base the request URL, used to build an absolute redirect location
 */
export function gateDecision(pathname: string, session: GateSession, base: string | URL): GateDecision {
  const isOnAdmin = pathname.startsWith("/admin")
  const isOnAdminLogin = pathname === "/admin/login"
  if (isOnAdmin && !isOnAdminLogin) {
    const role = session?.user?.role
    if (!session?.user || !role || !ADMIN_ROLES.has(role)) {
      return { kind: "redirect", location: new URL("/admin/login", base) }
    }
  }

  if (pathname.startsWith("/dashboard")) {
    if (!session?.user) {
      const loginUrl = new URL("/login", base)
      loginUrl.searchParams.set("callbackUrl", pathname)
      return { kind: "redirect", location: loginUrl }
    }
  }

  return { kind: "next" }
}
