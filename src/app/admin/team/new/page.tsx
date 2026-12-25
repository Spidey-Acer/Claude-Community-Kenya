import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { PageHeader } from "@/components/admin/ui/PageHeader"
import { requireAdminSession } from "@/lib/auth-helpers"
import { TeamMemberForm } from "../TeamMemberForm"

export default async function NewTeamMemberPage() {
  await requireAdminSession()
  return (
    <div className="adm-content">
      <Link href="/admin/team" className="adm-btn justify-self-start self-start" data-variant="ghost">
        <ArrowLeft size={16} aria-hidden="true" />
        All members
      </Link>
      <PageHeader title="Add team member" />
      <TeamMemberForm />
    </div>
  )
}
