import Link from "next/link"
import { Plus } from "lucide-react"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { auth } from "@/auth"
import { canFor, teamBand } from "@/components/admin/ui/people-bands"
import { TeamBandView } from "@/components/admin/ui/PeopleBands"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { TeamTable } from "./TeamTable"
import { decodeStored } from "@/lib/input-sanitization"

export const dynamic = "force-dynamic"

export default async function TeamAdminPage() {
  await requireAdminSession()
  const bandRead = teamBand(canFor(await auth()))
  const members = await prisma.teamMember.findMany({
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: { id: true, name: true, role: true, active: true, order: true },
  })

  const band = await bandRead

  return (
    <div className="adm-content">
      <PageHeader
        title="Team"
        action={
          <Link href="/admin/team/new" className="adm-btn" data-variant="primary">
            <Plus size={16} aria-hidden="true" />
            Add member
          </Link>
        }
      />
      <TeamBandView data={band} />
      <TeamTable members={decodeStored(members)} />
    </div>
  )
}
