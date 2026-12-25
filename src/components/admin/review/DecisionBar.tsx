"use client"

import { useCallback, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowRight } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { Panel } from "@/components/admin/ui/Panel"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { Toast, type ToastMessage } from "@/components/admin/ui/Toast"
import { csrfHeaders } from "@/lib/csrf-client"
import { mailPreview, type MailType } from "./mail-preview"

export interface Decision {
  id: string
  status: string
  api: string
  mail: MailType
  name: string
  email: string
  note: string
  canApprove: boolean
  /** The next waiting record, or null when this was the last. */
  nextHref: string | null
  listHref: string
}

type Action = "APPROVED" | "REJECTED" | "UNDER_REVIEW"

export function DecisionBar({ id, status, api, mail, name, email, note: saved, canApprove, nextHref, listHref }: Decision) {
  const router = useRouter()
  const [note, setNote] = useState(saved)
  const [ask, setAsk] = useState<"APPROVED" | "REJECTED" | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const dismiss = useCallback(() => setToast(null), [])
  const open = canApprove && status !== "APPROVED" && status !== "REJECTED"

  async function send(action: Action) {
    setBusy(true)
    setError("")
    try {
      const res = await fetch(`${api}/${id}`, {
        method: "PATCH",
        headers: await csrfHeaders(),
        body: JSON.stringify({ status: action, reviewNotes: note }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "The decision was not saved.")
      setAsk(null)
      setToast({ tone: "go", text: action === "UNDER_REVIEW" ? "Marked under review" : action === "APPROVED" ? "Approved" : "Rejected" })
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "The decision was not saved.")
    } finally {
      setBusy(false)
    }
  }

  const preview = ask && mailPreview(mail, ask === "APPROVED" ? "approved" : "rejected", name, note)
  const next = (
    <Link href={nextHref ?? listHref} className="adm-btn" data-variant={open ? "ghost" : "primary"}>
      {nextHref ? "Next one" : "Back to the list"}
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  )

  return (
    <>
      {open && (
        <Panel title="Note">
          <div className="adm-field">
            <label htmlFor="review-note">Note to the applicant (optional)</label>
            <textarea id="review-note" className="adm-input" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
            <small>It is saved on the record, and sent in the mail if you approve or reject.</small>
          </div>
        </Panel>
      )}
      <div className="adm-savebar flex-wrap">
        <span className="flex items-center gap-2">
          <StatusBadge status={status} />
          {!nextHref && <span className="adm-row-sub">Nothing else is waiting.</span>}
          {error && !ask && <span role="alert" data-tone="fail">{error}</span>}
        </span>
        <span className="flex flex-wrap justify-end gap-2">
          {next}
          {open && (
            <>
              {status === "PENDING" && (
                <button type="button" className="adm-btn" disabled={busy} onClick={() => send("UNDER_REVIEW")}>Mark under review</button>
              )}
              <button type="button" className="adm-btn" data-variant="danger" disabled={busy} onClick={() => setAsk("REJECTED")}>Reject</button>
              <button type="button" className="adm-btn" data-variant="primary" disabled={busy} onClick={() => setAsk("APPROVED")}>Approve</button>
            </>
          )}
        </span>
      </div>
      <ConfirmDialog
        open={ask !== null}
        title={ask === "APPROVED" ? `Approve ${name}?` : `Reject ${name}?`}
        description={`This sends an email to ${email}. Subject: ${preview?.subject ?? ""}`}
        goesWith={preview?.lines}
        confirmLabel={busy ? "Sending" : ask === "APPROVED" ? "Approve and send" : "Reject and send"}
        danger={ask === "REJECTED"}
        busy={busy}
        error={error}
        onConfirm={() => ask && send(ask)}
        onCancel={() => {
          setAsk(null)
          setError("")
        }}
      />
      <Toast message={toast} onDismiss={dismiss} />
    </>
  )
}
