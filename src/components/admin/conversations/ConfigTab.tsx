"use client"

import { useState, useTransition, type ReactNode } from "react"
import { Loader2, Plus, X } from "lucide-react"
import { Field, TextArea, Toggle } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar, type SaveState } from "@/components/admin/ui/SaveBar"
import { useUnsavedWarning } from "@/components/admin/use-unsaved-warning"
import { csrfHeaders } from "@/lib/csrf-client"
import type { FramingStat, TableQuestion, SeedProblem, ConversationsPageData } from "./types"

/** Config tab: hero lines, stat wall, the three table questions, seed
 * problems, and the contributions-open toggle. Attaches a page inline if
 * this event doesn't have one yet, instead of sending Peter back to the list. */
export function ConfigTab({
  eventId,
  page,
  onPageChange,
}: {
  eventId: string
  page: ConversationsPageData | null
  onPageChange: (page: ConversationsPageData) => void
}) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function attach() {
    setError(null)
    startTransition(async () => {
      try {
        const res = await fetch("/api/admin/conversations", {
          method: "POST",
          headers: await csrfHeaders(),
          body: JSON.stringify({ eventId }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Failed to attach page")
        onPageChange(data.data)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  if (!page) {
    return (
      <div className="adm-panel p-6 text-center space-y-3">
        <p className="text-[13px] font-mono text-[var(--adm-muted)]">
          No Conversations page attached to this event yet.
        </p>
        {error && <p className="text-[13px] font-mono text-[var(--adm-fail)]">{error}</p>}
        <button
          onClick={attach}
          disabled={isPending}
          className="adm-btn justify-center" data-variant="primary"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          Attach Conversations page
        </button>
      </div>
    )
  }

  return <ConfigForm eventId={eventId} page={page} onSaved={onPageChange} />
}

function ConfigForm({
  eventId, page, onSaved,
}: {
  eventId: string
  page: ConversationsPageData
  onSaved: (page: ConversationsPageData) => void
}) {
  const [heroHeadline, setHeroHeadline] = useState(page.heroHeadline)
  const [heroSubline, setHeroSubline] = useState(page.heroSubline)
  const [framingStats, setFramingStats] = useState<FramingStat[]>((page.framingStats as FramingStat[]) ?? [])
  const [tableQuestions, setTableQuestions] = useState<TableQuestion[]>((page.tableQuestions as TableQuestion[]) ?? [])
  const [seedProblems, setSeedProblems] = useState<SeedProblem[]>((page.seedProblems as SeedProblem[]) ?? [])
  const [contributionsOpen, setContributionsOpen] = useState(page.contributionsOpen)
  const [reportSummary, setReportSummary] = useState(page.reportSummary ?? "")
  const [reportUrl, setReportUrl] = useState(page.reportUrl ?? "")
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const values = { heroHeadline, heroSubline, framingStats, tableQuestions, seedProblems, contributionsOpen, reportSummary, reportUrl }
  const [stored, setStored] = useState(values)
  const dirty = JSON.stringify(values) !== JSON.stringify(stored)
  useUnsavedWarning(dirty)

  function discard() {
    setHeroHeadline(stored.heroHeadline)
    setHeroSubline(stored.heroSubline)
    setFramingStats(stored.framingStats)
    setTableQuestions(stored.tableQuestions)
    setSeedProblems(stored.seedProblems)
    setContributionsOpen(stored.contributionsOpen)
    setReportSummary(stored.reportSummary)
    setReportUrl(stored.reportUrl)
    setError(null)
  }

  function save() {
    setError(null)
    setSaved(false)
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/conversations/${eventId}`, {
          method: "PUT",
          headers: await csrfHeaders(),
          body: JSON.stringify({
            heroHeadline,
            heroSubline,
            framingStats,
            tableQuestions,
            seedProblems,
            contributionsOpen,
            // Trimmed-empty means "clear the field" (null), not "store empty string".
            reportSummary: reportSummary.trim() || null,
            reportUrl: reportUrl.trim() || null,
          }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Failed to save config")
        onSaved(data.data)
        setStored(values)
        setSaved(true)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong")
      }
    })
  }

  const state: SaveState = isPending ? "saving" : error ? "failed" : dirty ? "unsaved" : saved ? "saved" : "clean"

  return (
    <div className="grid min-w-0 gap-4">
      <Panel title="Hero">
        <div className="grid gap-3">
          <Field label="Headline" maxLength={200} value={heroHeadline} onChange={(e) => setHeroHeadline(e.target.value)} />
          <Field label="Subline" maxLength={300} value={heroSubline} onChange={(e) => setHeroSubline(e.target.value)} />
        </div>
      </Panel>
      <Panel title="Framing stats">
        <Rows items={framingStats} onChange={setFramingStats} noun="stat" empty={{ line: "", source: "" }}>
          {(item, set) => (
            <>
              <Field label="Stat line" maxLength={300} value={item.line} onChange={(e) => set({ line: e.target.value })} />
              <Field label="Source" maxLength={200} value={item.source} onChange={(e) => set({ source: e.target.value })} />
            </>
          )}
        </Rows>
      </Panel>
      <Panel title="Table questions">
        <Rows items={tableQuestions} onChange={setTableQuestions} noun="question" empty={{ key: "", label: "", description: "" }}>
          {(item, set) => (
            <>
              <Field label="Key" maxLength={40} value={item.key} onChange={(e) => set({ key: e.target.value })} />
              <Field label="Label" maxLength={120} value={item.label} onChange={(e) => set({ label: e.target.value })} />
              <Field label="Description" maxLength={300} value={item.description} onChange={(e) => set({ description: e.target.value })} />
            </>
          )}
        </Rows>
      </Panel>
      <Panel title="Seed problems">
        <Rows items={seedProblems} onChange={setSeedProblems} noun="seed problem" empty={{ title: "", statement: "", questionKey: "" }}>
          {(item, set) => (
            <>
              <Field label="Title" maxLength={150} value={item.title} onChange={(e) => set({ title: e.target.value })} />
              <Field label="Question key" maxLength={40} value={item.questionKey} onChange={(e) => set({ questionKey: e.target.value })} />
              <TextArea label="Statement" rows={2} maxLength={600} value={item.statement} onChange={(e) => set({ statement: e.target.value })} />
              <Field label="Build wedge (optional)" maxLength={300} value={item.buildWedge ?? ""} onChange={(e) => set({ buildWedge: e.target.value })} />
            </>
          )}
        </Rows>
      </Panel>
      <Panel title="Report">
        <div className="grid gap-3">
          <TextArea
            label="Report summary"
            help={`${reportSummary.length}/1200. Paragraphs are separated by a blank line.`}
            rows={5}
            maxLength={1200}
            value={reportSummary}
            onChange={(e) => setReportSummary(e.target.value)}
          />
          <Field label="Report URL (https only)" maxLength={500} inputMode="url" value={reportUrl} onChange={(e) => setReportUrl(e.target.value)} />
        </div>
      </Panel>
      <Panel title="Contributions">
        <Toggle label={contributionsOpen ? "Open to new problem statements" : "Closed to new problem statements"} checked={contributionsOpen} onChange={setContributionsOpen} />
      </Panel>
      <SaveBar state={state} detail={error ?? undefined} onSave={save} onDiscard={discard} />
    </div>
  )
}

/** A list of small groups of fields that can be added to and removed from. */
function Rows<T>({ items, onChange, noun, empty, children }: {
  items: T[]
  onChange: (next: T[]) => void
  noun: string
  empty: T
  children: (item: T, set: (patch: Partial<T>) => void) => ReactNode
}) {
  return (
    <div className="grid gap-3">
      {items.map((item, i) => (
        <fieldset key={i} className="m-0 grid min-w-0 gap-3 rounded border border-[var(--adm-line)] p-3">
          <legend className="adm-row-sub px-1 font-mono">{noun[0].toUpperCase() + noun.slice(1)} {i + 1}</legend>
          {children(item, (patch) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it))))}
          <button type="button" className="adm-btn justify-self-start" data-variant="ghost" onClick={() => onChange(items.filter((_, j) => j !== i))}>
            <X size={16} aria-hidden="true" />
            Remove {noun} {i + 1}
          </button>
        </fieldset>
      ))}
      <button type="button" className="adm-btn justify-self-start" onClick={() => onChange([...items, { ...empty }])}>
        <Plus size={16} aria-hidden="true" />
        Add {noun}
      </button>
    </div>
  )
}
