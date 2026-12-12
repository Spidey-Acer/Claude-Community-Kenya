import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { SiteStatsEditor } from "@/components/admin/SiteStatsEditor"
import { SocialLinksEditor } from "@/components/admin/SocialLinksEditor"
import { ChangePasswordForm } from "@/components/admin/ChangePasswordForm"
import { AdminUserManager } from "@/components/admin/AdminUserManager"
import { MigrationsPanel } from "@/components/admin/MigrationsPanel"
import { SOCIAL_PLATFORM_DB_FIELD, SOCIAL_PLATFORM_KEYS, type SocialPlatformKey } from "@/lib/social-links-schema"
import { Settings, ShieldAlert } from "lucide-react"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

export default async function SettingsPage() {
  await requireAdminSession()
  const session = await auth()
  const sessionUser = session?.user as { role?: string } | undefined

  if (sessionUser?.role !== "SUPER_ADMIN") {
    redirect("/admin")
  }

  // Fetch site stats for the editor
  let siteStats = await prisma.siteSettings.findUnique({
    where: { id: "default" },
  })
  if (!siteStats) {
    siteStats = await prisma.siteSettings.create({
      data: {
        id: "default",
        discordMembers: 78,
        whatsappMembers: 96,
        linkedinMembers: 61,
        eventsHeld: 5,
        citiesActive: ["Nairobi", "Mombasa"],
        resourceCount: 33,
        websiteStatus: "live",
      },
    })
  }

  const initialLinks = Object.fromEntries(
    SOCIAL_PLATFORM_KEYS.map((key) => [
      key,
      (siteStats[SOCIAL_PLATFORM_DB_FIELD[key] as keyof typeof siteStats] as string | null) ?? "",
    ])
  ) as Record<SocialPlatformKey, string>

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      active: true,
      emailVerified: true,
      lastLogin: true,
      createdAt: true,
    },
  })

  return (
    <div>
      <AdminHeader title="Settings" />
      <div className="p-6 space-y-6">
        {/* Community Stats Editor */}
        <SiteStatsEditor
          initialStats={{
            discordMembers: siteStats.discordMembers,
            whatsappMembers: siteStats.whatsappMembers,
            linkedinMembers: siteStats.linkedinMembers,
            eventsHeld: siteStats.eventsHeld,
            citiesActive: Array.isArray(siteStats.citiesActive)
              ? siteStats.citiesActive as string[]
              : JSON.parse(siteStats.citiesActive as string) as string[],
            resourceCount: siteStats.resourceCount,
            websiteStatus: siteStats.websiteStatus,
          }}
        />

        {/* Social Links Editor */}
        <SocialLinksEditor initialLinks={initialLinks} />

        {/* Change Password */}
        <ChangePasswordForm />

        {/* Admin User Management */}
        <AdminUserManager
          initialUsers={users.map((u) => ({
            ...u,
            lastLogin: u.lastLogin?.toISOString() ?? null,
            createdAt: u.createdAt.toISOString(),
          }))}
          currentUserId={(session?.user as { id?: string })?.id ?? ""}
        />

        {/* Database migrations: status and one-click apply of shipped files */}
        <MigrationsPanel />

        {/* Security Info */}
        <div className="bg-bg-secondary border border-border-default rounded-lg p-5">
          <div className="flex items-center gap-2 mb-3">
            <ShieldAlert className="w-4 h-4 text-amber" />
            <h2 className="text-sm font-body font-semibold text-text-primary">Security</h2>
          </div>
          <div className="space-y-2 text-[11px] font-body text-text-dim">
            <div className="flex items-center gap-2">
              <Settings className="w-3 h-3 text-green-primary" />
              <span>Sessions expire after 24 hours (JWT strategy)</span>
            </div>
            <div className="flex items-center gap-2">
              <Settings className="w-3 h-3 text-green-primary" />
              <span>All admin actions are recorded in the audit log</span>
            </div>
            <div className="flex items-center gap-2">
              <Settings className="w-3 h-3 text-green-primary" />
              <span>CSRF protection enabled on all mutation endpoints</span>
            </div>
            <div className="flex items-center gap-2">
              <Settings className="w-3 h-3 text-green-primary" />
              <span>Rate limiting enforced via Upstash Redis</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
