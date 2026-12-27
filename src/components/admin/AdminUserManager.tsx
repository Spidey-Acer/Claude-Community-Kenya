"use client"

import { useState, useTransition } from "react"
import { UserPlus } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { DataTable } from "@/components/admin/ui/DataTable"
import { Field, Select } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { csrfHeaders } from "@/lib/csrf-client"

interface AdminUser {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
  active: boolean
  emailVerified: boolean
  lastLogin: string | null
  createdAt: string
}

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  MODERATOR: "Moderator",
  MEMBER: "Member",
}

// A fixed zone, so the server's HTML and the browser's first render agree.
const SIGN_IN_DAY = new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", year: "numeric", month: "long", day: "numeric" })

const ASSIGNABLE_ROLES = ["ADMIN", "MODERATOR", "MEMBER"] as const

export function AdminUserManager({
  initialUsers,
  currentUserId,
}: {
  initialUsers: AdminUser[]
  currentUserId: string
}) {
  const [users, setUsers] = useState<AdminUser[]>(initialUsers)
  const [isPending, startTransition] = useTransition()
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [roleChange, setRoleChange] = useState<{ user: AdminUser; role: string } | null>(null)
  const [deactivating, setDeactivating] = useState<AdminUser | null>(null)
  const [resetPasswordFor, setResetPasswordFor] = useState<string | null>(null)
  const [newPassword, setNewPassword] = useState("")

  // Add user form state
  const [addForm, setAddForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    role: "ADMIN" as string,
  })

  function showFeedback(type: "success" | "error", message: string) {
    setFeedback({ type, message })
    if (type === "success") setTimeout(() => setFeedback(null), 3000)
  }

  function handleAddUser() {
    if (!addForm.firstName || !addForm.lastName || !addForm.email || !addForm.password) {
      showFeedback("error", "All fields are required")
      return
    }
    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/settings/users", {
          method: "POST",
          headers: await csrfHeaders(),
          body: JSON.stringify(addForm),
        })
        const data = await res.json()
        if (!data.success) {
          showFeedback("error", data.error || "Failed to create user")
        } else {
          setUsers((prev) => [...prev, {
            ...data.data,
            emailVerified: true,
            lastLogin: null,
            createdAt: data.data.createdAt,
          }])
          setShowAddForm(false)
          setAddForm({ firstName: "", lastName: "", email: "", password: "", role: "ADMIN" })
          showFeedback("success", "Admin user created")
        }
      } catch {
        showFeedback("error", "Network error — please try again")
      }
    })
  }

  function handleToggleActive(userId: string, currentActive: boolean) {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/settings/users/${userId}`, {
          method: "PATCH",
          headers: await csrfHeaders(),
          body: JSON.stringify({ active: !currentActive }),
        })
        const data = await res.json()
        if (!data.success) {
          showFeedback("error", data.error || "Failed to update user")
        } else {
          setUsers((prev) =>
            prev.map((u) => (u.id === userId ? { ...u, active: !currentActive } : u))
          )
          showFeedback("success", !currentActive ? "User activated" : "User deactivated")
        }
      } catch {
        showFeedback("error", "Network error — please try again")
      }
    })
  }

  function handleChangeRole(userId: string, newRole: string) {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/settings/users/${userId}`, {
          method: "PATCH",
          headers: await csrfHeaders(),
          body: JSON.stringify({ role: newRole }),
        })
        const data = await res.json()
        if (!data.success) {
          showFeedback("error", data.error || "Failed to update role")
        } else {
          setUsers((prev) =>
            prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
          )
          showFeedback("success", `Role updated to ${ROLE_LABELS[newRole]}`)
        }
      } catch {
        showFeedback("error", "Network error — please try again")
      }
    })
  }

  function handleResetPassword(userId: string) {
    if (newPassword.length < 8) {
      showFeedback("error", "Password must be at least 8 characters")
      return
    }
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/settings/users/${userId}`, {
          method: "PATCH",
          headers: await csrfHeaders(),
          body: JSON.stringify({ resetPassword: newPassword }),
        })
        const data = await res.json()
        if (!data.success) {
          showFeedback("error", data.error || "Failed to reset password")
        } else {
          setResetPasswordFor(null)
          setNewPassword("")
          showFeedback("success", "Password reset successfully")
        }
      } catch {
        showFeedback("error", "Network error — please try again")
      }
    })
  }

  const resetting = users.find((u) => u.id === resetPasswordFor)
  const admins = users.filter((u) => u.role === "ADMIN" || u.role === "SUPER_ADMIN").length
  const roleOptions = (list: readonly string[]) => list.map((value) => ({ value, label: ROLE_LABELS[value] }))
  const add = (key: "firstName" | "lastName" | "email" | "password" | "role", value: string) => setAddForm((p) => ({ ...p, [key]: value }))

  return (
    <div className="grid min-w-0 gap-4">
      <Panel title={`${users.length} accounts, ${admins} ${admins === 1 ? "admin" : "admins"}`} flush>
        <DataTable
          label="Accounts"
          emptyMessage="No users."
          columns={[{ header: "User" }, { header: "Role" }, { header: "Status", nowrap: true }, { header: "Last sign-in", nowrap: true }, { header: "Actions" }]}
          rows={users.map((user) => ({
            id: user.id,
            cells: [
              <span key="user">
                <span className="block">{user.firstName} {user.lastName}{user.id === currentUserId ? " (you)" : ""}</span>
                <span className="adm-row-sub block break-all">{user.email}</span>
              </span>,
              user.id === currentUserId ? (
                (ROLE_LABELS[user.role] ?? user.role)
              ) : (
                <select
                  key="role"
                  className="adm-input"
                  aria-label={`Role of ${user.firstName} ${user.lastName}`}
                  value={user.role}
                  disabled={isPending}
                  onChange={(e) => setRoleChange({ user, role: e.target.value })}
                >
                  {roleOptions(["SUPER_ADMIN", ...ASSIGNABLE_ROLES]).map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              ),
              <span key="status" data-tone={user.active ? "go" : "fail"}>{user.active ? "Active" : "Inactive"}</span>,
              user.lastLogin ? SIGN_IN_DAY.format(new Date(user.lastLogin)) : "Never",
              user.id === currentUserId ? (
                "\u2014"
              ) : (
                <span key="actions" className="flex flex-wrap gap-2">
                  <button type="button" className="adm-btn" onClick={() => { setResetPasswordFor(user.id); setNewPassword("") }}>Reset password</button>
                  <button
                    type="button"
                    className="adm-btn"
                    data-variant={user.active ? "danger" : undefined}
                    disabled={isPending}
                    onClick={() => (user.active ? setDeactivating(user) : handleToggleActive(user.id, false))}
                  >
                    {user.active ? "Deactivate" : "Activate"}
                  </button>
                </span>
              ),
            ],
          }))}
        />
      </Panel>

      {feedback && (
        <p role={feedback.type === "error" ? "alert" : "status"} data-tone={feedback.type === "error" ? "fail" : "go"}>{feedback.message}</p>
      )}

      {resetting && (
        <Panel title={`New password for ${resetting.firstName}`}>
          <div className="grid max-w-sm gap-3">
            <Field label="New password" type="password" autoComplete="new-password" help="At least 8 characters." value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            <div className="flex gap-2">
              <button type="button" className="adm-btn" data-variant="primary" disabled={isPending || newPassword.length < 8} onClick={() => handleResetPassword(resetting.id)}>Reset password</button>
              <button type="button" className="adm-btn" data-variant="ghost" onClick={() => setResetPasswordFor(null)}>Cancel</button>
            </div>
          </div>
        </Panel>
      )}

      {showAddForm ? (
        <Panel title="New admin user">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" value={addForm.firstName} onChange={(e) => add("firstName", e.target.value)} />
            <Field label="Last name" value={addForm.lastName} onChange={(e) => add("lastName", e.target.value)} />
            <Field label="Email" type="email" autoComplete="off" value={addForm.email} onChange={(e) => add("email", e.target.value)} />
            <Field label="Password" type="password" autoComplete="new-password" help="At least 8 characters." value={addForm.password} onChange={(e) => add("password", e.target.value)} />
            <Select label="Role" value={addForm.role} onChange={(e) => add("role", e.target.value)} options={roleOptions(ASSIGNABLE_ROLES)} />
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" className="adm-btn" data-variant="primary" disabled={isPending} onClick={handleAddUser}>{isPending ? "Creating" : "Create user"}</button>
            <button type="button" className="adm-btn" data-variant="ghost" onClick={() => setShowAddForm(false)}>Cancel</button>
          </div>
        </Panel>
      ) : (
        <button type="button" className="adm-btn justify-self-start" onClick={() => setShowAddForm(true)}>
          <UserPlus size={16} aria-hidden="true" />
          Add admin
        </button>
      )}

      <ConfirmDialog
        open={roleChange !== null}
        title="Change this role?"
        description={roleChange ? `${roleChange.user.firstName} ${roleChange.user.lastName} becomes ${ROLE_LABELS[roleChange.role]}.` : ""}
        confirmLabel="Change role"
        onConfirm={() => {
          if (roleChange) handleChangeRole(roleChange.user.id, roleChange.role)
          setRoleChange(null)
        }}
        onCancel={() => setRoleChange(null)}
      />
      <ConfirmDialog
        open={deactivating !== null}
        title={`Deactivate ${deactivating?.firstName ?? ""}?`}
        description="They can no longer sign in until you activate them again."
        confirmLabel="Deactivate"
        danger
        onConfirm={() => {
          if (deactivating) handleToggleActive(deactivating.id, true)
          setDeactivating(null)
        }}
        onCancel={() => setDeactivating(null)}
      />
    </div>
  )
}
