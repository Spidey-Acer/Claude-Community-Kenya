import { notFound } from "next/navigation"
import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { TeamMemberEditForm } from "./TeamMemberEditForm"
import { requireAdminSession } from "@/lib/auth-helpers"

export default async function EditTeamMemberPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireAdminSession()
  const { id } = await params
  const member = await prisma.teamMember.findUnique({ where: { id } })
  if (!member) notFound()

  return (
    <div>
      <AdminHeader title={`Edit: ${member.name}`} />
      <div className="p-6 max-w-2xl">
        <div className="mb-4">
          <Link
            href="/admin/team"
            className="flex items-center gap-1.5 text-xs font-body text-text-faint hover:text-text-secondary transition-colors"
          >
            ← Back to Team
          </Link>
        </div>
        <TeamMemberEditForm member={member} />
      </div>
    </div>
  )
}
