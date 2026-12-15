"use client"

/**
 * PartnerReviewPanel: move an Impact Lab partner application between new,
 * contacted, accepted and declined, keep private notes, and (super admins
 * only) delete it. No status is final, so any state can move to any other.
 * Changing the status sends no email.
 */

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Trash2 } from "lucide-react"
import {
  PARTNER_LIMITS,
  PARTNER_STATUSES,
  PARTNER_STATUS_LABELS,
  type PartnerStatus,
} from "@/lib/impact-lab/partner-application"

const BUTTON_STYLES: Record<PartnerStatus, string> = {
  NEW: "border-[#ffb000]/30 text-[#ffb000] bg-[#ffb000]/10 hover:bg-[#ffb000]/20",
  CONTACTED: "border-[#00d4ff]/30 text-[#00d4ff] bg-[#00d4ff]/10 hover:bg-[#00d4ff]/20",
  ACCEPTED: "border-[#00ff41]/30 text-[#00ff41] bg-[#00ff41]/10 hover:bg-[#00ff41]/20",
  DECLINED: "border-[#ff3333]/30 text-[#ff3333] bg-[#ff3333]/10 hover:bg-[#ff3333]/20",
}

async function csrfToken(): Promise<string> {
  const response = await fetch("/api/csrf-token")
  const json: { csrfToken?: string } = await response.json().catch(() => ({}))
  if (!response.ok || !json.csrfToken) throw new Error("Could not get a security token. Reload and try again.")
  return json.csrfToken
}

interface Props {
  id: string
  orgName: string
  currentStatus: PartnerStatus
  initialNotes: string
  canDelete: boolean
}

export function PartnerReviewPanel({ id, orgName, currentStatus, initialNotes, canDelete }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [notes, setNotes] = useState(initialNotes)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  function send(method: "PATCH" | "DELETE", body: object | undefined, onDone: () => void) {
    setError(null)
    setSaved(null)
    startTransition(async () => {
      try {
        const token = await csrfToken()
        const response = await fetch(`/api/admin/partners/${id}`, {
          method,
          headers: { "Content-Type": "application/json", "x-csrf-token": token },
          body: body ? JSON.stringify(body) : undefined,
        })
        const json: { error?: string } = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(json.error || "Could not save. Please try again.")
        onDone()
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  function setStatus(status: PartnerStatus) {
    send("PATCH", { status }, () => {
      setSaved(`Marked ${PARTNER_STATUS_LABELS[status].toLowerCase()}`)
      router.refresh()
    })
  }

  function saveNotes() {
    send("PATCH", { adminNotes: notes }, () => {
      setSaved("Notes saved")
      router.refresh()
    })
  }

  function remove() {
    if (!window.confirm(`Delete the application from ${orgName}? This cannot be undone.`)) return
    send("DELETE", undefined, () => {
      router.push("/admin/partners")
      router.refresh()
    })
  }

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Set status" className="grid grid-cols-2 gap-2">
        {PARTNER_STATUSES.map((status) => {
          const current = status === currentStatus
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatus(status)}
              disabled={isPending || current}
              aria-pressed={current}
              className={`flex items-center justify-center rounded border px-3 py-2 text-[11px] font-mono font-semibold transition-all disabled:cursor-default ${BUTTON_STYLES[status]} ${
                current ? "ring-1 ring-current" : "disabled:opacity-50"
              }`}
            >
              {PARTNER_STATUS_LABELS[status]}
            </button>
          )
        })}
      </div>
      <p className="text-[10px] font-mono text-[#555]">
        Changing status sends no email. Accepted means CCK chose the problem; Anthropic still approves the Lab.
      </p>

      <div>
        <label htmlFor={`partner-notes-${id}`} className="block text-[11px] font-mono text-[#555] mb-1.5">
          Private notes
        </label>
        <textarea
          id={`partner-notes-${id}`}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={5}
          maxLength={PARTNER_LIMITS.adminNotes.max}
          placeholder="Calls held, fit, follow-ups..."
          className="w-full bg-[#111] border border-[#1e1e1e] rounded px-3 py-2 text-xs font-mono text-[#ccc] placeholder:text-[#444] focus:outline-none focus:border-[#00ff41]/50 resize-y"
        />
        <button
          type="button"
          onClick={saveNotes}
          disabled={isPending || notes === initialNotes}
          className="mt-2 flex items-center gap-1.5 rounded border border-[#1e1e1e] px-3 py-2 text-[11px] font-mono text-[#ccc] hover:border-[#00ff41]/50 disabled:opacity-50"
        >
          {isPending && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}
          Save notes
        </button>
      </div>

      {error && (
        <div role="alert" className="p-2.5 bg-[#ff3333]/10 border border-[#ff3333]/30 rounded text-[11px] font-mono text-[#ff3333]">
          {error}
        </div>
      )}
      {saved && (
        <div role="status" className="p-2.5 bg-[#00ff41]/10 border border-[#00ff41]/30 rounded text-[11px] font-mono text-[#00ff41]">
          {saved}
        </div>
      )}

      {canDelete && (
        <button
          type="button"
          onClick={remove}
          disabled={isPending}
          className="flex items-center gap-1.5 text-[11px] font-mono text-[#ff3333]/80 hover:text-[#ff3333] disabled:opacity-50"
        >
          <Trash2 className="w-3 h-3" aria-hidden="true" />
          Delete application
        </button>
      )}
    </div>
  )
}
