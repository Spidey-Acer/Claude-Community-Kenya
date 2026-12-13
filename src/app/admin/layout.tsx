import Link from "next/link"
import { auth, signOut } from "@/auth"
import { AdminSidebar } from "@/components/admin/AdminSidebar"
import { AdminProviders } from "@/components/admin/Providers"
import type { UserRole } from "@/lib/rbac"
import { hasPermission, ROLE_LABELS } from "@/lib/rbac"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()

  // No session = unauthenticated user on login page (the auth redirect for
  // /admin/* lives in src/proxy.ts — Next 16 renamed middleware.ts — which
  // lets /admin/login through)
  // Render children without sidebar so login page gets a clean full-screen layout
  if (!session?.user) {
    return <AdminProviders>{children}</AdminProviders>
  }

  // RBAC: ensure user has permission to access admin dashboard.
  // We render an inline "no access" page rather than redirect — redirecting
  // to /admin/login would loop because the login page auto-redirects back
  // to /admin when authenticated.
  const role = (session.user as { role?: string }).role as UserRole | undefined
  if (!role || !hasPermission(role, "dashboard", "view")) {
    return (
      <AdminProviders>
        <div className="us us-force-dark flex min-h-dvh items-center justify-center bg-bg p-6 text-fg">
          <div className="w-full max-w-md space-y-4 rounded-[12px] bg-surface p-6 shadow-[var(--shadow-card)]">
            <h1 className="text-base font-semibold text-danger-text">
              Admin access denied
            </h1>
            <p className="text-[14px] leading-relaxed text-fg-muted">
              You&apos;re signed in as{" "}
              <span className="text-fg">{session.user.email}</span>
              {role ? ` (${ROLE_LABELS[role] ?? role})` : ""}.
              This account doesn&apos;t have permission to access the admin panel.
            </p>
            <p className="text-[14px] leading-relaxed text-fg-muted">
              Sign out and sign in with an admin account, or go back to the site.
            </p>
            <div className="flex gap-2 pt-2">
              <form
                action={async () => {
                  "use server"
                  await signOut({ redirectTo: "/admin/login" })
                }}
              >
                <button
                  type="submit"
                  className="rounded-full bg-[image:var(--grad-primary)] px-3.5 py-2 text-[13px] font-medium text-[var(--inverse-fg)] shadow-[var(--shadow-btn-primary)]"
                >
                  Sign out
                </button>
              </form>
              <Link
                href="/"
                className="rounded-full bg-surface px-3.5 py-2 text-[13px] font-medium text-fg shadow-[var(--shadow-btn-secondary)]"
              >
                Go to homepage
              </Link>
            </div>
          </div>
        </div>
      </AdminProviders>
    )
  }

  return (
    <AdminProviders>
      {/* Phone: menu bar stacked above the page. 1024px and up: 240px rail beside it. */}
      <div className="us us-force-dark flex h-dvh flex-col overflow-hidden bg-bg text-fg lg:flex-row">
        <AdminSidebar />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
        </div>
      </div>
    </AdminProviders>
  )
}
