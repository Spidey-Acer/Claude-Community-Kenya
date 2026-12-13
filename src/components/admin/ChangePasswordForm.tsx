"use client"

import { useState, useTransition } from "react"
import { signOut } from "next-auth/react"
import { Lock, Loader2, CheckCircle, AlertTriangle } from "lucide-react"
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
    <div className="bg-bg-secondary border border-border-default rounded-lg p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Lock className="w-4 h-4 text-green-primary" />
        <h2 className="text-sm font-body font-semibold text-text-primary">Change Password</h2>
      </div>

      <div className="space-y-3 max-w-sm">
        <div>
          <label className="block text-[11px] font-body text-text-faint uppercase tracking-wider mb-1.5">
            Current Password
          </label>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full bg-bg-primary border border-border-default rounded px-3 py-2 text-sm font-body text-text-primary placeholder:text-text-faint focus:border-green-primary/50 focus:outline-none focus:ring-1 focus:ring-green-primary/20 transition-colors"
            placeholder="••••••••"
          />
        </div>
        <div>
          <label className="block text-[11px] font-body text-text-faint uppercase tracking-wider mb-1.5">
            New Password
          </label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full bg-bg-primary border border-border-default rounded px-3 py-2 text-sm font-body text-text-primary placeholder:text-text-faint focus:border-green-primary/50 focus:outline-none focus:ring-1 focus:ring-green-primary/20 transition-colors"
            placeholder="Min 8 characters"
          />
        </div>
        <div>
          <label className="block text-[11px] font-body text-text-faint uppercase tracking-wider mb-1.5">
            Confirm New Password
          </label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full bg-bg-primary border border-border-default rounded px-3 py-2 text-sm font-body text-text-primary placeholder:text-text-faint focus:border-green-primary/50 focus:outline-none focus:ring-1 focus:ring-green-primary/20 transition-colors"
            placeholder="Re-enter new password"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={isPending || !currentPassword || !newPassword || !confirmPassword}
          className="flex items-center gap-2 px-4 py-2 bg-green-primary/10 border border-green-primary/30 text-green-primary rounded text-xs font-body font-semibold hover:bg-green-primary/20 hover:border-green-primary/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          {isPending ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : saved ? (
            <CheckCircle className="w-3.5 h-3.5" />
          ) : (
            <Lock className="w-3.5 h-3.5" />
          )}
          {isPending ? "Updating..." : saved ? "Password Changed" : "Update Password"}
        </button>
        {error && (
          <div className="flex items-center gap-1.5 text-[11px] font-body text-red">
            <AlertTriangle className="w-3 h-3 flex-shrink-0" />
            {error}
          </div>
        )}
      </div>
    </div>
  )
}
