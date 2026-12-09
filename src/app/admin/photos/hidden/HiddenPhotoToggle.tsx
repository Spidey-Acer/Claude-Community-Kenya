"use client"

/**
 * Hide or Show button for one static site photo on /admin/photos/hidden.
 * Calls POST (hide) or DELETE (show) /api/admin/photos/hidden, then refreshes
 * the page so the list re-sorts.
 */
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { csrfToken } from "@/lib/csrf-client"

export function HiddenPhotoToggle({ src, hidden }: { src: string; hidden: boolean }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function toggle() {
    setError(null)
    startTransition(async () => {
      const res = await fetch("/api/admin/photos/hidden", {
        method: hidden ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json", "x-csrf-token": await csrfToken() },
        body: JSON.stringify({ src }),
      })
      const json = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string }
      if (!res.ok || !json.success) {
        setError(json.error ?? "Could not save.")
        return
      }
      router.refresh()
    })
  }

  const Icon = pending ? Loader2 : hidden ? Eye : EyeOff
  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className={`flex w-full items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-[11px] font-mono transition-colors disabled:opacity-50 ${
          hidden
            ? "border-[#00ff41]/30 bg-[#00ff41]/10 text-[#00ff41] hover:bg-[#00ff41]/20"
            : "border-[#ff3333]/30 bg-[#ff3333]/10 text-[#ff3333] hover:bg-[#ff3333]/20"
        }`}
      >
        <Icon className={`h-3.5 w-3.5 ${pending ? "animate-spin" : ""}`} aria-hidden="true" />
        {hidden ? "Show again" : "Hide"}
      </button>
      {error && <p className="mt-1 text-[10px] font-mono text-[#ff3333]" role="alert">{error}</p>}
    </div>
  )
}
