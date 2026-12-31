"use client"

/**
 * Hide or Show button for one static site photo on /admin/photos/hidden.
 * Calls POST (hide) or DELETE (show) /api/admin/photos/hidden, then refreshes
 * the page so the list re-sorts.
 */
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff } from "lucide-react"
import { csrfToken } from "@/lib/csrf-client"

export function HiddenPhotoToggle({ src, hidden }: { src: string; hidden: boolean }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function toggle() {
    setError(null)
    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/photos/hidden", {
          method: hidden ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": await csrfToken() },
          body: JSON.stringify({ src }),
        })
        const json = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string }
        if (!res.ok || !json.success) return setError(json.error ?? "Could not save.")
        router.refresh()
      } catch {
        setError("Could not reach the server.")
      }
    })
  }

  const Icon = hidden ? Eye : EyeOff
  return (
    // Bottom of the card, so the buttons in a row share one line whatever the text above.
    <div className="mt-auto grid gap-1">
      <button type="button" className="adm-btn" onClick={toggle} disabled={pending}>
        <Icon size={16} aria-hidden="true" />
        {pending ? "Saving" : hidden ? "Show again" : "Hide"}
      </button>
      {error && <p className="text-[13px]" data-tone="fail" role="alert">{error}</p>}
    </div>
  )
}
