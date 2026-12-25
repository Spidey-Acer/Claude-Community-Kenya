"use client"

/**
 * Admin panel for an event's Luma guest list (the "I'm attending" card).
 *
 * The browser reads the CSV, keeps only email and approval status, and shows a
 * confirm step (event title, row count, the value counted as approved, and the
 * distinct status values found so a wrong column is obvious). Nothing
 * is sent until the organiser confirms. Merge adds and updates; "Replace list"
 * deletes the event's rows first. "Delete guest list now" wipes at once.
 */

import { useState } from "react"
import { Trash2, Upload } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { Select, Field } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { csrfHeaders } from "@/lib/csrf-client"
import {
  DEFAULT_APPROVED_VALUE,
  detectColumns,
  extractGuests,
  parseCsv,
  summariseStatuses,
  type GuestRow,
  type StatusSummary,
} from "@/lib/attending/parse-guest-csv"

interface GuestListUploadProps {
  eventId: string
  eventTitle: string
}

/** Counts-only response from the guests route. */
interface GuestResponse {
  success: boolean
  error?: string
  created: number
  updated: number
  deleted: number
}

interface ParsedFile {
  headers: string[]
  dataRows: string[][]
}

export function GuestListUpload({ eventId, eventTitle }: GuestListUploadProps) {
  const [file, setFile] = useState<ParsedFile | null>(null)
  const [emailIndex, setEmailIndex] = useState<number | null>(null)
  const [statusIndex, setStatusIndex] = useState<number | null>(null)
  const [approvedValue, setApprovedValue] = useState(DEFAULT_APPROVED_VALUE)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  const columnsChosen = emailIndex !== null && statusIndex !== null
  const extracted =
    file && columnsChosen
      ? extractGuests(file.dataRows, emailIndex, statusIndex, approvedValue)
      : null
  const summary =
    file && columnsChosen
      ? summariseStatuses(file.dataRows, emailIndex, statusIndex, approvedValue)
      : null

  async function handleFile(selected: File | undefined) {
    setMessage(null)
    setError(null)
    if (!selected) return
    const [headers, ...dataRows] = parseCsv(await selected.text())
    if (!headers) {
      setError("That file has no rows.")
      return
    }
    const detected = detectColumns(headers)
    setFile({ headers, dataRows })
    setEmailIndex(detected.emailIndex)
    setStatusIndex(detected.statusIndex)
  }

  async function send(method: "POST" | "DELETE", body?: { mode: string; guests: GuestRow[] }) {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(`/api/admin/events/${eventId}/guests`, {
        method,
        headers: await csrfHeaders(),
        body: body ? JSON.stringify(body) : undefined,
      })
      const data = (await response.json()) as GuestResponse
      if (!response.ok) throw new Error(data.error ?? "Request failed")
      return data
    } finally {
      setBusy(false)
    }
  }

  async function upload(mode: "merge" | "replace") {
    if (!extracted) return
    try {
      const data = await send("POST", { mode, guests: extracted.guests })
      setMessage(`Done. Added ${data.created}, updated ${data.updated}, removed ${data.deleted}.`)
      setFile(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    }
  }

  async function wipe() {
    setConfirming(false)
    try {
      const data = await send("DELETE")
      setMessage(`Deleted ${data.deleted} guest rows.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    }
  }

  return (
    <Panel title="Attending card guest list">
      <div className="grid justify-items-start gap-3 text-sm">
        <p>
          Upload the Luma guest CSV. Only email and approval status are read; emails are scrambled on
          the server and deleted 2 days after the event.
        </p>
        <label className="adm-btn focus-within:outline-2">
          <Upload size={16} aria-hidden="true" />
          Choose CSV
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(event) => handleFile(event.target.files?.[0])} />
        </label>

        {file && (
          <div className="grid w-full gap-3">
            <ColumnPicker headers={file.headers} emailIndex={emailIndex} statusIndex={statusIndex} onEmail={setEmailIndex} onStatus={setStatusIndex} />
            <Field label="Counted as approved" value={approvedValue} onChange={(event) => setApprovedValue(event.target.value)} />
            {extracted && (
              <div className="grid gap-2">
                <p>
                  Event: {eventTitle}. Rows with an email: {extracted.guests.length} (
                  {extracted.skippedNoEmail} skipped, no email). Counted as approved: {summary?.approvedCount ?? 0}.
                </p>
                {summary && <StatusSummaryList summary={summary} />}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="adm-btn" data-variant="primary" disabled={busy} onClick={() => upload("merge")}>
                    Confirm merge
                  </button>
                  <button type="button" className="adm-btn" disabled={busy} onClick={() => upload("replace")}>
                    Confirm replace list
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {message && <p role="status" data-tone="go">{message}</p>}
        {error && <p role="alert" data-tone="fail">{error}</p>}
        <button type="button" className="adm-btn" data-variant="danger" disabled={busy} onClick={() => setConfirming(true)}>
          <Trash2 size={16} aria-hidden="true" />
          Delete guest list now
        </button>
      </div>
      <ConfirmDialog
        open={confirming}
        title="Delete the guest list?"
        description="The whole guest list for this event is deleted now."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirming(false)}
        onConfirm={wipe}
      />
    </Panel>
  )
}

/** Distinct status values found, so a wrong column (names, phones) is obvious before sending. */
function StatusSummaryList({ summary }: { summary: StatusSummary }) {
  return (
    <div>
      <p>Status values found (anything not counted as approved is stored as other):</p>
      <ul className="list-disc pl-5">
        {summary.values.map((entry, index) => (
          <li key={index}>
            {entry.value === "" ? "(empty)" : entry.value}: {entry.count}
          </li>
        ))}
        {summary.hiddenValues > 0 && <li>and {summary.hiddenValues} more values</li>}
      </ul>
    </div>
  )
}

interface ColumnPickerProps {
  headers: string[]
  emailIndex: number | null
  statusIndex: number | null
  onEmail: (index: number | null) => void
  onStatus: (index: number | null) => void
}

/** Two selects so the organiser can name the columns when headers were not recognised. */
function ColumnPicker({ headers, emailIndex, statusIndex, onEmail, onStatus }: ColumnPickerProps) {
  const options = [{ value: "", label: "Choose" }, ...headers.map((header, index) => ({ value: String(index), label: header || `(column ${index + 1})` }))]
  const toIndex = (value: string) => (value === "" ? null : Number(value))
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Select label="Email column" options={options} value={emailIndex ?? ""} onChange={(e) => onEmail(toIndex(e.target.value))} />
      <Select label="Status column" options={options} value={statusIndex ?? ""} onChange={(e) => onStatus(toIndex(e.target.value))} />
    </div>
  )
}
