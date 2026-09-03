"use client"

// One-click publish action for a DRAFT or ARCHIVED blog post, mirroring
// DeleteBlogButton's two-click confirm flow and CSRF-protected request
// pattern. Renders nothing once the post is already PUBLISHED.

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Send } from "lucide-react"

interface PublishBlogButtonProps {
  id: string
  title: string
  status: string
}

export function PublishBlogButton({ id, title, status }: PublishBlogButtonProps) {
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  if (status === "PUBLISHED") return null

  function handlePublish() {
    if (!confirming) {
      setConfirming(true)
      return
    }

    setError(null)
    startTransition(async () => {
      try {
        const csrfRes = await fetch("/api/csrf-token")
        const { csrfToken } = await csrfRes.json() as { csrfToken: string }

        const res = await fetch(`/api/admin/blog/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify({ status: "PUBLISHED" }),
        })

        const data = await res.json() as { success: boolean; error?: string }
        if (!res.ok) throw new Error(data.error || "Failed to publish")

        router.refresh()
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to publish")
        setConfirming(false)
      }
    })
  }

  return (
    <div className="flex items-center gap-2">
      {error && <span className="text-[10px] font-mono text-[#ff3333]">{error}</span>}
      {confirming && (
        <button
          onClick={() => setConfirming(false)}
          className="text-[11px] font-mono text-[#555] hover:text-[#888] transition-colors"
          disabled={isPending}
        >
          Cancel
        </button>
      )}
      <button
        onClick={handlePublish}
        disabled={isPending}
        className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono rounded transition-colors ${
          confirming
            ? "bg-[#00ff41]/20 border border-[#00ff41]/50 text-[#00ff41] hover:bg-[#00ff41]/30"
            : "bg-[#00ff41]/10 border border-[#00ff41]/30 text-[#00ff41] hover:bg-[#00ff41]/20"
        } disabled:opacity-50`}
        title={`Publish "${title}"`}
      >
        <Send className="w-3 h-3" />
        {isPending ? "Publishing..." : confirming ? "Confirm Publish" : "Publish"}
      </button>
    </div>
  )
}
