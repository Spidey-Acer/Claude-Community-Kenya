import Link from "next/link"
import { ShieldX } from "lucide-react"
import { Panel } from "@/components/admin/ui/Panel"
import { auth, signOut } from "@/auth"
import { AdminSidebar } from "@/components/admin/AdminSidebar"
import { AdminProviders } from "@/components/admin/Providers"
import { BridgeTables } from "@/components/admin/ui/BridgeTables"
import type { UserRole } from "@/lib/rbac"
import { hasPermission, ROLE_LABELS } from "@/lib/rbac"
import "@/components/admin/ui/admin.css"
import { PromptLine } from "@/components/admin/ui/PromptLine"
import { actionsFor, navFor, type Can } from "@/components/admin/ui/nav"
import { waitingCounts } from "@/components/admin/ui/waiting-counts"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()

  // No session = unauthenticated user on login page (the auth redirect for
  // /admin/* lives in src/proxy.ts — Next 16 renamed middleware.ts — which
  // lets /admin/login through)
  // Render children without sidebar so login page gets a clean full-screen layout
  if (!session?.user) {
    return (
      <AdminProviders>
        <div className="adm">{children}</div>
      </AdminProviders>
    )
  }

  // RBAC: ensure user has permission to access admin dashboard.
  // We render an inline "no access" page rather than redirect — redirecting
  // to /admin/login would loop because the login page auto-redirects back
  // to /admin when authenticated.
  const role = (session.user as { role?: string }).role as UserRole | undefined
  if (!role || !hasPermission(role, "dashboard", "view")) {
    return (
      <AdminProviders>
        <div className="adm flex items-center justify-center p-4">
          <div className="w-full max-w-md">
            <Panel title="Access">
              <div className="grid gap-3">
                <h1 className="flex items-center gap-2 text-lg" data-tone="fail">
                  <ShieldX size={20} aria-hidden="true" />
                  Admin access denied
                </h1>
                <p className="text-sm">
                  You&apos;re signed in as <strong className="break-all">{session.user.email}</strong>
                  {role ? ` (${ROLE_LABELS[role] ?? role})` : ""}. This account doesn&apos;t have permission to access
                  the admin panel.
                </p>
                <p className="text-sm">Sign out and sign in with an admin account, or go back to the site.</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <form
                    action={async () => {
                      "use server"
                      await signOut({ redirectTo: "/admin/login" })
                    }}
                  >
                    <button type="submit" className="adm-btn" data-variant="primary">Sign out</button>
                  </form>
                  <Link href="/" className="adm-btn">Go to homepage</Link>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      </AdminProviders>
    )
  }

  const can: Can = (resource, action) => hasPermission(role, resource, action)

  return (
    <AdminProviders>
      <div className="adm adm-shell">
        <AdminSidebar groups={navFor(can)} actions={actionsFor(can)} counts={await waitingCounts(can)} />
        <main className="adm-main">
          <PromptLine />
          <BridgeTables />
          {children}
        </main>
      </div>
    </AdminProviders>
  )
}
