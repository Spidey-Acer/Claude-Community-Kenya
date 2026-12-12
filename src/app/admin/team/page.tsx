import { prisma } from "@/lib/prisma"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { Users, Plus, CheckCircle2, XCircle } from "lucide-react"
import Link from "next/link"
import { requireAdminSession } from "@/lib/auth-helpers"

export const dynamic = "force-dynamic"

export default async function TeamAdminPage() {
  await requireAdminSession()
  const members = await prisma.teamMember.findMany({
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: { id: true, name: true, role: true, active: true, order: true, avatar: true, createdAt: true },
  })

  return (
    <div>
      <AdminHeader title="Team Members" />
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-body text-text-faint">{members.length} members total</p>
          <Link
            href="/admin/team/new"
            className="flex items-center gap-2 px-3 py-2 bg-green-primary/10 border border-green-primary/30 rounded text-[11px] font-body text-green-primary hover:bg-green-primary/20 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Member
          </Link>
        </div>

        <div className="bg-bg-secondary border border-border-default rounded-lg overflow-x-auto">
          {members.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Users className="w-8 h-8 text-text-faint mb-3" />
              <p className="text-sm font-body text-text-faint">No team members yet</p>
              <p className="text-xs font-body text-text-faint mt-1">Add your first team member to get started.</p>
            </div>
          ) : (
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-border-default">
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Name</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Role</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Order</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">Active</th>
                  <th className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-bg-card transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {m.avatar ? (
                          <img src={m.avatar} alt={m.name} className="h-7 w-7 rounded-full object-cover bg-bg-elevated" />
                        ) : (
                          <div className="h-7 w-7 rounded-full bg-bg-elevated flex items-center justify-center text-[10px] font-body text-text-faint">
                            {m.name[0]}
                          </div>
                        )}
                        <span className="text-sm font-body text-text-secondary">{m.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-body text-text-dim">{m.role}</td>
                    <td className="px-4 py-3 text-xs font-body text-text-faint">{m.order}</td>
                    <td className="px-4 py-3">
                      {m.active
                        ? <CheckCircle2 className="w-4 h-4 text-green-primary" />
                        : <XCircle className="w-4 h-4 text-text-faint" />}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/team/${m.id}`}
                        className="text-[11px] font-body text-green-primary hover:underline"
                      >
                        Edit →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
