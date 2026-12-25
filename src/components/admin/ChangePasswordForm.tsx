"use client"

import { useState, useTransition } from "react"
import { signOut } from "next-auth/react"
import { Field } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { csrfHeaders } from "@/lib/csrf-client"

const SIGNED_OUT_URL = "/admin/login?reason=password-changed"

export function ChangePasswordForm() {
  const [isPending, startTransition] = useTransition()
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  function handleSave() {
    setError(null)
    setSaved(false)

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match")
      return
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters")
      return
    }

    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/settings/change-password", {
          method: "POST",
          headers: await csrfHeaders(),
          body: JSON.stringify({ currentPassword, newPassword }),
        })
        const data = await res.json()
        if (!data.success) {
          setError(data.error || "Failed to change password")
        } else {
          setSaved(true)
          setCurrentPassword("")
          setNewPassword("")
          setConfirmPassword("")
          // The change ended every session, this one included. Sign out
          // cleanly rather than re-issuing this session's token, which is
          // what caused the old /admin <-> /admin/login loop. The change has
          // already succeeded, so a sign-out failure must not read as an
          // error: the session is dead server-side, so just go to the login.
          try {
            await signOut({ callbackUrl: SIGNED_OUT_URL })
          } catch {
            window.location.assign(SIGNED_OUT_URL)
          }
        }
      } catch {
        setError("Network error — please try again")
      }
    })
  }

  return (
    <Panel title="Change password">
      <form
        className="grid max-w-sm justify-items-stretch gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          handleSave()
        }}
      >
        <Field label="Current password" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
        <Field label="New password" type="password" autoComplete="new-password" help="At least 8 characters. Changing it signs you out everywhere." value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        <Field label="New password again" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        {error && <p role="alert" data-tone="fail">{error}</p>}
        <button type="submit" className="adm-btn justify-self-start" data-variant="primary" disabled={isPending || !currentPassword || !newPassword || !confirmPassword}>
          {isPending ? "Updating" : saved ? "Password changed" : "Update password"}
        </button>
      </form>
    </Panel>
  )
}
