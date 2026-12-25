import { prisma } from "@/lib/prisma"
import type { Can } from "./nav"
import { countNewPartners } from "./partners-waiting"

/** How many rows wait for someone, for the menu. A role only counts what it may view. */
export async function waitingCounts(can: Can): Promise<Record<string, number>> {
  const sources = [
    ["/admin/applications", "applications", () => prisma.joinApplication.count({ where: { status: "PENDING" } })],
    ["/admin/speakers", "speakers", () => prisma.speakerApplication.count({ where: { status: "PENDING" } })],
    ["/admin/demos", "demos", () => prisma.demoRequest.count({ where: { status: "PENDING" } })],
    ["/admin/ideas", "ideas", () => prisma.ideaSubmission.count({ where: { status: "PENDING" } })],
    ["/admin/volunteers", "volunteers", () => prisma.volunteerApplication.count({ where: { status: "PENDING" } })],
    ["/admin/contact", "contact", () => prisma.contactMessage.count({ where: { status: "UNREAD" } })],
    ["/admin/reports", "reports", () => prisma.contentReport.count({ where: { status: "OPEN" } })],
    ["/admin/partners", "partners", () => countNewPartners(can)],
  ] as const

  const entries = await Promise.all(
    sources.map(async ([href, resource, count]) => {
      if (!can(resource, "view")) return [href, 0] as const
      // A count that fails must not take every admin page down with it.
      return [href, await count().catch(() => 0)] as const
    }),
  )
  return Object.fromEntries(entries)
}
