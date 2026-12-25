"use client"

/**
 * PartnerReviewPanel: move an Impact Lab partner application between new,
 * contacted, accepted and declined, keep private notes, and (super admins
 * only) delete it. No status is final, so any state can move to any other.
 * Changing the status sends no email.
 */

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar, type SaveState } from "@/components/admin/ui/SaveBar"
import {
  PARTNER_LIMITS,
  PARTNER_STATUSES,
  PARTNER_STATUS_LABELS,
  type PartnerStatus,
} from "@/lib/impact-lab/partner-application"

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
  const [asking, setAsking] = useState(false)
  const [savedNotes, setSavedNotes] = useState(initialNotes)
  const dirty = notes !== savedNotes

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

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
      setSavedNotes(notes)
      router.refresh()
    })
  }

  function remove() {
    send("DELETE", undefined, () => {
      router.push("/admin/partners")
      router.refresh()
    })
  }

  const state: SaveState = isPending ? "saving" : dirty ? (error ? "failed" : "unsaved") : saved === "Notes saved" ? "saved" : "clean"

  return (
    <div className="grid min-w-0 gap-4">
      <Panel title="Review">
        <div className="grid gap-3">
          <div role="group" aria-label="Set status" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PARTNER_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                className="adm-btn justify-center"
                data-variant={status === currentStatus ? "primary" : status === "DECLINED" ? "danger" : undefined}
                onClick={() => setStatus(status)}
                disabled={isPending || status === currentStatus}
                aria-pressed={status === currentStatus}
              >
                {PARTNER_STATUS_LABELS[status]}
              </button>
            ))}
          </div>
          <p className="adm-row-sub">Changing status sends no email. Accepted means CCK chose the problem; Anthropic still approves the Lab.</p>
          <div className="adm-field">
            <label htmlFor={`partner-notes-${id}`}>Private notes</label>
            <textarea
              id={`partner-notes-${id}`}
              className="adm-input"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={5}
              maxLength={PARTNER_LIMITS.adminNotes.max}
              placeholder="Calls held, fit, follow-ups"
            />
          </div>
          {error && <p role="alert" data-tone="fail">{error}</p>}
          {saved && <p role="status" data-tone="go">{saved}</p>}
          {canDelete && (
            <button type="button" className="adm-btn justify-self-start" data-variant="danger" onClick={() => setAsking(true)} disabled={isPending}>
              <Trash2 size={16} aria-hidden="true" />
              Delete application
            </button>
          )}
        </div>
      </Panel>
      <SaveBar state={state} onSave={saveNotes} onDiscard={() => setNotes(savedNotes)} />
      <ConfirmDialog
        open={asking}
        title={`Delete the application from ${orgName}?`}
        description="This cannot be undone."
        goesWith={["The contact details they gave", "Your private notes"]}
        confirmLabel="Delete"
        danger
        busy={isPending}
        error={error ?? undefined}
        onConfirm={remove}
        onCancel={() => setAsking(false)}
      />
    </div>
  )
}
