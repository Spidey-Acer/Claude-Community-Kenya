"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { ArrowDown, ArrowUp, Loader2, Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { Field, Select } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar, type SaveState } from "@/components/admin/ui/SaveBar"
import { apiGet, apiSend, ApiError, type ApiIssue } from "./api"
import { Loading, Notice } from "./Notice"
import { useUnsavedWarning } from "./useUnsavedWarning"

/**
 * The rubric an organiser authors for a cohort.
 *
 * The screen exists because retyping eight criteria with eight different maxima
 * into a form is where a transposed max comes from, and a wrong max silently
 * rewrites every recorded total. So: paste the panel's rubric, let Claude propose
 * the structure, check it, save it.
 *
 * The frozen banner is not decoration. Once a cohort has scores, structure is
 * immutable server-side — this UI shows that on load rather than letting someone
 * type for ten minutes and then read a 409. Labels, guidance, anchors and order
 * stay editable, because they carry no arithmetic.
 */

type ScoringMode = "normalized" | "points"

interface CriterionDraft {
  key: string
  label: string
  guidance: string
  min: number
  max: number
  weight: number
}

interface RubricDraft {
  label: string
  scoring: ScoringMode
  criteria: CriterionDraft[]
  scoreLabels: Record<string, string> | null
}

interface RubricData {
  rubric: RubricDraft
  source: "database" | "built-in"
  builtInLabel: string
  provenance: { source: string; updatedByEmail: string; updatedAt: string } | null
  totalOutOf: number
  weightSum: number
  warnings: string[]
  frozen: boolean
  scorecardCount: number
  judgingClosedAt: string | null
}

interface ExtractData {
  draft: RubricDraft
  valid: boolean
  issues: ApiIssue[]
  warnings: string[]
  weightSum: number
  scoringReasoning: string
  notes: string[]
  model: string
}

/** Score anchors are stored string-keyed; the editor works in ordered rows. */
type AnchorRow = { value: string; text: string }

function anchorRows(labels: Record<string, string> | null): AnchorRow[] {
  return Object.entries(labels ?? {})
    .map(([value, text]) => ({ value, text }))
    .sort((a, b) => Number(a.value) - Number(b.value))
}

function anchorsToRecord(rows: AnchorRow[]): Record<string, string> | null {
  const entries = rows.filter((r) => r.value.trim() !== "" && r.text.trim() !== "")
  if (entries.length === 0) return null
  return Object.fromEntries(entries.map((r) => [r.value.trim(), r.text]))
}

export function RubricTab({ cohort }: { cohort: string }) {
  const [data, setData] = useState<RubricData | null>(null)
  const [draft, setDraft] = useState<RubricDraft | null>(null)
  const [anchors, setAnchors] = useState<AnchorRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [issues, setIssues] = useState<ApiIssue[]>([])
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const [paste, setPaste] = useState("")
  const [extracting, setExtracting] = useState(false)
  const [extract, setExtract] = useState<ExtractData | null>(null)
  const [extractError, setExtractError] = useState<string | null>(null)
  /** True once a draft on screen came from an extraction, for save provenance. */
  const [fromExtraction, setFromExtraction] = useState(false)
  const [reverting, setReverting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const next = await apiGet<RubricData>(`/api/admin/impact-lab/rubric?cohort=${cohort}`)
      setData(next)
      setDraft(next.rubric)
      setAnchors(anchorRows(next.rubric.scoreLabels))
      setFromExtraction(false)
      setIssues([])
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load the rubric")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  const frozen = data?.frozen ?? false

  const unsaved = useMemo(
    () =>
      Boolean(data && draft) &&
      (fromExtraction ||
        JSON.stringify(draft) !== JSON.stringify(data?.rubric) ||
        JSON.stringify(anchors) !== JSON.stringify(anchorRows(data?.rubric.scoreLabels ?? null))),
    [data, draft, anchors, fromExtraction]
  )
  useUnsavedWarning(unsaved)

  const weightSum = useMemo(
    () => (draft ? Math.round(draft.criteria.reduce((s, c) => s + (c.weight || 0), 0) * 100) / 100 : 0),
    [draft]
  )
  const maxTotal = draft?.scoring === "points" ? weightSum : 100
  const weightsOff = draft?.scoring === "normalized" && Math.abs(weightSum - 100) > 0.001

  const issueFor = (path: string): string | undefined =>
    issues.find((i) => i.path.join(".") === path)?.message

  /**
   * Issues whose path matches no rendered input — "a rubric needs at least one
   * criterion" is pathed to `criteria`, and there is no `criteria` field to put
   * it beside. Without this they would be swallowed and the organiser would see
   * only "not valid yet" with no reason.
   */
  const renderedPaths = useMemo(() => {
    const paths = new Set(["label"])
    draft?.criteria.forEach((_, i) => {
      for (const field of ["key", "label", "guidance", "min", "max", "weight"]) {
        paths.add(`criteria.${i}.${field}`)
      }
    })
    return paths
  }, [draft])

  const unplacedIssues = issues.filter(
    (i) => !renderedPaths.has(i.path.join(".")) && i.path[0] !== "scoreLabels"
  )

  const setCriterion = (index: number, patch: Partial<CriterionDraft>) => {
    setDraft((prev) => {
      if (!prev) return prev
      const criteria = prev.criteria.map((c, i) => {
        if (i !== index) return c
        const next = { ...c, ...patch }
        // Under points scoring the raw score IS the points, so weight must equal
        // max. Binding them here satisfies the invariant by construction instead
        // of by a rejection the organiser has to read and interpret.
        if (prev.scoring === "points") next.weight = next.max
        return next
      })
      return { ...prev, criteria }
    })
  }

  const setScoring = (scoring: ScoringMode) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            scoring,
            criteria:
              scoring === "points"
                ? prev.criteria.map((c) => ({ ...c, weight: c.max }))
                : prev.criteria,
          }
        : prev
    )
  }

  const move = (index: number, delta: number) => {
    setDraft((prev) => {
      if (!prev) return prev
      const target = index + delta
      if (target < 0 || target >= prev.criteria.length) return prev
      const criteria = [...prev.criteria]
      const [row] = criteria.splice(index, 1)
      criteria.splice(target, 0, row)
      return { ...prev, criteria }
    })
  }

  const addCriterion = () => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            criteria: [
              ...prev.criteria,
              { key: "", label: "", guidance: "", min: 1, max: 5, weight: prev.scoring === "points" ? 5 : 10 },
            ],
          }
        : prev
    )
  }

  const removeCriterion = (index: number) => {
    setDraft((prev) =>
      prev ? { ...prev, criteria: prev.criteria.filter((_, i) => i !== index) } : prev
    )
  }

  const runExtract = async () => {
    setExtracting(true)
    setExtractError(null)
    try {
      const result = await apiSend<ExtractData>(
        `/api/admin/impact-lab/rubric/extract?cohort=${cohort}`,
        "POST",
        { text: paste }
      )
      setExtract(result)
      setDraft(result.draft)
      setAnchors(anchorRows(result.draft.scoreLabels))
      setIssues(result.issues)
      setFromExtraction(true)
      setNotice(null)
    } catch (e) {
      setExtractError(e instanceof Error ? e.message : "Extraction failed")
    } finally {
      setExtracting(false)
    }
  }

  const save = async () => {
    if (!draft) return
    setSaving(true)
    setIssues([])
    setNotice(null)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/rubric?cohort=${cohort}`, "PUT", {
        rubric: { ...draft, scoreLabels: anchorsToRecord(anchors) },
        source: fromExtraction ? "extracted" : "manual",
      })
      setNotice("Saved. Judges scoring this cohort now see this rubric.")
      setExtract(null)
      await load()
    } catch (e) {
      if (e instanceof ApiError) {
        setIssues(e.issues)
        setError(e.message)
      } else {
        setError(e instanceof Error ? e.message : "Save failed")
      }
    } finally {
      setSaving(false)
    }
  }

  const revert = async () => {
    setReverting(false)
    setSaving(true)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/rubric?cohort=${cohort}`, "DELETE")
      setNotice("Reverted. This cohort is back on its built-in rubric.")
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not revert")
    } finally {
      setSaving(false)
    }
  }

  if (loading && !data) return <Loading label="Loading the rubric" />

  if (!data || !draft) {
    return <EmptyState kind="failed" message={error ?? "No data"} onRetry={() => void load()} />
  }

  const failed = Boolean(error) || issues.length > 0
  const saveState: SaveState = saving ? "saving" : unsaved ? (failed ? "failed" : "unsaved") : notice ? "saved" : "clean"

  return (
    <div className="space-y-4">
      {frozen ? (
        <Notice tone="wait">
          <strong>Structure locked.</strong>{" "}
          {data.scorecardCount > 0
            ? `${data.scorecardCount} scorecard${data.scorecardCount === 1 ? " has" : "s have"} been recorded for this event.`
            : "Judging is closed for this event."}{" "}
          Totals are recalculated from the rubric every time anyone reads a score, so changing a scale, a weight or
          the scoring mode would silently rewrite scores that judges already gave. Those fields are read-only. Labels,
          guidance, score anchors and the display order can still be edited: they carry no arithmetic.
        </Notice>
      ) : (
        <Notice tone="info">
          No scores recorded yet, so the whole rubric is editable. It locks to labels only the moment the first judge
          saves a card.
        </Notice>
      )}

      <Panel title="Live rubric">
        <div className="lab-actions justify-between">
          <p className="min-w-0 text-sm text-[var(--adm-text-2)]">
            {data.source === "database" ? (
              <>
                Custom rubric
                {data.provenance && (
                  <span className="text-[var(--adm-muted)]">
                    {" "}
                    · saved by {data.provenance.updatedByEmail} ·{" "}
                    {new Date(data.provenance.updatedAt).toLocaleString("en-KE", { dateStyle: "short", timeStyle: "short" })}
                    {data.provenance.source === "extracted" && " · drafted from a paste"}
                  </span>
                )}
              </>
            ) : (
              <>
                Built-in rubric: {data.builtInLabel}
                <span className="text-[var(--adm-muted)]"> · saving below overrides it for this event</span>
              </>
            )}
          </p>
          {data.source === "database" && (
            <button type="button" className="adm-btn" data-variant="danger" onClick={() => setReverting(true)} disabled={saving || frozen}>
              <RotateCcw className="h-4 w-4" aria-hidden /> Revert to built-in
            </button>
          )}
        </div>
      </Panel>

      <Panel title="Paste the panel's rubric">
        <div className="space-y-3">
          <p className="text-sm text-[var(--adm-muted)]">
            A Google Form, a table from a doc, an email. Claude proposes the structure; nothing is saved until you press
            Save.
          </p>
          <textarea
            aria-label="Rubric text to read"
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            rows={5}
            placeholder="Problem definition, 10 points. A clear, specific, high-value problem."
            className="adm-input"
          />
          <div className="lab-actions">
            <button type="button" onClick={runExtract} disabled={extracting || paste.trim().length < 20} className="adm-btn">
              {extracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {extracting ? "Reading" : "Extract criteria"}
            </button>
            <span className="lab-meta">{paste.length.toLocaleString()} characters</span>
          </div>

          {extractError && <Notice tone="fail">{extractError}</Notice>}

          {extract && (
            <Notice tone="info">
              <p>
                Scoring mode read as <strong>{extract.draft.scoring}</strong>. {extract.scoringReasoning}
              </p>
              {extract.notes.length > 0 && (
                <ul className="ml-4 list-disc">
                  {extract.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              )}
              {!extract.valid && <p>The draft below needs fixing before it will save; the problems are marked on the fields.</p>}
              <p>Drafted by {extract.model}. Check every number against the paste before saving.</p>
            </Notice>
          )}
        </div>
      </Panel>

      <Panel title="Scoring">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Rubric label (shown to judges)"
              value={draft.label}
              error={issueFor("label")}
              onChange={(e) => setDraft({ ...draft, label: e.target.value })}
            />
            <Select
              label="Scoring"
              value={draft.scoring}
              disabled={frozen}
              onChange={(e) => setScoring(e.target.value as ScoringMode)}
              help={draft.scoring === "points" ? "Weight is locked to max: the raw score is the points." : "Bottom of each scale earns zero."}
              options={[
                { value: "normalized", label: "Normalized: weights out of 100" },
                { value: "points", label: "Points: raw score is the points" },
              ]}
            />
          </div>
          <p className="lab-meta">
            <span>Maximum total <b>{maxTotal}</b></span>
            <span data-tone={weightsOff ? "wait" : undefined}>
              Weights sum to {weightSum}
              {draft.scoring === "normalized" && " (target 100)"}
            </span>
            <span>
              {draft.criteria.length} criteri{draft.criteria.length === 1 ? "on" : "a"}
            </span>
          </p>
          {weightsOff && (
            <Notice tone="wait">
              Weights sum to {weightSum}, not 100. Totals are still quoted out of 100, so full marks everywhere would reach{" "}
              {weightSum}. This will save: an intentional {weightSum} is a legitimate rubric, and only you can tell that
              from a typo.
            </Notice>
          )}
        </div>
      </Panel>

      <div className="lab-grid">
        {draft.criteria.map((c, i) => (
          <Panel key={i} title={`Criterion ${i + 1}`}>
            <div className="space-y-3">
              <Field label="Label" value={c.label} error={issueFor(`criteria.${i}.label`)} onChange={(e) => setCriterion(i, { label: e.target.value })} />
              <Field
                label="Key"
                value={c.key}
                disabled={frozen}
                placeholder="problem"
                error={issueFor(`criteria.${i}.key`)}
                onChange={(e) => setCriterion(i, { key: e.target.value })}
              />
              <label className="adm-field">
                <span className="text-[13px] font-mono text-[var(--adm-text-2)]">Guidance (what the judge looks at)</span>
                <textarea className="adm-input" rows={3} value={c.guidance} onChange={(e) => setCriterion(i, { guidance: e.target.value })} />
                {issueFor(`criteria.${i}.guidance`) && <small role="alert">{issueFor(`criteria.${i}.guidance`)}</small>}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["min", "Min"],
                    ["max", "Max"],
                    ["weight", draft.scoring === "points" ? "Points" : "Weight"],
                  ] as const
                ).map(([field, label]) => (
                  <Field
                    key={field}
                    label={label}
                    type="number"
                    value={c[field]}
                    disabled={frozen || (field === "weight" && draft.scoring === "points")}
                    error={issueFor(`criteria.${i}.${field}`)}
                    onChange={(e) => setCriterion(i, { [field]: Number(e.target.value) })}
                  />
                ))}
              </div>
              <div className="lab-actions">
                <button type="button" className="adm-btn" data-icon onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${c.label || c.key} up`}>
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" className="adm-btn" data-icon onClick={() => move(i, 1)} disabled={i === draft.criteria.length - 1} aria-label={`Move ${c.label || c.key} down`}>
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button type="button" className="adm-btn ml-auto" data-variant="danger" onClick={() => removeCriterion(i)} disabled={frozen} aria-label={`Remove ${c.label || c.key}`}>
                  <Trash2 className="h-4 w-4" /> Remove
                </button>
              </div>
            </div>
          </Panel>
        ))}
      </div>
      <button type="button" onClick={addCriterion} disabled={frozen} className="adm-btn">
        <Plus className="h-4 w-4" aria-hidden /> Add criterion
      </button>

      <Panel title="Score anchors (optional)">
        <div className="space-y-2">
          <p className="text-sm text-[var(--adm-muted)]">
            Text shown beside each score so judges calibrate the same way. Leave empty for a long scale: ten anchors on a
            1-10 scale is noise.
          </p>
          {anchors.map((row, i) => (
            <div key={i} className="flex gap-2">
              <input
                type="number"
                value={row.value}
                aria-label="Score value"
                onChange={(e) => setAnchors(anchors.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)))}
                className="adm-input !w-20 flex-none"
              />
              <input
                value={row.text}
                aria-label="Anchor text"
                placeholder="Not shown / insufficient"
                onChange={(e) => setAnchors(anchors.map((r, j) => (j === i ? { ...r, text: e.target.value } : r)))}
                className="adm-input"
              />
              <button type="button" className="adm-btn flex-none" data-icon onClick={() => setAnchors(anchors.filter((_, j) => j !== i))} aria-label="Remove anchor">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button type="button" className="adm-btn" onClick={() => setAnchors([...anchors, { value: "", text: "" }])}>
            <Plus className="h-4 w-4" aria-hidden /> Add anchor
          </button>
          {issues
            .filter((i) => i.path[0] === "scoreLabels")
            .map((i) => (
              <p key={i.path.join(".")} data-tone="fail" className="text-sm">
                {i.message}
              </p>
            ))}
        </div>
      </Panel>

      {(error || unplacedIssues.length > 0) && (
        <Notice tone="fail">
          {error && <p>{error}</p>}
          {unplacedIssues.length > 0 && (
            <ul className="ml-4 list-disc">
              {unplacedIssues.map((i) => (
                <li key={`${i.path.join(".")}-${i.message}`}>
                  {i.path.length > 0 && <span>{i.path.join(".")}: </span>}
                  {i.message}
                </li>
              ))}
            </ul>
          )}
        </Notice>
      )}
      {notice && !unsaved && <Notice tone="go">{notice}</Notice>}

      {/* A built-in rubric can be saved unchanged, to pin it to this event. */}
      {saveState === "clean" && data.source !== "database" && (
        <button type="button" className="adm-btn" onClick={save}>Save as this event&apos;s rubric</button>
      )}
      <SaveBar state={saveState} onSave={save} onDiscard={load} />

      <ConfirmDialog
        open={reverting}
        danger
        title="Revert to the built-in rubric?"
        description={`The custom rubric for ${cohort} is deleted and judges see "${data.builtInLabel}" instead. This cannot be undone.`}
        confirmLabel="Revert"
        onCancel={() => setReverting(false)}
        onConfirm={() => void revert()}
      />
    </div>
  )
}
