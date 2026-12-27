import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { Panel } from "@/components/admin/ui/Panel"
import { SiteStatsEditor } from "@/components/admin/SiteStatsEditor"
import { SocialLinksEditor } from "@/components/admin/SocialLinksEditor"
import { ChangePasswordForm } from "@/components/admin/ChangePasswordForm"
import { AdminUserManager } from "@/components/admin/AdminUserManager"
import { MigrationsPanel } from "@/components/admin/MigrationsPanel"
import { SOCIAL_PLATFORM_DB_FIELD, SOCIAL_PLATFORM_KEYS, type SocialPlatformKey } from "@/lib/social-links-schema"
import { requireAdminSession } from "@/lib/auth-helpers"
import { decodeStored } from "@/lib/input-sanitization"
import { accountsBand, canFor } from "@/components/admin/ui/people-bands"
import { AccountsBandView } from "@/components/admin/ui/PeopleBands"
import { DashboardFailed } from "@/components/admin/ui/DashboardFailed"
import { settle } from "@/components/admin/ui/settle"
import { SiteHealthPanel } from "@/components/admin/ui/SiteHealthPanel"
import { getSiteHealth } from "@/lib/ops/site-health"

export const dynamic = "force-dynamic"

export default async function SettingsPage() {
  await requireAdminSession()
  const session = await auth()
  const sessionUser = session?.user as { role?: string } | undefined

  if (sessionUser?.role !== "SUPER_ADMIN") {
    redirect("/admin")
  }

  // Only a super admin gets this far, one of the two roles /api/admin/ops allows.
  const healthRead = settle(getSiteHealth({ migrationNames: false }))

  const now = new Date()
  const bandRead = accountsBand(canFor(session))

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

  const health = await healthRead
  const band = await bandRead

  return (
    <div className="adm-content">
      <PageHeader title="Settings" />
        <AccountsBandView data={band} now={now} />
        {health.ok ? <SiteHealthPanel health={health.value} /> : <DashboardFailed what="Site health" />}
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
          initialUsers={decodeStored(users).map((u) => ({
            ...u,
            lastLogin: u.lastLogin?.toISOString() ?? null,
            createdAt: u.createdAt.toISOString(),
          }))}
          currentUserId={(session?.user as { id?: string })?.id ?? ""}
        />

        {/* Database migrations: status and one-click apply of shipped files */}
        <MigrationsPanel />

        <Panel title="Security">
          <ul className="adm-row-sub grid gap-1">
            <li>Sessions expire after 24 hours.</li>
            <li>All admin actions are recorded in the audit log.</li>
            <li>Every change request is protected against cross-site forgery.</li>
            <li>Rate limits are enforced through Upstash Redis.</li>
          </ul>
        </Panel>
    </div>
  )
}
