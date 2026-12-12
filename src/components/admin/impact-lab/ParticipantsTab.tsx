"use client"

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Loader2, Plus, Trash2, Upload, Download, Pencil, Search, Save, X, Mail } from "lucide-react"
import { apiGet, apiSend } from "./api"
import { isLumaExport, mapLumaRows } from "@/lib/impact-lab/teams/luma"
import type { ParticipantRow } from "./types"
import { UsSelect } from "@/components/uistacks/UsSelect";

const EXPERIENCE = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const

/** Mirrors src/lib/impact-lab/tracks.ts's `Track` for the admin edit form's select. */
interface Track {
  key: string
  label: string
}

// Token classes, not hex: the warm palette comes from `.persona-pro` and a
// literal colour here is the one thing it cannot restyle.
const LEVEL_CLASS: Record<string, string> = {
  BEGINNER: "text-text-dim border-border-default",
  INTERMEDIATE: "text-cyan border-cyan/25",
  ADVANCED: "text-green-primary border-green-primary/25",
}

const TRACK_CLASS = "text-amber border-amber/25"
const TEAMMATES_CLASS = "text-cyan border-cyan/25"

/** Which slice of the cohort a notify blast targets — see /api/admin/impact-lab/notify. */
type EmailGroup = "all" | "first" | "second"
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
  /** Rows whose email repeated an earlier row in the same file (last one won). */
  duplicateCount: number
  duplicates: { row: number; email: string; firstRow: number }[]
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
  const fileRef = useRef<HTMLInputElement>(null)

  // The event's declared tracks, so the edit form can offer a select instead
  // of free-text interests — same source EventsTab's editor writes to.
  useEffect(() => {
    let active = true
    apiGet<{ events: { cohort: string; tracks?: Track[] }[] }>("/api/admin/impact-lab/events")
      .then((data) => {
        if (!active) return
        setEventTracks(data.events.find((e) => e.cohort === cohort)?.tracks ?? [])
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
    try {
      setParticipants(await apiGet<ParticipantRow[]>(`/api/admin/impact-lab/participants?cohort=${cohort}`))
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
    const n = participants.length
    const firstHalf = Math.ceil(n / 2)
    const secondHalf = n - firstHalf
    const confirmText =
      group === "all"
        ? `Email account-setup instructions to all ${n} participants? This sends real email.`
        : group === "first"
        ? `Email account-setup instructions to the first half (~${firstHalf} of ${n} participants)? This sends real email.`
        : `Email account-setup instructions to the second half (~${secondHalf} of ${n} participants)? This sends real email.`
    if (!window.confirm(confirmText)) return
    setNotifying(group)
    setError(null)
    setNotifyResult(null)
    try {
      const result = await apiSend<NotifyResult>(
        "/api/admin/impact-lab/notify",
        "POST",
        { type: "onboarding", group }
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
      if (result.duplicateCount > 0) {
        const rows = result.duplicates.map((d) => d.row).join(", ")
        msg += ` · ${result.duplicateCount} duplicate email${result.duplicateCount === 1 ? "" : "s"} in the file merged (row${result.duplicateCount === 1 ? "" : "s"} ${rows})`
      }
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
        const fileEmails = new Set(
          drafts
            .map((d) => (typeof d.email === "string" ? d.email.trim().toLowerCase() : ""))
            .filter(Boolean)
        )
        const toDrop = participants.filter(
          (p) => !p.checkedInAt && !fileEmails.has(p.email.trim().toLowerCase())
        )
        if (toDrop.length > 0) {
          setPendingImport({ file, toDrop: toDrop.map((p) => ({ fullName: p.fullName, email: p.email })) })
          return
        }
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
    return participants.filter((p) =>
      p.fullName.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      (p.institution ?? "").toLowerCase().includes(q) ||
      p.interests.some((i) => i.toLowerCase().includes(q))
    )
  }, [participants, search])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-body text-text-faint">
          {participants.length} participants · {consenting} consenting
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-text-faint pointer-events-none" />
            <label htmlFor="participant-search" className="sr-only">Search participants</label>
            <input
              id="participant-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, institution, track…"
              className="pl-7 pr-2 py-1.5 w-56 bg-bg-card border border-border-default rounded text-[11px] font-body text-text-primary placeholder:text-text-faint focus:outline-none focus:border-green-primary/40"
            />
          </div>
          <button
            onClick={() => setShowForm((s) => !s)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-primary/10 hover:bg-green-primary/20 border border-green-primary/30 rounded text-[11px] font-body text-green-primary transition-all"
          >
            <Plus className="w-3 h-3" /> Add
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-elevated hover:bg-bg-elevated border border-border-default rounded text-[11px] font-body text-text-dim transition-all"
          >
            <Upload className="w-3 h-3" /> Import CSV
          </button>
          <label className="flex items-center gap-1.5 px-2 text-[10px] font-body text-text-dim cursor-pointer">
            <input
              type="checkbox"
              checked={dropMissing}
              onChange={(e) => setDropMissing(e.target.checked)}
              className="accent-green-primary"
            />
            Remove people not in this file (cancellations)
          </label>
          <a
            href={`/api/admin/impact-lab/participants/export?cohort=${cohort}`}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-elevated hover:bg-bg-elevated border border-border-default rounded text-[11px] font-body text-text-dim transition-all"
          >
            <Download className="w-3 h-3" /> Export
          </a>
          <div className="flex items-center rounded border border-border-default overflow-hidden">
            <button
              onClick={() => sendOnboardingEmails("all")}
              disabled={notifying !== null || participants.length === 0}
              aria-label="Email signup instructions to all participants"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-elevated hover:bg-bg-elevated border-r border-border-default text-[11px] font-body text-text-dim transition-all disabled:opacity-40"
            >
              {notifying === "all" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Mail className="w-3 h-3" />} Email signup instructions
            </button>
            <button
              onClick={() => sendOnboardingEmails("first")}
              disabled={notifying !== null || participants.length === 0}
              aria-label="Email signup instructions to the first half"
              className="px-2.5 py-1.5 bg-bg-elevated hover:bg-bg-elevated border-r border-border-default text-[10px] font-body text-text-dim transition-all disabled:opacity-40"
            >
              {notifying === "first" ? <Loader2 className="w-3 h-3 animate-spin mx-auto" /> : "1st half"}
            </button>
            <button
              onClick={() => sendOnboardingEmails("second")}
              disabled={notifying !== null || participants.length === 0}
              aria-label="Email signup instructions to the second half"
              className="px-2.5 py-1.5 bg-bg-elevated hover:bg-bg-elevated text-[10px] font-body text-text-dim transition-all disabled:opacity-40"
            >
              {notifying === "second" ? <Loader2 className="w-3 h-3 animate-spin mx-auto" /> : "2nd half"}
            </button>
          </div>
          <input ref={fileRef} type="file" accept=".csv" onChange={onFile} className="hidden" />
        </div>
      </div>

      <p className="text-[10px] font-body text-text-faint">
        Import accepts a raw Luma guest export (only approved guests are pulled;
        waitlist/declined ignored) or the Export format (fullName, email,
        primaryRole, …); multi-value cells split on ; or ,.
      </p>
      {pendingImport && (
        <div className="p-3 bg-amber/10 border border-amber/30 rounded text-[11px] font-body text-amber space-y-2">
          <p>
            {pendingImport.toDrop.length} participant{pendingImport.toDrop.length === 1 ? "" : "s"} not in
            this file will be removed:
          </p>
          <ul className="max-h-32 overflow-y-auto list-disc pl-4 text-text-dim">
            {pendingImport.toDrop.map((p) => (
              <li key={p.email}>{p.fullName} ({p.email})</li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <button
              onClick={confirmPendingImport}
              disabled={busy}
              className="px-3 py-1.5 bg-amber/10 hover:bg-amber/20 border border-amber/30 rounded text-[11px] font-body text-amber disabled:opacity-40"
            >
              Confirm import and remove {pendingImport.toDrop.length}
            </button>
            <button
              onClick={cancelPendingImport}
              disabled={busy}
              className="px-3 py-1.5 bg-bg-elevated hover:bg-bg-elevated border border-border-default rounded text-[11px] font-body text-text-dim disabled:opacity-40"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {importMsg && (
        <div className="p-2 bg-cyan/10 border border-cyan/30 rounded text-[11px] font-body text-cyan">{importMsg}</div>
      )}
      {notifyResult && (
        <div role="status" className="p-2 bg-green-primary/10 border border-green-primary/30 rounded text-[11px] font-body text-green-primary flex items-center justify-between gap-2">
          <span>
            {GROUP_LABEL[notifyResult.group]}: sent {notifyResult.sent} of {notifyResult.recipients} emails
            {notifyResult.failed > 0 && <span className="text-red">, {notifyResult.failed} failed</span>}
          </span>
          <button onClick={() => setNotifyResult(null)} aria-label="Dismiss notification status" className="text-green-primary/60 hover:text-green-primary">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
      {error && (
        <div className="p-2 bg-red/10 border border-red/30 rounded text-[11px] font-body text-red">{error}</div>
      )}

      {showForm && (
        <div className="p-4 bg-bg-secondary border border-border-default rounded-lg grid grid-cols-2 gap-3">
          <Input label="Full name" value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
          <Input label="Email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
          <Input label="Primary role" value={form.primaryRole} onChange={(v) => setForm({ ...form, primaryRole: v })} />
          <div>
            <label className="block text-[10px] font-body text-text-faint mb-1 uppercase">Experience</label>
            <UsSelect
              value={form.experienceLevel}
              onChange={(e) => setForm({ ...form, experienceLevel: e.target.value as (typeof EXPERIENCE)[number] })}
              className="w-full bg-bg-card border border-border-default rounded px-2 py-1.5 text-xs font-body text-text-primary"
            >
              {EXPERIENCE.map((l) => <option key={l} value={l}>{l}</option>)}
            </UsSelect>
          </div>
          <Input label="Skills (; or ,)" value={form.technicalSkills} onChange={(v) => setForm({ ...form, technicalSkills: v })} />
          <Input label="Interests (; or ,)" value={form.interests} onChange={(v) => setForm({ ...form, interests: v })} />
          <Input label="Availability (; or ,)" value={form.availability} onChange={(v) => setForm({ ...form, availability: v })} />
          <Input label="Preferred teammates (emails)" value={form.preferredTeammates} onChange={(v) => setForm({ ...form, preferredTeammates: v })} />
          <div className="col-span-2 flex items-center gap-4">
            <Check label="Consent to match" checked={form.consentToMatch} onChange={(v) => setForm({ ...form, consentToMatch: v })} />
            <Check label="Consent to share contact" checked={form.consentToShareContact} onChange={(v) => setForm({ ...form, consentToShareContact: v })} />
            <button
              onClick={addParticipant}
              disabled={busy || !form.fullName || !form.email || !form.primaryRole}
              className="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-green-primary/10 hover:bg-green-primary/20 border border-green-primary/30 rounded text-[11px] font-body text-green-primary disabled:opacity-40"
            >
              {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />} Save
            </button>
          </div>
        </div>
      )}

      <div className="bg-bg-secondary border border-border-default rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center"><Loader2 className="w-5 h-5 animate-spin text-text-faint mx-auto" /></div>
        ) : participants.length === 0 ? (
          <div className="p-8 text-center text-sm font-body text-text-faint">No participants yet — add or import.</div>
        ) : filteredParticipants.length === 0 ? (
          <div className="p-8 text-center text-sm font-body text-text-faint">No participants match &quot;{search}&quot;.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border-default">
                  {["Name", "Role", "Level", "Track", "Skills", "Teammates", "Consent", ""].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {filteredParticipants.map((p) => (
                  <Fragment key={p.id}>
                    <tr className="hover:bg-bg-card">
                      <td className="px-4 py-3">
                        <div className="text-sm font-body text-text-primary">{p.fullName}</div>
                        <div className="text-[11px] font-body text-text-faint">{p.email}</div>
                      </td>
                      <td className="px-4 py-3 text-[11px] font-body text-text-dim">{p.primaryRole}</td>
                      <td className="px-4 py-3">
                        <span className={`text-[10px] font-body px-2 py-0.5 rounded border ${LEVEL_CLASS[p.experienceLevel] ?? LEVEL_CLASS.BEGINNER}`}>{p.experienceLevel}</span>
                      </td>
                      <td className="px-4 py-3">
                        {p.interests[0] ? (
                          <span className={`text-[10px] font-body px-2 py-0.5 rounded border ${TRACK_CLASS}`}>{p.interests[0]}</span>
                        ) : (
                          <span className="text-[11px] font-body text-text-faint">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[11px] font-body text-text-dim max-w-xs truncate">{p.technicalSkills.join(", ")}</td>
                      <td className="px-4 py-3">
                        {p.preferredTeammates.length > 0 ? (
                          <span className={`text-[10px] font-body px-2 py-0.5 rounded border ${TEAMMATES_CLASS}`}>+{p.preferredTeammates.length} teammates</span>
                        ) : (
                          <span className="text-[11px] font-body text-text-faint">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[11px] font-body">
                        <div className="flex flex-col gap-0.5">
                          <span className={p.consentToMatch ? "text-green-primary" : "text-red"}>{p.consentToMatch ? "yes" : "no"}</span>
                          {!p.consentToMatch && (
                            <span className="text-[9px] font-body text-red/60 italic">excluded from matching</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2.5">
                          <button
                            onClick={() => (editingId === p.id ? cancelEdit() : startEdit(p))}
                            disabled={busy}
                            aria-label={editingId === p.id ? `Cancel editing ${p.fullName}` : `Edit ${p.fullName}`}
                            aria-expanded={editingId === p.id}
                            className="text-cyan/70 hover:text-cyan disabled:opacity-40"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => remove(p.id)}
                            disabled={busy}
                            aria-label={`Delete ${p.fullName}`}
                            className="text-red/70 hover:text-red disabled:opacity-40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {editingId === p.id && editForm && (
                      <tr className="bg-bg-primary">
                        <td colSpan={8} className="px-4 py-4">
                          <div className="grid grid-cols-2 gap-3">
                            <Input label="Full name" value={editForm.fullName} onChange={(v) => setEditForm({ ...editForm, fullName: v })} />
                            <Input label="Email" value={editForm.email} onChange={(v) => setEditForm({ ...editForm, email: v })} />
                            <Input label="Phone" value={editForm.phone} onChange={(v) => setEditForm({ ...editForm, phone: v })} />
                            <Input label="Institution" value={editForm.institution} onChange={(v) => setEditForm({ ...editForm, institution: v })} />
                            <Input label="Primary role" value={editForm.primaryRole} onChange={(v) => setEditForm({ ...editForm, primaryRole: v })} />
                            <div>
                              <label className="block text-[10px] font-body text-text-faint mb-1 uppercase">Experience</label>
                              <UsSelect
                                value={editForm.experienceLevel}
                                onChange={(e) => setEditForm({ ...editForm, experienceLevel: e.target.value as (typeof EXPERIENCE)[number] })}
                                className="w-full bg-bg-card border border-border-default rounded px-2 py-1.5 text-xs font-body text-text-primary"
                              >
                                {EXPERIENCE.map((l) => <option key={l} value={l}>{l}</option>)}
                              </UsSelect>
                            </div>
                            <Input label="Skills (; or ,)" value={editForm.technicalSkills} onChange={(v) => setEditForm({ ...editForm, technicalSkills: v })} />
                            {eventTracks.length > 0 ? (
                              <div>
                                <label className="block text-[10px] font-body text-text-faint mb-1 uppercase">Track</label>
                                <UsSelect
                                  value={eventTracks.some((t) => t.key === editForm.interests) ? editForm.interests : ""}
                                  onChange={(e) => setEditForm({ ...editForm, interests: e.target.value })}
                                  className="w-full bg-bg-card border border-border-default rounded px-2 py-1.5 text-xs font-body text-text-primary"
                                >
                                  <option value="">Not chosen</option>
                                  {eventTracks.map((t) => (
                                    <option key={t.key} value={t.key}>{t.label}</option>
                                  ))}
                                </UsSelect>
                              </div>
                            ) : (
                              <Input label="Interests (; or ,)" value={editForm.interests} onChange={(v) => setEditForm({ ...editForm, interests: v })} />
                            )}
                            <Input label="Availability (; or ,)" value={editForm.availability} onChange={(v) => setEditForm({ ...editForm, availability: v })} />
                            <Input label="Preferred teammates (emails)" value={editForm.preferredTeammates} onChange={(v) => setEditForm({ ...editForm, preferredTeammates: v })} />
                            <div className="col-span-2">
                              <Textarea label="Project ideas" value={editForm.projectIdeas} onChange={(v) => setEditForm({ ...editForm, projectIdeas: v })} />
                            </div>
                            <div className="col-span-2 flex items-center gap-4 flex-wrap">
                              <Check label="Consent to match" checked={editForm.consentToMatch} onChange={(v) => setEditForm({ ...editForm, consentToMatch: v })} />
                              <Check label="Consent to share contact" checked={editForm.consentToShareContact} onChange={(v) => setEditForm({ ...editForm, consentToShareContact: v })} />
                              <div className="ml-auto flex items-center gap-2">
                                <button
                                  onClick={cancelEdit}
                                  disabled={busy}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-elevated hover:bg-bg-elevated border border-border-default rounded text-[11px] font-body text-text-dim disabled:opacity-40"
                                >
                                  <X className="w-3 h-3" /> Cancel
                                </button>
                                <button
                                  onClick={saveEdit}
                                  disabled={
                                    busy ||
                                    !editForm.fullName ||
                                    !editForm.email ||
                                    !editForm.primaryRole
                                  }
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-green-primary/10 hover:bg-green-primary/20 border border-green-primary/30 rounded text-[11px] font-body text-green-primary disabled:opacity-40"
                                >
                                  {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Save
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block text-[10px] font-body text-text-faint mb-1 uppercase">{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="w-full bg-bg-card border border-border-default rounded px-2 py-1.5 text-xs font-body text-text-primary" />
    </div>
  )
}

function Textarea({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block text-[10px] font-body text-text-faint mb-1 uppercase">{label}</label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="w-full bg-bg-card border border-border-default rounded px-2 py-1.5 text-xs font-body text-text-primary resize-y"
      />
    </div>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-[11px] font-body text-text-dim cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-green-primary" />
      {label}
    </label>
  )
}
