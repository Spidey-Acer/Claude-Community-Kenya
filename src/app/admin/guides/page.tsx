import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { GuidesManager } from "@/components/admin/GuidesManager"
import { settle } from "@/components/admin/ui/settle"
import { GuidesBand } from "@/components/admin/ui/programme-bands"
import { guidesByMonth, guidesByState } from "@/components/admin/ui/programme-data"
import { hasPermission, type UserRole } from "@/lib/rbac"
import { requireAdminSession } from "@/lib/auth-helpers"
import { decodeForEdit } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function GuidesAdminPage() {
  await requireAdminSession()
  const session = await auth()
  const role = (session?.user as { role?: string } | undefined)?.role as UserRole | undefined

  // The layout only gates on dashboard:view; every page that has its own
  // resource checks it explicitly, same as src/app/admin/settings/page.tsx.
  if (!role || !hasPermission(role, "guides", "view")) {
    redirect("/admin")
  }

  const can = (resource: Parameters<typeof hasPermission>[1], action: Parameters<typeof hasPermission>[2]) => hasPermission(role, resource, action)
  const [guides, state, months] = await Promise.all([
    prisma.guide.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
    settle(guidesByState(can)),
    settle(guidesByMonth(can, new Date())),
  ])

  const serialized = guides.map((g) => ({
    ...g,
    publishedAt: g.publishedAt ? g.publishedAt.toISOString() : null,
  }))

  return <GuidesManager initialGuides={decodeForEdit(serialized)} band={<GuidesBand state={state} months={months} />} />
}
