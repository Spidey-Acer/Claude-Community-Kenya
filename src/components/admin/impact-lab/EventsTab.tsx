"use client"

import { Fragment, useCallback, useEffect, useState } from "react"
import { AlertTriangle, Loader2, Plus, Trash2, X } from "lucide-react"
import { apiGet, apiSend } from "./api"
import { UsSelect } from "@/components/uistacks/UsSelect";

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

// Token classes, not hex: the warm palette comes from `.persona-pro` and a
// literal colour here is the one thing it cannot restyle.
const STATUS_CLASS: Record<EventStatus, string> = {
  LIVE: "text-green-primary border-green-primary/25",
  DRAFT: "text-text-dim border-border-default",
  CLOSED: "text-amber border-amber/25",
  ARCHIVED: "text-red border-red/25",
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

const FIELD =
  "w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary placeholder:text-text-faint focus:border-green-primary focus:outline-none disabled:cursor-not-allowed disabled:text-text-dim"
const LEGEND = "text-[10px] font-body uppercase tracking-wider text-text-faint"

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
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
      </div>
    )
  }

  if (!data) {
    return (
      <div
        role="alert"
        className="space-y-2 rounded border border-red/30 bg-red/10 p-3 text-[11px] font-body text-red"
      >
        <p>{error ?? "No data"}</p>
        <button
          onClick={() => void load()}
          className="rounded border border-red/40 px-3 py-1.5 text-red hover:bg-red/10"
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-body text-text-faint">
          {data.events.length} event{data.events.length === 1 ? "" : "s"}
        </p>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="flex items-center gap-1.5 rounded border border-green-primary/30 bg-green-primary/10 px-3 py-1.5 text-[11px] font-body text-green-primary hover:bg-green-primary/20"
        >
          <Plus className="h-3 w-3" /> New event
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red"
        >
          {error}
        </div>
      )}

      {showForm && (
        <div className="space-y-3 rounded-lg border border-border-default bg-bg-secondary p-4">
          <p className={LEGEND}>New event</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className={LEGEND} htmlFor="event-org">
                Organisation
              </label>
              <UsSelect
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
              </UsSelect>
            </div>
            <div className="space-y-1">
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
              <p className="text-[10px] font-body text-text-faint">
                Lowercase letters, digits and hyphens only.
              </p>
            </div>
            <div className="space-y-1">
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
            <div className="space-y-1">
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
            <div className="space-y-1">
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
            <div className="space-y-1">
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
            <div className="space-y-1 sm:col-span-2">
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
            <div className="space-y-1 sm:col-span-2">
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
            <div className="space-y-1 sm:col-span-2">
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
              className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red"
            >
              {formError}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={createEvent}
              disabled={creating || !formValid}
              className="flex items-center gap-1.5 rounded border border-green-primary/40 bg-green-primary/10 px-4 py-2 text-[11px] font-body text-green-primary hover:bg-green-primary/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {creating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
              Create draft
            </button>
            <button
              onClick={() => {
                setShowForm(false)
                setForm(EMPTY_FORM)
                setFormError(null)
              }}
              disabled={creating}
              className="rounded border border-border-default px-3 py-2 text-[11px] font-body text-text-dim hover:text-text-primary disabled:opacity-40"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-border-default bg-bg-secondary">
        {data.events.length === 0 ? (
          <div className="p-8 text-center text-sm font-body text-text-faint">
            No events yet — create one above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border-default">
                  {["Name", "Organisation", "Cohort", "Status", "Tracks", "Report", "Public page", "Created", ""].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-[10px] font-body font-semibold uppercase tracking-wider text-text-faint"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {data.events.map((event) => (
                  <Fragment key={event.id}>
                    <tr className="hover:bg-bg-card">
                      <td className="px-4 py-3 text-sm font-body text-text-primary">{event.name}</td>
                      <td className="px-4 py-3 text-[11px] font-body text-text-dim">
                        {event.organisationName}
                      </td>
                      <td className="px-4 py-3 text-[11px] font-body text-text-dim">{event.cohort}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-body ${STATUS_CLASS[event.status]}`}
                        >
                          {event.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() =>
                            editingTracksCohort === event.cohort
                              ? cancelEditTracks()
                              : startEditTracks(event)
                          }
                          className="rounded border border-border-default px-2 py-1 text-[10px] font-body text-text-dim hover:border-amber/40 hover:text-amber"
                        >
                          {event.tracks.length > 0 ? `${event.tracks.length} track${event.tracks.length === 1 ? "" : "s"}` : "None"}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <UsSelect
                          aria-label={`Linked Conversations event for ${event.name}`}
                          value={event.conversationsEventId ?? ""}
                          onChange={(e) =>
                            void linkEvent(
                              event.cohort,
                              { conversationsEventId: e.target.value || null },
                              "Could not link the report",
                            )
                          }
                          disabled={linking === event.cohort}
                          className="w-full max-w-[180px] rounded border border-border-default bg-bg-card px-2 py-1 text-[10px] font-body text-text-dim focus:border-green-primary/50 focus:outline-none disabled:opacity-40"
                        >
                          <option value="">None</option>
                          {data.conversationsEvents.map((ce) => (
                            <option key={ce.id} value={ce.id}>
                              {ce.title}
                            </option>
                          ))}
                        </UsSelect>
                      </td>
                      {/* The public page that may publish this cohort's
                        * winners. Without it a page can only be matched by
                        * slug or title, which is how AI Mashinani 02 ended up
                        * showing another cohort's results. */}
                      <td className="px-4 py-3">
                        <UsSelect
                          aria-label={`Public event page for ${event.name}`}
                          value={event.publicEventId ?? ""}
                          onChange={(e) =>
                            void linkEvent(
                              event.cohort,
                              { publicEventId: e.target.value || null },
                              "Could not link the public page",
                            )
                          }
                          disabled={linking === event.cohort}
                          className="w-full max-w-[180px] rounded border border-border-default bg-bg-card px-2 py-1 text-[10px] font-body text-text-dim focus:border-green-primary/50 focus:outline-none disabled:opacity-40"
                        >
                          <option value="">None</option>
                          {data.publicEvents.map((pe) => (
                            <option key={pe.id} value={pe.id}>
                              {pe.title}
                            </option>
                          ))}
                        </UsSelect>
                      </td>
                      <td className="px-4 py-3 text-[11px] font-body text-text-dim">
                        {new Date(event.createdAt).toLocaleDateString("en-KE", { dateStyle: "medium" })}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {TRANSITIONS[event.status].map(({ to, label }) => (
                            <button
                              key={to}
                              onClick={() => void transition(event.cohort, to)}
                              disabled={transitioning === event.cohort}
                              className="rounded border border-border-default px-2.5 py-1 text-[10px] font-body text-text-dim hover:border-green-primary/40 hover:text-green-primary disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {transitioning === event.cohort ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                label
                              )}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                    {rowErrors[event.cohort] && (
                      <tr className="bg-bg-primary">
                        <td colSpan={9} className="px-4 py-2">
                          <p
                            role="alert"
                            className="flex items-start gap-2 text-[11px] font-body text-red"
                          >
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                            {rowErrors[event.cohort]}
                          </p>
                        </td>
                      </tr>
                    )}
                    {editingTracksCohort === event.cohort && (
                      <tr className="bg-bg-primary">
                        <td colSpan={9} className="px-4 py-4">
                          <div className="space-y-3">
                            <p className={LEGEND}>
                              Tracks for {event.name} — participants pick one at registration;
                              matching keeps every team within a single track.
                            </p>
                            {trackDraft.map((track, i) => (
                              <div
                                key={i}
                                className="grid grid-cols-1 gap-2 rounded border border-border-default p-3 sm:grid-cols-[1fr_1fr_2fr_auto]"
                              >
                                <div className="space-y-1">
                                  <label className={LEGEND}>Key</label>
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
                                </div>
                                <div className="space-y-1">
                                  <label className={LEGEND}>Label</label>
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
                                </div>
                                <div className="space-y-1">
                                  <label className={LEGEND}>Aliases (registration answers, ; or ,)</label>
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
                                </div>
                                <div className="flex items-end justify-end">
                                  <button
                                    onClick={() => setTrackDraft(trackDraft.filter((_, j) => j !== i))}
                                    aria-label={`Remove track ${track.label || i + 1}`}
                                    className="rounded border border-border-default p-2 text-red/70 hover:text-red"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <div className="space-y-1 sm:col-span-3">
                                  <label className={LEGEND}>Description (optional)</label>
                                  <input
                                    value={track.description ?? ""}
                                    onChange={(e) => {
                                      const next = [...trackDraft]
                                      next[i] = { ...track, description: e.target.value }
                                      setTrackDraft(next)
                                    }}
                                    className={FIELD}
                                  />
                                </div>

                                {/* Participant guide copy — rendered by
                                    TrackGuide on the member dashboard. All
                                    optional; an empty field is simply not
                                    shown to participants. */}
                                <div className="space-y-1 sm:col-span-3">
                                  <label className={LEGEND}>English name</label>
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
                                </div>
                                <div className="space-y-1 sm:col-span-3">
                                  <label className={LEGEND}>Who it helps</label>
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
                                </div>
                                <div className="space-y-1 sm:col-span-3">
                                  <label className={LEGEND}>The problem</label>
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
                                </div>
                                <div className="space-y-1 sm:col-span-3">
                                  <label className={LEGEND}>Fixed rules (one per line, max 8)</label>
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
                                </div>
                                <div className="space-y-1 sm:col-span-3">
                                  <label className={LEGEND}>One answer, not the answer</label>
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
                                </div>
                                <div className="space-y-1 sm:col-span-3">
                                  <label className={LEGEND}>What the judges ask</label>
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
                                </div>
                              </div>
                            ))}

                            {tracksError && (
                              <p role="alert" className="text-[11px] font-body text-red">
                                {tracksError}
                              </p>
                            )}

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => setTrackDraft([...trackDraft, { ...EMPTY_TRACK }])}
                                className="flex items-center gap-1.5 rounded border border-border-default px-3 py-1.5 text-[11px] font-body text-text-dim hover:border-green-primary/40 hover:text-green-primary"
                              >
                                <Plus className="h-3 w-3" /> Add track
                              </button>
                              <button
                                onClick={() => void saveTracks()}
                                disabled={tracksSaving}
                                className="flex items-center gap-1.5 rounded border border-green-primary/40 bg-green-primary/10 px-3 py-1.5 text-[11px] font-body text-green-primary hover:bg-green-primary/20 disabled:opacity-40"
                              >
                                {tracksSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                                Save tracks
                              </button>
                              <button
                                onClick={cancelEditTracks}
                                disabled={tracksSaving}
                                className="flex items-center gap-1.5 rounded border border-border-default px-3 py-1.5 text-[11px] font-body text-text-dim hover:text-text-primary disabled:opacity-40"
                              >
                                <X className="h-3 w-3" /> Cancel
                              </button>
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
