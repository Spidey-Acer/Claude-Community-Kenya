import Link from "next/link"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { TeamMemberNewForm } from "./TeamMemberNewForm"
import { requireAdminSession } from "@/lib/auth-helpers"

export default async function NewTeamMemberPage() {
  await requireAdminSession()
  return (
    <div>
      <AdminHeader title="Add Team Member" />
      <div className="p-6 max-w-2xl">
        <div className="mb-4">
          <Link href="/admin/team" className="flex items-center gap-1.5 text-xs font-body text-text-faint hover:text-text-secondary transition-colors">
            ← Back to Team
          </Link>
        </div>
        <TeamMemberNewForm />
      </div>
    </div>
  )
}
