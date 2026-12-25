"use client"

/**
 * The organiser's editor for a run's published judge panel.
 *
 * Lives in the Runs tab because that is where the judges are stored: on the
 * final run's `result` JSON, beside the roster lock. The whole list is edited
 * as a local draft and saved in one PATCH — an organiser typing four bios at
 * 4pm should not be firing a request per keystroke, and a whole-list write is
 * the only shape that makes reordering atomic.
 *
 * Kept out of RunDetail.tsx so that file stays about the roster.
 */

import { useState } from "react"
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"
import { Field, Select, Toggle } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { SaveBar, type SaveState } from "@/components/admin/ui/SaveBar"
import { apiSend } from "./api"
import { Notice } from "./Notice"
import { useUnsavedWarning } from "./useUnsavedWarning"
import {
  JUDGE_BIO_MAX,
  JUDGE_KIND_LABEL,
  JUDGE_LIST_MAX,
  JUDGE_NAME_MAX,
  JUDGE_ORGANISATION_MAX,
  JUDGE_TITLE_MAX,
  type Judge,
  type JudgeKind,
  type JudgeSignInMode,
} from "@/lib/impact-lab/roster"

const KINDS: JudgeKind[] = ["panel", "domain", "guest"]

interface RunJudgesPanelProps {
  runId: string
  /** The list as currently stored on the run, from the parent's loaded detail. */
  initialJudges: Judge[]
  /** The sign-in mode as currently stored on the run. */
  initialSignIn: JudgeSignInMode
  /** Called with the saved list, so the parent's copy of the run stays current. */
  onSaved: (judges: Judge[]) => void
  /** Called with the saved mode, for the same reason. */
  onSignInSaved: (mode: JudgeSignInMode) => void
}

/** A blank row, with an id the server will accept and the browser can key on. */
function blankJudge(order: number): Judge {
  return {
    id: crypto.randomUUID(),
    name: "",
    title: "",
    organisation: "",
    bio: "",
    kind: "panel",
    order,
  }
}

/**
 * Renumber `order` to 1..N in array position, and drop the empty-string
 * optionals the form uses for "not filled in" — the API's schema rejects an
 * empty `photoUrl` as an invalid URL, and an empty organisation should be
 * absent rather than a blank line under every name.
 */
function forSave(draft: Judge[]): Judge[] {
  return draft.map((judge, index) => ({
    id: judge.id,
    name: judge.name.trim(),
    title: judge.title.trim(),
    bio: judge.bio.trim(),
    kind: judge.kind,
    order: index + 1,
    ...(judge.organisation?.trim() ? { organisation: judge.organisation.trim() } : {}),
    ...(judge.photoUrl?.trim() ? { photoUrl: judge.photoUrl.trim() } : {}),
  }))
}

export function RunJudgesPanel({
  runId,
  initialJudges,
  initialSignIn,
  onSaved,
  onSignInSaved,
}: RunJudgesPanelProps) {
  const [stored, setStored] = useState<Judge[]>(initialJudges)
  const [draft, setDraft] = useState<Judge[]>(initialJudges)
  const [signIn, setSignIn] = useState<JudgeSignInMode>(initialSignIn)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  /**
   * The toggle saves on the spot rather than joining the judges draft: an
   * organiser flipping it thirty seconds before judging must not have to
   * remember to press "Save judges" as well, and the API takes the two as
   * separate branches anyway.
   */
  async function saveSignIn(next: JudgeSignInMode) {
    const previous = signIn
    setSignIn(next)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${runId}`, "PATCH", { judgeSignIn: next })
      onSignInSaved(next)
    } catch (e) {
      setSignIn(previous)
      setError(e instanceof Error ? e.message : "Failed to save the sign-in mode")
    }
  }

  /** Apply a partial edit to one row, leaving every other row untouched. */
  function update(index: number, patch: Partial<Judge>) {
    setSaved(false)
    setDraft((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  /** Swap a row with its neighbour. `delta` is -1 for up, +1 for down. */
  function reorder(index: number, delta: number) {
    const target = index + delta
    if (target < 0 || target >= draft.length) return
    setSaved(false)
    setDraft((rows) => {
      const next = [...rows]
      const held = next[index]
      next[index] = next[target]
      next[target] = held
      return next
    })
  }

  function remove(index: number) {
    setSaved(false)
    setDraft((rows) => rows.filter((_, i) => i !== index))
  }

  const unsaved = JSON.stringify(draft) !== JSON.stringify(stored)
  useUnsavedWarning(unsaved)
  const saveState: SaveState = saving ? "saving" : unsaved ? (error ? "failed" : "unsaved") : saved ? "saved" : "clean"

  async function save() {
    setSaving(true)
    setError(null)
    setSaved(false)
    const judges = forSave(draft)
    // Caught here rather than by the API's 400 so the organiser gets a message
    // naming the row, not a zod issue list.
    const blank = judges.findIndex((judge) => !judge.name || !judge.title)
    if (blank >= 0) {
      setError("Judge " + (blank + 1) + " needs a name and a title")
      setSaving(false)
      return
    }
    try {
      await apiSend(`/api/admin/impact-lab/runs/${runId}`, "PATCH", { judges })
      setDraft(judges)
      setStored(judges)
      onSaved(judges)
      setSaved(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save the judges")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel title={`Judges (${draft.length})`}>
      <details className="lab-fold">
        <summary>Edit who is on the panel</summary>
        <div className="space-y-3 pt-2">
          <p className="text-sm text-[var(--adm-muted)]">
            Shown to participants on their dashboard, on the public event page, and in the judges&rsquo; brief. Save
            writes the whole list.
          </p>

          <div>
            <Toggle
              label="Judges pick themselves from this list; no free-text names"
              checked={signIn === "roster"}
              onChange={(on) => void saveSignIn(on ? "roster" : "open")}
            />
            <p className="text-[13px] text-[var(--adm-muted)]">Off: judges type their own name at the door, as before.</p>
          </div>

          {draft.map((judge, index) => (
            <fieldset key={judge.id} className="min-w-0 space-y-3 rounded border border-[var(--adm-line)] p-3">
              <legend className="px-1 font-mono text-[13px] text-[var(--adm-muted)]">Judge {index + 1}</legend>
              <div className="lab-form">
                <Field label="Name" maxLength={JUDGE_NAME_MAX} value={judge.name} onChange={(e) => update(index, { name: e.target.value })} />
                <Field label="Title" maxLength={JUDGE_TITLE_MAX} value={judge.title} onChange={(e) => update(index, { title: e.target.value })} />
                <Field
                  label="Organisation"
                  maxLength={JUDGE_ORGANISATION_MAX}
                  value={judge.organisation ?? ""}
                  onChange={(e) => update(index, { organisation: e.target.value })}
                />
                <Select
                  label="Kind"
                  value={judge.kind}
                  onChange={(e) => update(index, { kind: e.target.value as JudgeKind })}
                  options={KINDS.map((kind) => ({ value: kind, label: JUDGE_KIND_LABEL[kind] }))}
                />
                <label className="adm-field lab-wide">
                  <span className="font-mono text-[13px] text-[var(--adm-text-2)]">
                    Bio ({judge.bio.length}/{JUDGE_BIO_MAX})
                  </span>
                  <textarea className="adm-input" rows={3} maxLength={JUDGE_BIO_MAX} value={judge.bio} onChange={(e) => update(index, { bio: e.target.value })} />
                </label>
                <div className="lab-wide">
                  <Field
                    label="Photo URL (https, optional)"
                    placeholder="https://"
                    value={judge.photoUrl ?? ""}
                    onChange={(e) => update(index, { photoUrl: e.target.value })}
                  />
                </div>
              </div>
              <div className="lab-actions">
                <button type="button" className="adm-btn" data-icon onClick={() => reorder(index, -1)} disabled={index === 0} aria-label={`Move judge ${index + 1} up`}>
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" className="adm-btn" data-icon onClick={() => reorder(index, 1)} disabled={index === draft.length - 1} aria-label={`Move judge ${index + 1} down`}>
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button type="button" className="adm-btn ml-auto" data-variant="danger" onClick={() => remove(index)} aria-label={`Remove judge ${index + 1}`}>
                  <Trash2 className="h-4 w-4" /> Remove
                </button>
              </div>
            </fieldset>
          ))}

          <button
            type="button"
            onClick={() => {
              setSaved(false)
              setDraft((rows) => [...rows, blankJudge(rows.length + 1)])
            }}
            disabled={draft.length >= JUDGE_LIST_MAX}
            className="adm-btn"
          >
            <Plus className="h-4 w-4" aria-hidden /> Add judge
          </button>
          {error && <Notice tone="fail">{error}</Notice>}
          <SaveBar
            state={saveState}
            onSave={save}
            onDiscard={() => {
              setDraft(stored)
              setError(null)
            }}
          />
        </div>
      </details>
    </Panel>
  )
}
