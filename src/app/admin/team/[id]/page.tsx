import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { requireAdminSession } from "@/lib/auth-helpers"
import { prisma } from "@/lib/prisma"
import { TeamMemberForm } from "../TeamMemberForm"
import { decodeForEdit } from "@/lib/input-sanitization"

export default async function EditTeamMemberPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminSession()
  const { id } = await params
  const row = await prisma.teamMember.findUnique({ where: { id } })
  if (!row) notFound()
  const member = decodeForEdit(row)

  return (
    <div className="adm-content">
      <Link href="/admin/team" className="adm-btn justify-self-start self-start" data-variant="ghost">
        <ArrowLeft size={16} aria-hidden="true" />
        All members
      </Link>
      <PageHeader title={member.name} />
      <TeamMemberForm member={member} />
    </div>
  )
}
