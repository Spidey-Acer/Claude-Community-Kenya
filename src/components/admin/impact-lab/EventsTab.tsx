"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2, Plus, Trash2, X } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import { apiGet, apiSend } from "./api"

/**
 * Admin surface for the tenancy platform's events: every event across every
 * organisation, its lifecycle status, and the controls to create one and
 * move it through DRAFT → LIVE → CLOSED → ARCHIVED.
 *
 * The transition buttons shown per row are a client-side convenience only —
 * a mirror of `canTransition` in event-lifecycle.ts for which buttons make
 * sense to offer. The server re-checks every request (LIVE→DRAFT rejects
 * once people have registered, for instance), so a shown button can still
 * fail; its refusal reason renders next to the row instead of being hidden
 * or translated into something friendlier.
 */

type EventStatus = "DRAFT" | "LIVE" | "CLOSED" | "ARCHIVED"

// The shared StatusBadge knows none of these but Draft and Archived.
const STATUS_BADGE: Record<EventStatus, [tone: string, label: string]> = {
  DRAFT: ["done", "Draft"],
  LIVE: ["go", "Live"],
  CLOSED: ["wait", "Closed"],
  ARCHIVED: ["done", "Archived"],
}

/** Mirrors src/lib/impact-lab/tracks.ts's `Track` — the client's own copy
 * so this file doesn't need to import the (server-flavoured) zod schema.
 * Everything below `aliases` is participant-facing guide copy the dashboard
 * renders; matching ignores it. */
interface Track {
  key: string
  label: string
  description?: string
  aliases: string[]
  englishName?: string
  beneficiary?: string
  problem?: string
  rules: string[]
  build?: string
  judgesAsk?: string
}

/**
 * A track while it is being edited. `rulesText` is the raw textarea value,
 * client-only: deriving `rules` on every keystroke would eat the newline the
 * organiser just typed (a trailing empty line gets filtered away, so the
 * caret can never reach the next row). The array is derived once, at save.
 */
type TrackDraft = Track & { rulesText: string }

interface EventRow {
  id: string
  organisationId: string
  organisationName: string
  cohort: string
  name: string
  status: EventStatus
  titleLead: string
  titleAccent: string
  dates: string
  location: string
  formatNote: string
  groundRules: string | null
  tracks: Track[]
  conversationsEventId: string | null
  publicEventId: string | null
  createdAt: string
}

const splitAliases = (v: string): string[] =>
  v.split(/[;,]/).map((s) => s.trim().toLowerCase()).filter(Boolean)

/** One rule per line; blank lines and stray whitespace are dropped. */
const splitRules = (v: string): string[] =>
  v.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)

const EMPTY_TRACK: TrackDraft = {
  key: "",
  label: "",
  description: "",
  aliases: [],
  englishName: "",
  beneficiary: "",
  problem: "",
  rules: [],
  rulesText: "",
  build: "",
  judgesAsk: "",
}

interface OrganisationOption {
  id: string
  slug: string
  name: string
}

interface ConversationsEventOption {
  id: string
  title: string
  slug: string
}

interface EventsData {
  events: EventRow[]
  organisations: OrganisationOption[]
  conversationsEvents: ConversationsEventOption[]
  /** Every public event, newest first: what a cohort's page link may point at. */
  publicEvents: ConversationsEventOption[]
}


const TRANSITIONS: Record<EventStatus, { to: EventStatus; label: string }[]> = {
  DRAFT: [{ to: "LIVE", label: "Launch" }],
  LIVE: [
    { to: "CLOSED", label: "Close" },
    { to: "DRAFT", label: "Back to draft" },
  ],
  CLOSED: [
    { to: "LIVE", label: "Reopen" },
    { to: "ARCHIVED", label: "Archive" },
  ],
  ARCHIVED: [{ to: "CLOSED", label: "Unarchive" }],
}

const FIELD = "adm-input"
const LEGEND = "text-sm text-[var(--adm-text-2)]"

const EMPTY_FORM = {
  organisationId: "",
  cohort: "",
  name: "",
  titleLead: "",
  titleAccent: "",
  dates: "",
  location: "",
  formatNote: "",
  groundRules: "",
}

export function EventsTab() {
  const [search, setSearch] = useState("")
  const [pending, setPending] = useState<{ cohort: string; name: string; to: Parameters<typeof transition>[1]; label: string } | null>(null)
  const [data, setData] = useState<EventsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [transitioning, setTransitioning] = useState<string | null>(null)
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const [linking, setLinking] = useState<string | null>(null)

  // Tracks editor: one cohort open at a time, edited as a local draft and
  // written back with a single PATCH on Save.
  const [editingTracksCohort, setEditingTracksCohort] = useState<string | null>(null)
  const [trackDraft, setTrackDraft] = useState<TrackDraft[]>([])
  const [tracksSaving, setTracksSaving] = useState(false)
  const [tracksError, setTracksError] = useState<string | null>(null)

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [creating, setCreating] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await apiGet<EventsData>("/api/admin/impact-lab/events"))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load events")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const transition = async (cohort: string, to: EventStatus) => {
    setTransitioning(cohort)
    setRowErrors((prev) => {
      if (!(cohort in prev)) return prev
      const next = { ...prev }
      delete next[cohort]
      return next
    })
    try {
      await apiSend("/api/admin/impact-lab/events", "PATCH", { cohort, status: to })
      await load()
    } catch (e) {
      setRowErrors((prev) => ({
        ...prev,
        [cohort]: e instanceof Error ? e.message : "Could not change status",
      }))
    } finally {
      setTransitioning(null)
    }
  }

  /**
   * Set or clear one of the cohort's event links. `null` clears; the two
   * links mean different things (see the column headers), so the caller
   * names which one it is setting.
   */
  const linkEvent = async (
    cohort: string,
    patch: { conversationsEventId: string | null } | { publicEventId: string | null },
    failure: string,
  ) => {
    setLinking(cohort)
    setRowErrors((prev) => {
      if (!(cohort in prev)) return prev
      const next = { ...prev }
      delete next[cohort]
      return next
    })
    try {
      await apiSend("/api/admin/impact-lab/events", "PATCH", { cohort, ...patch })
      await load()
    } catch (e) {
      setRowErrors((prev) => ({
        ...prev,
        [cohort]: e instanceof Error ? e.message : failure,
      }))
    } finally {
      setLinking(null)
    }
  }

  const startEditTracks = (event: EventRow) => {
    setTracksError(null)
    setEditingTracksCohort(event.cohort)
    setTrackDraft(
      event.tracks.length > 0
        ? event.tracks.map((t) => ({ ...t, rulesText: (t.rules ?? []).join("\n") }))
        : [{ ...EMPTY_TRACK }]
    )
  }

  const cancelEditTracks = () => {
    setEditingTracksCohort(null)
    setTrackDraft([])
    setTracksError(null)
  }

  const saveTracks = async () => {
    if (!editingTracksCohort) return
    setTracksSaving(true)
    setTracksError(null)
    try {
      // Drop fully-blank rows (an organiser who added a row and abandoned it)
      // rather than sending an invalid key to the server.
      const tracks = trackDraft
        .filter((t) => t.key.trim() || t.label.trim())
        // Built field by field rather than spread, so the client-only
        // `rulesText` never reaches the server (trackSchema would reject it)
        // and an emptied input is omitted instead of stored as "".
        .map((t) => ({
          key: t.key.trim(),
          label: t.label.trim(),
          ...(t.description?.trim() ? { description: t.description.trim() } : {}),
          aliases: t.aliases,
          ...(t.englishName?.trim() ? { englishName: t.englishName.trim() } : {}),
          ...(t.beneficiary?.trim() ? { beneficiary: t.beneficiary.trim() } : {}),
          ...(t.problem?.trim() ? { problem: t.problem.trim() } : {}),
          rules: splitRules(t.rulesText),
          ...(t.build?.trim() ? { build: t.build.trim() } : {}),
          ...(t.judgesAsk?.trim() ? { judgesAsk: t.judgesAsk.trim() } : {}),
        }))
      await apiSend("/api/admin/impact-lab/events", "PATCH", { cohort: editingTracksCohort, tracks })
      setEditingTracksCohort(null)
      setTrackDraft([])
      await load()
    } catch (e) {
      setTracksError(e instanceof Error ? e.message : "Failed to save tracks")
    } finally {
      setTracksSaving(false)
    }
  }

  const createEvent = async () => {
    setCreating(true)
    setFormError(null)
    try {
      await apiSend("/api/admin/impact-lab/events", "POST", {
        organisationId: form.organisationId,
        cohort: form.cohort,
        name: form.name,
        titleLead: form.titleLead,
        titleAccent: form.titleAccent,
        dates: form.dates,
        location: form.location,
        formatNote: form.formatNote,
        ...(form.groundRules.trim() ? { groundRules: form.groundRules } : {}),
      })
      setForm(EMPTY_FORM)
      setShowForm(false)
      await load()
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Failed to create event")
    } finally {
      setCreating(false)
    }
  }

  const formValid =
    form.organisationId.trim() !== "" &&
    form.cohort.trim() !== "" &&
    form.name.trim() !== "" &&
    form.titleLead.trim() !== "" &&
    form.titleAccent.trim() !== "" &&
    form.dates.trim() !== "" &&
    form.location.trim() !== "" &&
    form.formatNote.trim() !== ""

  if (loading) {
    return (
      <div className="p-8 text-center" role="status" aria-label="Loading">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
      </div>
    )
  }

  if (!data) {
    return (
      <div
        role="alert"
        className="lab-alert"
      >
        <p>{error ?? "No data"}</p>
        <button
          onClick={() => void load()}
          className="adm-btn" data-variant="danger"
        >
          Try again
        </button>
      </div>
    )
  }

  const needle = search.trim().toLowerCase()
  const found = data.events.filter((event) => `${event.name} ${event.cohort}`.toLowerCase().includes(needle))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="lab-note">
          {data.events.length} event{data.events.length === 1 ? "" : "s"}
        </p>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="adm-btn" data-variant="primary"
        >
          <Plus className="h-4 w-4" /> New event
        </button>
      </div>

      {data.events.length > 0 && (
        <FilterBar search={search} onSearch={setSearch} placeholder="Search events" onClear={() => setSearch("")} />
      )}

      {error && (
        <div
          role="alert"
          className="lab-alert"
        >
          {error}
        </div>
      )}

      {showForm && (
        <Panel title="New event">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="adm-field">
              <label className={LEGEND} htmlFor="event-org">
                Organisation
              </label>
              <select
                id="event-org"
                value={form.organisationId}
                onChange={(e) => setForm({ ...form, organisationId: e.target.value })}
                className={FIELD}
              >
                <option value="">Select an organisation…</option>
                {data.organisations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="adm-field">
              <label className={LEGEND} htmlFor="event-cohort">
                Cohort slug
              </label>
              <input
                id="event-cohort"
                value={form.cohort}
                onChange={(e) => setForm({ ...form, cohort: e.target.value })}
                placeholder="afretec-makerthon-2026-08"
                className={FIELD}
              />
              <p className="text-sm text-[var(--adm-muted)]">
                Lowercase letters, digits and hyphens only.
              </p>
            </div>
            <div className="adm-field">
              <label className={LEGEND} htmlFor="event-name">
                Name
              </label>
              <input
                id="event-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={FIELD}
              />
            </div>
            <div className="adm-field">
              <label className={LEGEND} htmlFor="event-dates">
                Dates
              </label>
              <input
                id="event-dates"
                value={form.dates}
                onChange={(e) => setForm({ ...form, dates: e.target.value })}
                placeholder="8–9 Aug 2026"
                className={FIELD}
              />
            </div>
            <div className="adm-field">
              <label className={LEGEND} htmlFor="event-title-lead">
                Title lead
              </label>
              <input
                id="event-title-lead"
                value={form.titleLead}
                onChange={(e) => setForm({ ...form, titleLead: e.target.value })}
                className={FIELD}
              />
            </div>
            <div className="adm-field">
              <label className={LEGEND} htmlFor="event-title-accent">
                Title accent
              </label>
              <input
                id="event-title-accent"
                value={form.titleAccent}
                onChange={(e) => setForm({ ...form, titleAccent: e.target.value })}
                className={FIELD}
              />
            </div>
            <div className="adm-field sm:col-span-2">
              <label className={LEGEND} htmlFor="event-location">
                Location
              </label>
              <input
                id="event-location"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className={FIELD}
              />
            </div>
            <div className="adm-field sm:col-span-2">
              <label className={LEGEND} htmlFor="event-format-note">
                Format note
              </label>
              <textarea
                id="event-format-note"
                rows={2}
                value={form.formatNote}
                onChange={(e) => setForm({ ...form, formatNote: e.target.value })}
                className={`${FIELD} resize-y`}
              />
            </div>
            <div className="adm-field sm:col-span-2">
              <label className={LEGEND} htmlFor="event-ground-rules">
                Ground rules (optional)
              </label>
              <textarea
                id="event-ground-rules"
                rows={2}
                value={form.groundRules}
                onChange={(e) => setForm({ ...form, groundRules: e.target.value })}
                className={`${FIELD} resize-y`}
              />
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="lab-alert"
            >
              {formError}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={createEvent}
              disabled={creating || !formValid}
              className="adm-btn" data-variant="primary"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Create draft
            </button>
            <button
              onClick={() => {
                setShowForm(false)
                setForm(EMPTY_FORM)
                setFormError(null)
              }}
              disabled={creating}
              className="adm-btn" data-variant="ghost"
            >
              Cancel
            </button>
          </div>
        </div>
        </Panel>
      )}

      {data.events.length === 0 ? (
        <EmptyState message="No events yet. Use New event to make one." />
      ) : found.length === 0 ? (
        <EmptyState kind="nomatch" message="Nothing matches. Try part of a name." />
      ) : (
        <ul className="space-y-3">
          {found.map((event) => (
            <li key={event.id} className="lab-box space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words text-base font-semibold text-[var(--adm-text)]">{event.name}</p>
                  <p className="lab-note break-words">
                    {event.organisationName} · {event.cohort} · created{" "}
                    {new Date(event.createdAt).toLocaleDateString("en-KE", { dateStyle: "medium" })}
                  </p>
                </div>
                <span className="adm-badge" data-tone={STATUS_BADGE[event.status][0]}>
                  {STATUS_BADGE[event.status][1]}
                </span>
              </div>

              <div className="lab-form">
                    <label className="adm-field">
                      <span className={LEGEND}>Report</span>
                      <select
                        aria-label={`Linked Conversations event for ${event.name}`}
                        value={event.conversationsEventId ?? ""}
                        onChange={(e) =>
                          void linkEvent(event.cohort, { conversationsEventId: e.target.value || null }, "Could not link the report")
                        }
                        disabled={linking === event.cohort}
                        className="adm-input"
                      >
                        <option value="">None</option>
                        {data.conversationsEvents.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.title}
                          </option>
                        ))}
                      </select>
                    </label>
                {/* The public page that may publish this cohort's winners. Without
                  * it a page can only be matched by slug or title, which is how AI
                  * Mashinani 02 ended up showing another cohort's results. */}
                    <label className="adm-field">
                      <span className={LEGEND}>Public page</span>
                      <select
                        aria-label={`Public event page for ${event.name}`}
                        value={event.publicEventId ?? ""}
                        onChange={(e) =>
                          void linkEvent(event.cohort, { publicEventId: e.target.value || null }, "Could not link the public page")
                        }
                        disabled={linking === event.cohort}
                        className="adm-input"
                      >
                        <option value="">None</option>
                        {data.publicEvents.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.title}
                          </option>
                        ))}
                      </select>
                    </label>
              </div>

              <div className="lab-actions">
                <button
                  type="button"
                  aria-expanded={editingTracksCohort === event.cohort}
                  onClick={() =>
                    editingTracksCohort === event.cohort ? cancelEditTracks() : startEditTracks(event)
                  }
                  className="adm-btn"
                >
                  {event.tracks.length > 0 ? `Tracks (${event.tracks.length})` : "Add tracks"}
                </button>
                {TRANSITIONS[event.status].map(({ to, label }) => (
                  <button
                    key={to}
                    type="button"
                    onClick={() => setPending({ cohort: event.cohort, name: event.name, to, label })}
                    disabled={transitioning === event.cohort}
                    className="adm-btn"
                  >
                    {transitioning === event.cohort ? <Loader2 className="h-4 w-4 animate-spin" /> : label}
                  </button>
                ))}
              </div>

              {rowErrors[event.cohort] && (
                <p role="alert" className="lab-alert">
                  {rowErrors[event.cohort]}
                </p>
              )}

              {editingTracksCohort === event.cohort && (
                          <div className="space-y-3">
                            <p className={LEGEND}>
                              Tracks for {event.name} — participants pick one at registration;
                              matching keeps every team within a single track.
                            </p>
                            {trackDraft.map((track, i) => (
                              <div
                                key={i}
                                className="grid grid-cols-1 gap-2 rounded border border-[var(--adm-line)] p-3 md:grid-cols-[1fr_1fr_2fr_auto]"
                              >
                                <label className="adm-field">
                                  <span className={LEGEND}>Key</span>
                                  <input
                                    value={track.key}
                                    onChange={(e) => {
                                      const next = [...trackDraft]
                                      next[i] = { ...track, key: e.target.value }
                                      setTrackDraft(next)
                                    }}
                                    placeholder="jobs"
                                    className={FIELD}
                                  />
                                </label>
                                <label className="adm-field">
                                  <span className={LEGEND}>Label</span>
                                  <input
                                    value={track.label}
                                    onChange={(e) => {
                                      const next = [...trackDraft]
                                      next[i] = { ...track, label: e.target.value }
                                      setTrackDraft(next)
                                    }}
                                    placeholder="Work & Jobs"
                                    className={FIELD}
                                  />
                                </label>
                                <label className="adm-field">
                                  <span className={LEGEND}>Aliases (registration answers, ; or ,)</span>
                                  <input
                                    value={track.aliases.join(", ")}
                                    onChange={(e) => {
                                      const next = [...trackDraft]
                                      next[i] = { ...track, aliases: splitAliases(e.target.value) }
                                      setTrackDraft(next)
                                    }}
                                    placeholder="work-and-jobs, employment"
                                    className={FIELD}
                                  />
                                </label>
                                <div className="flex items-end justify-end">
                                  <button
                                    onClick={() => setTrackDraft(trackDraft.filter((_, j) => j !== i))}
                                    aria-label={`Remove track ${track.label || i + 1}`}
                                    className="adm-btn" data-variant="danger" data-icon
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                                <label className="adm-field md:col-span-3">
                                  <span className={LEGEND}>Description (optional)</span>
                                  <input
                                    value={track.description ?? ""}
                                    onChange={(e) => {
                                      const next = [...trackDraft]
                                      next[i] = { ...track, description: e.target.value }
                                      setTrackDraft(next)
                                    }}
                                    className={FIELD}
                                  />
                                </label>

                                {/* Participant guide copy — rendered by
                                    TrackGuide on the member dashboard. All
                                    optional; an empty field is simply not
                                    shown to participants. */}
                                <label className="adm-field md:col-span-3">
                                  <span className={LEGEND}>English name</span>
                                  <input
                                    value={track.englishName ?? ""}
                                    onChange={(e) => {
                                      const next = [...trackDraft]
                                      next[i] = { ...track, englishName: e.target.value }
                                      setTrackDraft(next)
                                    }}
                                    placeholder="Education: the Grade 10 teacher"
                                    className={FIELD}
                                  />
                                </label>
                                <label className="adm-field md:col-span-3">
                                  <span className={LEGEND}>Who it helps</span>
                                  <input
                                    value={track.beneficiary ?? ""}
                                    onChange={(e) => {
                                      const next = [...trackDraft]
                                      next[i] = { ...track, beneficiary: e.target.value }
                                      setTrackDraft(next)
                                    }}
                                    placeholder="A Grade 10 teacher marking 60 scripts a night"
                                    className={FIELD}
                                  />
                                </label>
                                <label className="adm-field md:col-span-3">
                                  <span className={LEGEND}>The problem</span>
                                  <textarea
                                    rows={3}
                                    value={track.problem ?? ""}
                                    onChange={(e) => {
                                      const next = [...trackDraft]
                                      next[i] = { ...track, problem: e.target.value }
                                      setTrackDraft(next)
                                    }}
                                    className={`${FIELD} min-h-[80px]`}
                                  />
                                </label>
                                <label className="adm-field md:col-span-3">
                                  <span className={LEGEND}>Fixed rules (one per line, max 8)</span>
                                  <textarea
                                    rows={4}
                                    value={track.rulesText}
                                    onChange={(e) => {
                                      const next = [...trackDraft]
                                      next[i] = { ...track, rulesText: e.target.value }
                                      setTrackDraft(next)
                                    }}
                                    placeholder={"Must work offline\nNo learner data leaves the device"}
                                    className={`${FIELD} min-h-[80px]`}
                                  />
                                </label>
                                <label className="adm-field md:col-span-3">
                                  <span className={LEGEND}>One answer, not the answer</span>
                                  <textarea
                                    rows={3}
                                    value={track.build ?? ""}
                                    onChange={(e) => {
                                      const next = [...trackDraft]
                                      next[i] = { ...track, build: e.target.value }
                                      setTrackDraft(next)
                                    }}
                                    className={`${FIELD} min-h-[80px]`}
                                  />
                                </label>
                                <label className="adm-field md:col-span-3">
                                  <span className={LEGEND}>What the judges ask</span>
                                  <input
                                    value={track.judgesAsk ?? ""}
                                    onChange={(e) => {
                                      const next = [...trackDraft]
                                      next[i] = { ...track, judgesAsk: e.target.value }
                                      setTrackDraft(next)
                                    }}
                                    placeholder="Would a teacher use this on Monday?"
                                    className={FIELD}
                                  />
                                </label>
                              </div>
                            ))}

                            {tracksError && (
                              <p role="alert" className="text-sm text-[var(--adm-fail)]">
                                {tracksError}
                              </p>
                            )}

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => setTrackDraft([...trackDraft, { ...EMPTY_TRACK }])}
                                className="adm-btn"
                              >
                                <Plus className="h-4 w-4" /> Add track
                              </button>
                              <button
                                onClick={() => void saveTracks()}
                                disabled={tracksSaving}
                                className="adm-btn" data-variant="primary"
                              >
                                {tracksSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                                Save tracks
                              </button>
                              <button
                                onClick={cancelEditTracks}
                                disabled={tracksSaving}
                                className="adm-btn"
                              >
                                <X className="h-4 w-4" /> Cancel
                              </button>
                            </div>
                          </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={pending !== null}
        title={`${pending?.label ?? ""}: ${pending?.name ?? ""}?`}
        description={`This changes the event's status to ${pending?.to ?? ""} for everyone, including what members and judges can open.`}
        confirmLabel={pending?.label ?? "Confirm"}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const next = pending
          setPending(null)
          if (next) void transition(next.cohort, next.to)
        }}
      />
    </div>
  )
}
