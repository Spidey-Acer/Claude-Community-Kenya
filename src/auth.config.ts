import type { NextAuthConfig } from "next-auth"

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MODERATOR"])

/** Session lifetime in seconds: 24 hours. */
const SESSION_MAX_AGE = 24 * 60 * 60

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  // Shared by both NextAuth instances. The proxy (src/proxy.ts) re-encodes the
  // session cookie on nearly every request; without maxAge here it used
  // Auth.js's 30-day default while src/auth.ts said 24 hours. Auth.js derives
  // jwt.maxAge from session.maxAge, so one value sets both the token's exp and
  // the cookie's Expires.
  //
  // Each re-encode sets exp to now + 24 hours, so this is a 24-hour IDLE limit:
  // a session unused for 24 hours ends. An active one rolls forward, but never
  // past the 7-day ABSOLUTE cap from sign-in (MAX_SESSION_AGE_MS), and a
  // credential change, deactivation or role change ends it sooner. Both are
  // enforced by the Node jwt callback (src/lib/session-revocation.ts).
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE,
  },
  providers: [], // Providers defined in auth.ts (non-Edge only)
  callbacks: {
    // Expose `role` on the session in the EDGE runtime. The proxy/middleware
    // (proxy.ts) gates /admin on session.user.role; without this callback the
    // edge session has no role, so every admin request 307-redirects to
    // /admin/login while the Node-rendered login page (which DOES see the role)
    // sends the user back to /admin — an infinite loop that locked admins out.
    // auth.ts defines a richer session callback for Node; this is the edge-safe
    // minimum that must exist in the shared config the middleware runs.
    session({ session, token }) {
      if (session.user && typeof token.role === "string") {
        ;(session.user as { role?: string }).role = token.role
      }
      return session
    },
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user
      const role = (auth?.user as { role?: string } | undefined)?.role
      const isOnAdmin = nextUrl.pathname.startsWith("/admin")
      const isOnDashboard = nextUrl.pathname.startsWith("/dashboard")
      const isOnAdminLogin = nextUrl.pathname === "/admin/login"
      const isOnLogin = nextUrl.pathname === "/login"

      // Admin area: must be logged in AND have an admin-tier role.
      if (isOnAdmin && !isOnAdminLogin) {
        if (!isLoggedIn) return false
        return role ? ADMIN_ROLES.has(role) : false
      }

      // Member dashboard: must be logged in (any role).
      if (isOnDashboard) {
        return isLoggedIn
      }

      // Login pages are always reachable; the page component handles
      // the redirect-when-already-authed UX.
      if (isOnLogin || isOnAdminLogin) return true

      return true
    },
  },
} satisfies NextAuthConfig
