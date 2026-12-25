import { prisma } from "@/lib/prisma"
import type { Can } from "./nav"

/**
 * The shell's only reader of partner applications (organisations' contact
 * details). Admin-only: a role without `partners` view reads nothing.
 * Listed in src/lib/impact-lab/__tests__/partner-table-access.test.ts.
 */
export async function countNewPartners(can: Can): Promise<number> {
  if (!can("partners", "view")) return 0
  return prisma.impactLabPartnerApplication.count({ where: { status: "NEW" } })
}

export async function oldestNewPartners(can: Can, take: number) {
  if (!can("partners", "view")) return []
  return prisma.impactLabPartnerApplication.findMany({
    where: { status: "NEW" },
    orderBy: { createdAt: "asc" },
    take,
    select: { id: true, orgName: true, contactName: true, createdAt: true },
  })
}
