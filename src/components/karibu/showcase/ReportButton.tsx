"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { Flag, Loader2 } from "lucide-react"
// Plain strings, not the Prisma enum: importing generated Prisma types into a
// client component pulls the whole Prisma runtime into the browser bundle.
import { REPORT_REASONS, type ReportReasonValue } from "@/lib/showcase/constants"
import { cn } from "@/lib/utils"

interface ReportButtonProps {
  targetId: string
}


/**
 * Flags a showcase post for moderator review.
 *
 * Opens a small reason menu rather than submitting blind — a report with no
 * reason attached isn't actionable by a moderator. Works signed-out, matching
 * `/api/reports`'s own policy of accepting anonymous reports so flagging
 * abuse never requires an account.
 *
 * The popover is a plain disclosure (Tab-navigable buttons), not an ARIA
 * menu — menu roles promise arrow-key navigation this doesn't need.
 */
export function ReportButton({ targetId }: ReportButtonProps) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [done, setDone] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("keydown", onKeyDown)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [open])

  function submit(reason: ReportReasonValue) {
    setError(null)
    startTransition(async () => {
      try {
        const csrfRes = await fetch("/api/csrf-token")
        const { csrfToken } = await csrfRes.json()

        const res = await fetch("/api/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-csrf-token": csrfToken },
          body: JSON.stringify({ targetType: "SUBMISSION", targetId, reason }),
        })
        const data = await res.json()
        if (!res.ok || !data.success) throw new Error(data.error ?? "Failed to report")
        setDone(data.message ?? "Thanks — a moderator will take a look.")
        setOpen(false)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  if (done) {
    return (
      <p role="status" className="font-inter text-small text-ink-muted">
        {done}
      </p>
    )
  }

  return (
    <div ref={rootRef} className="relative w-full sm:w-auto">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-sand px-4 font-inter text-small text-ink-muted transition-colors hover:border-clay hover:text-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay focus-visible:ring-offset-2"
      >
        <Flag className="size-4" aria-hidden="true" />
        Report
      </button>

      {open && (
        <div className="absolute right-0 z-10 mt-2 w-64 max-w-[calc(100vw-2.5rem)] rounded-card border border-sand bg-paper-card p-1.5 shadow-lg">
          {error && (
            <p role="alert" className="px-2.5 py-1.5 font-inter text-small text-error">
              {error}
            </p>
          )}
          {REPORT_REASONS.map((r) => (
            <button
              key={r.value}
              type="button"
              disabled={isPending}
              onClick={() => submit(r.value)}
              className={cn(
                "flex min-h-11 w-full items-center gap-2 rounded-ctl px-3 text-left font-inter text-small text-ink-soft transition-colors",
                "hover:bg-paper-alt disabled:opacity-50",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay",
              )}
            >
              {isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
