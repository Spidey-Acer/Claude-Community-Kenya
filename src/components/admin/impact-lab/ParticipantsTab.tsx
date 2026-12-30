"use client"

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { formatForCohort } from "@/lib/impact-lab/event-format"
import { Loader2, Plus, Trash2, Upload, Download, Pencil, Save, X, Mail } from "lucide-react"
import { apiGet, apiSend } from "./api"
import { ShowMore, useSteps } from "./ShowMore"
import { isLumaExport, mapLumaRows } from "@/lib/impact-lab/luma"
import type { ParticipantRow } from "./types"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { findAtDoor } from "./checkinSearch"
import { onboardingBody, onboardingConfirmation, type EmailGroup } from "./onboardingMail"

const EXPERIENCE = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const

/** Mirrors src/lib/impact-lab/tracks.ts's `Track` for the admin edit form's select. */
interface Track {
  key: string
  label: string
}

const title = (v: string) => v.charAt(0) + v.slice(1).toLowerCase()

const GROUP_LABEL: Record<EmailGroup, string> = { all: "All", first: "1st half", second: "2nd half" }

interface NotifyResult {
  sent: number
  failed: number
  recipients: number
  group: EmailGroup
  cohortSize: number
}

/** Response shape from POST /api/admin/impact-lab/participants/import. */
interface ImportResult {
  created: number
  updated: number
  unchanged: number
  failed: number
  droppedCount: number
  finalRunExists: boolean
  warning?: string
}

/** Quote-aware CSV parser — good enough for Luma / Google Form exports. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++ } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ",") { row.push(field); field = "" }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = "" }
    else if (c !== "\r") field += c
  }
  if (field.length || row.length) { row.push(field); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim() !== ""))
}

const splitMulti = (v: string): string[] =>
  v.split(/[;,]/).map((s) => s.trim()).filter(Boolean)
const parseBool = (v: string): boolean => /^(true|yes|1|y)$/i.test(v.trim())

interface ParticipantsTabProps {
  cohort: string
}

const EMPTY_FORM = {
  fullName: "",
  email: "",
  primaryRole: "",
  experienceLevel: "BEGINNER" as (typeof EXPERIENCE)[number],
  technicalSkills: "",
  interests: "",
  availability: "",
  preferredTeammates: "",
  blockedTeammates: "",
  consentToMatch: true,
  consentToShareContact: false,
}

/** Editable subset of a participant, mirrored as comma/semicolon-joined strings for text inputs. */
interface EditFormState {
  fullName: string
  email: string
  phone: string
  institution: string
  experienceLevel: (typeof EXPERIENCE)[number]
  primaryRole: string
  technicalSkills: string
  interests: string
  availability: string
  preferredTeammates: string
  projectIdeas: string
  consentToMatch: boolean
  consentToShareContact: boolean
}

function toEditForm(p: ParticipantRow): EditFormState {
  return {
    fullName: p.fullName,
    email: p.email,
    phone: p.phone ?? "",
    institution: p.institution ?? "",
    experienceLevel: p.experienceLevel,
    primaryRole: p.primaryRole,
    technicalSkills: p.technicalSkills.join(", "),
    interests: p.interests.join(", "),
    availability: p.availability.join(", "),
    preferredTeammates: p.preferredTeammates.join(", "),
    projectIdeas: p.projectIdeas ?? "",
    consentToMatch: p.consentToMatch,
    consentToShareContact: p.consentToShareContact,
  }
}

export function ParticipantsTab({ cohort }: ParticipantsTabProps) {
  const [participants, setParticipants] = useState<ParticipantRow[]>([])
  const [loading, setLoading] = useState(true)
  /** The cohort whose people are on screen; null until a load has succeeded. */
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [importMsg, setImportMsg] = useState<string | null>(null)
  const [dropMissing, setDropMissing] = useState(false)
  const [pendingImport, setPendingImport] = useState<{
    file: File
    toDrop: { fullName: string; email: string }[]
  } | null>(null)
  const [search, setSearch] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<EditFormState | null>(null)
  const [notifying, setNotifying] = useState<EmailGroup | null>(null)
  const [notifyResult, setNotifyResult] = useState<NotifyResult | null>(null)
  const [eventTracks, setEventTracks] = useState<Track[]>([])
  const [eventName, setEventName] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [removing, setRemoving] = useState<ParticipantRow | null>(null)
  const [emailing, setEmailing] = useState<EmailGroup | null>(null)

  // The event's declared tracks, so the edit form can offer a select instead
  // of free-text interests — same source EventsTab's editor writes to.
  useEffect(() => {
    let active = true
    apiGet<{ events: { cohort: string; name?: string; tracks?: Track[] }[] }>("/api/admin/impact-lab/events")
      .then((data) => {
        if (!active) return
        const event = data.events.find((e) => e.cohort === cohort)
        setEventTracks(event?.tracks ?? [])
        setEventName(event?.name ?? null)
      })
      .catch(() => {
        if (active) setEventTracks([])
      })
    return () => {
      active = false
    }
  }, [cohort])

  const load = useCallback(async () => {
    setLoading(true)
    setLoadedFor(null)
    try {
      setParticipants(await apiGet<ParticipantRow[]>(`/api/admin/impact-lab/participants?cohort=${cohort}`))
      setLoadedFor(cohort)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => { void load() }, [load])

  async function addParticipant() {
    setBusy(true)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/participants?cohort=${cohort}`, "POST", {
        fullName: form.fullName,
        email: form.email,
        primaryRole: form.primaryRole,
        experienceLevel: form.experienceLevel,
        technicalSkills: splitMulti(form.technicalSkills),
        interests: splitMulti(form.interests),
        availability: splitMulti(form.availability),
        preferredTeammates: splitMulti(form.preferredTeammates),
        blockedTeammates: splitMulti(form.blockedTeammates),
        consentToMatch: form.consentToMatch,
        consentToShareContact: form.consentToShareContact,
      })
      setForm(EMPTY_FORM)
      setShowForm(false)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add")
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: string) {
    setBusy(true)
    try {
      await apiSend(`/api/admin/impact-lab/participants/${id}`, "DELETE")
      if (editingId === id) { setEditingId(null); setEditForm(null) }
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete")
    } finally {
      setBusy(false)
    }
  }

  function startEdit(p: ParticipantRow) {
    setError(null)
    setEditingId(p.id)
    setEditForm(toEditForm(p))
  }

  function cancelEdit() {
    setEditingId(null)
    setEditForm(null)
  }

  async function saveEdit() {
    if (!editingId || !editForm) return
    setBusy(true)
    setError(null)
    try {
      const updated = await apiSend<ParticipantRow>(`/api/admin/impact-lab/participants/${editingId}`, "PATCH", {
        fullName: editForm.fullName,
        email: editForm.email,
        phone: editForm.phone || null,
        institution: editForm.institution || null,
        experienceLevel: editForm.experienceLevel,
        primaryRole: editForm.primaryRole,
        technicalSkills: splitMulti(editForm.technicalSkills),
        interests: splitMulti(editForm.interests),
        availability: splitMulti(editForm.availability),
        preferredTeammates: splitMulti(editForm.preferredTeammates),
        projectIdeas: editForm.projectIdeas || null,
        consentToMatch: editForm.consentToMatch,
        consentToShareContact: editForm.consentToShareContact,
      })
      setParticipants((prev) => prev.map((row) => (row.id === updated.id ? updated : row)))
      cancelEdit()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update")
    } finally {
      setBusy(false)
    }
  }

  async function sendOnboardingEmails(group: EmailGroup) {
    setEmailing(null)
    setNotifying(group)
    setError(null)
    setNotifyResult(null)
    try {
      const result = await apiSend<NotifyResult>(
        "/api/admin/impact-lab/notify",
        "POST",
        onboardingBody(cohort, group)
      )
      setNotifyResult(result)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send emails")
    } finally {
      setNotifying(null)
    }
  }

  /** Parses a CSV into import-ready drafts, detecting Luma vs Export format. */
  async function parseImportFile(file: File): Promise<{
    drafts: Record<string, unknown>[]
    summarize: (result: ImportResult) => string
  }> {
    // Luma exports lead with a UTF-8 BOM; strip it or the first header
    // ("guest_id") never matches and format detection silently fails.
    const rows = parseCsv((await file.text()).replace(/^\uFEFF/, ""))
    if (rows.length < 2) throw new Error("CSV has no data rows")

    if (isLumaExport(rows[0])) {
      const luma = mapLumaRows(rows[0], rows.slice(1))
      if (luma.drafts.length === 0) {
        throw new Error("No approved guests with an email found in this Luma export")
      }
      return {
        drafts: luma.drafts,
        // "left as-is" is the reassuring half of a re-import: it is the count
        // of people whose own profile answers the guest list did not touch.
        summarize: (result) =>
          `Luma export: ${result.created} added, ${result.updated} filled in,` +
          ` ${result.unchanged} left as-is, ${result.failed} skipped` +
          ` · ${luma.notApproved} not approved ignored` +
          (luma.missingEmail ? ` · ${luma.missingEmail} approved without email skipped` : "") +
          (luma.teammates.rowsWithTeam
            ? ` · ${luma.teammates.resolved} teammate names matched, ${luma.teammates.unresolved.length} unmatched`
            : "") +
          (luma.consoleOrg.personalOnly + luma.consoleOrg.notYet
            ? ` · ${luma.consoleOrg.personalOnly + luma.consoleOrg.notYet} need a Console org at the desk`
            : ""),
      }
    }

    const headers = rows[0].map((h) => h.trim().toLowerCase())
    // Accept a few common header spellings so a raw Luma/Google Forms export
    // doesn't silently import zero rows.
    const ALIASES: Record<string, string[]> = {
      fullname: ["fullname", "full name", "name"],
      email: ["email", "e-mail", "email address"],
    }
    const idx = (name: string) => {
      const candidates = ALIASES[name.toLowerCase()] ?? [name.toLowerCase()]
      for (const c of candidates) {
        const i = headers.indexOf(c)
        if (i >= 0) return i
      }
      return -1
    }
    const drafts = rows.slice(1).map((r) => {
      const get = (name: string) => (idx(name) >= 0 ? r[idx(name)] ?? "" : "")
      return {
        fullName: get("fullName"),
        email: get("email"),
        phone: get("phone") || null,
        institution: get("institution") || null,
        experienceLevel: (get("experienceLevel").toUpperCase() || "BEGINNER"),
        primaryRole: get("primaryRole"),
        secondaryRoles: splitMulti(get("secondaryRoles")),
        technicalSkills: splitMulti(get("technicalSkills")),
        interests: splitMulti(get("interests")),
        availability: splitMulti(get("availability")),
        preferredTeammates: splitMulti(get("preferredTeammates")),
        blockedTeammates: splitMulti(get("blockedTeammates")),
        consentToMatch: parseBool(get("consentToMatch")),
        consentToShareContact: parseBool(get("consentToShareContact")),
      }
    })
    return {
      drafts,
      summarize: (result) => `${result.created} added, ${result.updated} updated, ${result.failed} skipped.`,
    }
  }

  /** Posts parsed drafts to the import API and reflects the outcome in the UI. */
  async function submitImport(
    drafts: Record<string, unknown>[],
    summarize: (result: ImportResult) => string,
    dropMissingFlag: boolean
  ) {
    setBusy(true)
    setImportMsg(null)
    try {
      const result = await apiSend<ImportResult>("/api/admin/impact-lab/participants/import", "POST", {
        cohort,
        participants: drafts,
        dropMissing: dropMissingFlag,
      })
      let msg = summarize(result)
      if (result.droppedCount > 0) msg += ` · ${result.droppedCount} removed`
      setImportMsg(msg)
      if (result.warning) setError(result.warning)
      await load()
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : "Import failed")
    } finally {
      setBusy(false)
      setPendingImport(null)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setImportMsg(null)
    setError(null)
    try {
      const { drafts, summarize } = await parseImportFile(file)

      if (dropMissing) {
        // Who would go is worked out from the list: without it, nobody may be removed.
        if (loadedFor !== cohort) {
          setImportMsg("The people list has not loaded, so nobody can be removed. Import again once it shows.")
          if (fileRef.current) fileRef.current.value = ""
          return
        }
        const fileEmails = new Set(
          drafts
            .map((d) => (typeof d.email === "string" ? d.email.trim().toLowerCase() : ""))
            .filter(Boolean)
        )
        const toDrop = participants.filter(
          (p) => !p.checkedInAt && !fileEmails.has(p.email.trim().toLowerCase())
        )
        setPendingImport({ file, toDrop: toDrop.map((p) => ({ fullName: p.fullName, email: p.email })) })
        return
      }

      await submitImport(drafts, summarize, dropMissing)
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : "Import failed")
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  async function confirmPendingImport() {
    if (!pendingImport) return
    const { drafts, summarize } = await parseImportFile(pendingImport.file)
    await submitImport(drafts, summarize, true)
  }

  function cancelPendingImport() {
    setPendingImport(null)
    if (fileRef.current) fileRef.current.value = ""
  }

  const consenting = participants.filter((p) => p.consentToMatch).length

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return participants
    const direct = new Set(findAtDoor(participants, search, "all").map((p) => p.id))
    return participants.filter((p) => direct.has(p.id) || p.interests.some((i) => i.toLowerCase().includes(q)))
  }, [participants, search])

  const steps = useSteps(filteredParticipants, search)

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--adm-text-2)]">
        {participants.length} participants · {consenting} consenting
      </p>
      <input
        className="adm-input"
        type="search"
        data-page-search
        aria-label="Search participants"
        placeholder="Name, email, institution or track"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="adm-btn-group">
          <button type="button" className="adm-btn" data-variant="primary" aria-expanded={showForm} onClick={() => setShowForm((s) => !s)}>
            <Plus className="h-4 w-4" /> Add person
          </button>
          <button type="button" className="adm-btn" onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4" /> Import CSV
          </button>
          <a className="adm-btn" href={`/api/admin/impact-lab/participants/export?cohort=${cohort}`}>
            <Download className="h-4 w-4" /> Export
          </a>
        </div>
        <Check label="Remove people not in the imported file" checked={dropMissing} onChange={setDropMissing} />
        <input ref={fileRef} type="file" accept=".csv" onChange={onFile} className="hidden" />
      </div>
      {formatForCohort(cohort).shortEntry ? (
        <p className="text-sm text-[var(--adm-muted)]">Solo event: guests need no account. Entries go in on /enter on the night.</p>
      ) : (
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Email signup instructions">
        <span className="text-sm text-[var(--adm-muted)]">Email signup instructions to</span>
        {(["all", "first", "second"] as const).map((group) => (
          <button
            key={group}
            type="button"
            className="adm-btn"
            onClick={() => setEmailing(group)}
            disabled={notifying !== null || participants.length === 0}
          >
            {notifying === group ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            {GROUP_LABEL[group]}
          </button>
        ))}
      </div>
      )}

      <p className="text-[13px] font-mono text-[var(--adm-muted)]">
        Import accepts a raw Luma guest export (only approved guests are pulled;
        waitlist/declined ignored) or the Export format (fullName, email,
        primaryRole, …); multi-value cells split on ; or ,.
      </p>
      {pendingImport && (
        <div className="p-3 bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] border border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] rounded text-[13px] font-mono text-[var(--adm-wait)] space-y-2">
          <p>
            {pendingImport.toDrop.length} participant{pendingImport.toDrop.length === 1 ? "" : "s"} not in
            this file will be removed:
          </p>
          <ul className="max-h-32 overflow-y-auto list-disc pl-4 text-[var(--adm-text-2)]">
            {pendingImport.toDrop.map((p) => (
              <li key={p.email}>{p.fullName} ({p.email})</li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <button
              onClick={confirmPendingImport}
              disabled={busy}
              className="adm-btn"
            >
              Confirm import and remove {pendingImport.toDrop.length}
            </button>
            <button
              onClick={cancelPendingImport}
              disabled={busy}
              className="adm-btn"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {importMsg && (
        <div className="p-2 bg-[color-mix(in_srgb,var(--adm-info)_10%,transparent)] border border-[color-mix(in_srgb,var(--adm-info)_30%,transparent)] rounded text-[13px] font-mono text-[var(--adm-info)]">{importMsg}</div>
      )}
      {notifyResult && (
        <div role="status" className="p-2 bg-[color-mix(in_srgb,var(--adm-go)_10%,transparent)] border border-[color-mix(in_srgb,var(--adm-go)_30%,transparent)] rounded text-[13px] font-mono text-[var(--adm-go)] flex items-center justify-between gap-2">
          <span>
            {GROUP_LABEL[notifyResult.group]}: sent {notifyResult.sent} of {notifyResult.recipients} emails
            {notifyResult.failed > 0 && <span className="text-[var(--adm-fail)]">, {notifyResult.failed} failed</span>}
          </span>
          <button onClick={() => setNotifyResult(null)} aria-label="Dismiss notification status" className="text-[var(--adm-go)] hover:text-[var(--adm-go)]">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
      {error && (
        <div className="p-2 bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] rounded text-[13px] font-mono text-[var(--adm-fail)]">{error}</div>
      )}

      {showForm && (
        <div className="lab-form rounded border border-[var(--adm-line)] bg-[var(--adm-l1)] p-3">
          <Input label="Full name" value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
          <Input label="Email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
          <Input label="Primary role" value={form.primaryRole} onChange={(v) => setForm({ ...form, primaryRole: v })} />
          <Choice
            label="Experience"
            value={form.experienceLevel}
            options={EXPERIENCE.map((l) => [l, title(l)])}
            onChange={(v) => setForm({ ...form, experienceLevel: v as (typeof EXPERIENCE)[number] })}
          />
          <Input label="Skills (; or ,)" value={form.technicalSkills} onChange={(v) => setForm({ ...form, technicalSkills: v })} />
          <Input label="Interests (; or ,)" value={form.interests} onChange={(v) => setForm({ ...form, interests: v })} />
          <Input label="Availability (; or ,)" value={form.availability} onChange={(v) => setForm({ ...form, availability: v })} />
          <Input label="Preferred teammates (emails)" value={form.preferredTeammates} onChange={(v) => setForm({ ...form, preferredTeammates: v })} />
          <div className="lab-wide flex flex-wrap items-center gap-3">
            <Check label="Consent to match" checked={form.consentToMatch} onChange={(v) => setForm({ ...form, consentToMatch: v })} />
            <Check label="Consent to share contact" checked={form.consentToShareContact} onChange={(v) => setForm({ ...form, consentToShareContact: v })} />
            <button
              type="button"
              className="adm-btn ml-auto"
              data-variant="primary"
              onClick={addParticipant}
              disabled={busy || !form.fullName || !form.email || !form.primaryRole}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Save
            </button>
          </div>
        </div>
      )}

      <div className="rounded border border-[var(--adm-line)] bg-[var(--adm-l1)]">
        {loading ? (
          <div className="p-8 text-center" role="status" aria-label="Loading">
            <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
          </div>
        ) : error && participants.length === 0 ? (
          <EmptyState kind="failed" message={error} onRetry={() => void load()} />
        ) : participants.length === 0 ? (
          <EmptyState message="No participants yet. Add one, or import the guest list." />
        ) : filteredParticipants.length === 0 ? (
          <EmptyState kind="nomatch" message="Nobody matches that search." />
        ) : (
          <ul>
            {steps.visible.map((p) => (
              <Fragment key={p.id}>
                <li className="lab-door">
                  <div>
                    <strong>{p.fullName}</strong>
                    <small>{p.email}</small>
                    <small>
                      {[p.primaryRole, title(p.experienceLevel), p.interests[0], p.technicalSkills.join(", "),
                        p.preferredTeammates.length ? `asked for ${p.preferredTeammates.length} teammates` : ""]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                    {!p.consentToMatch && <small style={{ color: "var(--adm-fail)" }}>No consent, left out of matching</small>}
                  </div>
                  <button
                    type="button"
                    className="adm-btn"
                    data-icon
                    onClick={() => (editingId === p.id ? cancelEdit() : startEdit(p))}
                    disabled={busy}
                    aria-label={editingId === p.id ? `Cancel editing ${p.fullName}` : `Edit ${p.fullName}`}
                    aria-expanded={editingId === p.id}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="adm-btn"
                    data-variant="danger"
                    data-icon
                    onClick={() => setRemoving(p)}
                    disabled={busy}
                    aria-label={`Delete ${p.fullName}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
                {editingId === p.id && editForm && (
                  <li className="lab-form border-b border-[var(--adm-line)] p-3">
                    <Input label="Full name" value={editForm.fullName} onChange={(v) => setEditForm({ ...editForm, fullName: v })} />
                    <Input label="Email" value={editForm.email} onChange={(v) => setEditForm({ ...editForm, email: v })} />
                    <Input label="Phone" value={editForm.phone} onChange={(v) => setEditForm({ ...editForm, phone: v })} />
                    <Input label="Institution" value={editForm.institution} onChange={(v) => setEditForm({ ...editForm, institution: v })} />
                    <Input label="Primary role" value={editForm.primaryRole} onChange={(v) => setEditForm({ ...editForm, primaryRole: v })} />
                    <Choice
                      label="Experience"
                      value={editForm.experienceLevel}
                      options={EXPERIENCE.map((l) => [l, title(l)])}
                      onChange={(v) => setEditForm({ ...editForm, experienceLevel: v as (typeof EXPERIENCE)[number] })}
                    />
                    <Input label="Skills (; or ,)" value={editForm.technicalSkills} onChange={(v) => setEditForm({ ...editForm, technicalSkills: v })} />
                    {eventTracks.length > 0 ? (
                      <Choice
                        label="Track"
                        value={eventTracks.some((t) => t.key === editForm.interests) ? editForm.interests : ""}
                        options={[["", "Not chosen"], ...eventTracks.map((t) => [t.key, t.label])]}
                        onChange={(v) => setEditForm({ ...editForm, interests: v })}
                      />
                    ) : (
                      <Input label="Interests (; or ,)" value={editForm.interests} onChange={(v) => setEditForm({ ...editForm, interests: v })} />
                    )}
                    <Input label="Availability (; or ,)" value={editForm.availability} onChange={(v) => setEditForm({ ...editForm, availability: v })} />
                    <Input label="Preferred teammates (emails)" value={editForm.preferredTeammates} onChange={(v) => setEditForm({ ...editForm, preferredTeammates: v })} />
                    <div className="lab-wide">
                      <Textarea label="Project ideas" value={editForm.projectIdeas} onChange={(v) => setEditForm({ ...editForm, projectIdeas: v })} />
                    </div>
                    <div className="lab-wide flex flex-wrap items-center gap-3">
                      <Check label="Consent to match" checked={editForm.consentToMatch} onChange={(v) => setEditForm({ ...editForm, consentToMatch: v })} />
                      <Check label="Consent to share contact" checked={editForm.consentToShareContact} onChange={(v) => setEditForm({ ...editForm, consentToShareContact: v })} />
                      <span className="ml-auto flex gap-2">
                        <button type="button" className="adm-btn" onClick={cancelEdit} disabled={busy}>
                          <X className="h-4 w-4" /> Cancel
                        </button>
                        <button
                          type="button"
                          className="adm-btn"
                          data-variant="primary"
                          onClick={saveEdit}
                          disabled={busy || !editForm.fullName || !editForm.email || !editForm.primaryRole}
                        >
                          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
                        </button>
                      </span>
                    </div>
                  </li>
                )}
              </Fragment>
            ))}
          </ul>
        )}
      </div>

      <ShowMore {...steps} />

      <ConfirmDialog
        open={removing !== null}
        danger
        busy={busy}
        title="Delete this participant?"
        description={`${removing?.fullName ?? ""} is removed from ${cohort}. This cannot be undone.`}
        confirmLabel="Delete"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) void remove(removing.id)
          setRemoving(null)
        }}
      />
      <ConfirmDialog
        open={emailing !== null}
        title="Send real email?"
        description={emailing ? onboardingConfirmation(cohort, eventName, emailing, participants.length) : ""}
        confirmLabel="Send email"
        onCancel={() => setEmailing(null)}
        onConfirm={() => emailing && void sendOnboardingEmails(emailing)}
      />
    </div>
  )
}

function Choice({ label, value, options, onChange }: { label: string; value: string; options: string[][]; onChange: (v: string) => void }) {
  return (
    <label className="adm-field">
      <span className="text-[13px] font-mono text-[var(--adm-text-2)]">{label}</span>
      <select className="adm-input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  )
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="adm-field">
      <span className="text-[13px] font-mono text-[var(--adm-text-2)]">{label}</span>
      <input className="adm-input" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

function Textarea({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="adm-field">
      <span className="text-[13px] font-mono text-[var(--adm-text-2)]">{label}</span>
      <textarea className="adm-input" rows={3} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-[var(--adm-text-2)]">
      <input type="checkbox" className="h-4 w-4 accent-[var(--adm-go)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}
