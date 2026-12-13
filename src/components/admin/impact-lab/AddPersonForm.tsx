"use client"

/**
 * Inline "Add person" form for one team tile on the Teams tab. Two modes:
 * place an existing unassigned participant, or enter a brand-new person. The
 * form only collects input and reports errors; the parent owns the API calls
 * (create + move) so every write funnels through one place.
 */

import { useId, useState } from "react"
import { Loader2 } from "lucide-react"
import { validateNewPerson, type PersonView } from "./teamsView"
import { UsSelect } from "@/components/uistacks/UsSelect";

/** Fields collected for a brand-new participant. */
export interface NewPersonDraft {
  fullName: string
  email: string
  primaryRole: string
  phone: string
}

interface AddPersonFormProps {
  teamName: string
  unassigned: PersonView[]
  /** Disables every control while any write is in flight. */
  disabled: boolean
  onPlaceExisting: (participantId: string) => Promise<void>
  onCreateAndPlace: (draft: NewPersonDraft) => Promise<void>
  onClose: () => void
}

const FIELD_CLASS =
  "w-full bg-bg-card border border-border-default rounded px-2 py-1 text-[11px] font-body text-text-secondary disabled:opacity-40"
const LABEL_CLASS = "block text-[10px] font-body uppercase tracking-wider text-text-faint mb-0.5"
const EMPTY_DRAFT: NewPersonDraft = { fullName: "", email: "", primaryRole: "", phone: "" }

/** Form body for adding one person to a team; closes itself on success. */
export function AddPersonForm(props: AddPersonFormProps) {
  const { teamName, unassigned, disabled, onPlaceExisting, onCreateAndPlace, onClose } = props
  const [mode, setMode] = useState<"existing" | "new">(unassigned.length > 0 ? "existing" : "new")
  const [existingId, setExistingId] = useState("")
  const [draft, setDraft] = useState<NewPersonDraft>(EMPTY_DRAFT)
  const [error, setError] = useState<string | null>(null)
  const baseId = useId()

  async function submit() {
    setError(null)
    try {
      if (mode === "existing") {
        if (existingId === "") return setError("Pick someone to add")
        await onPlaceExisting(existingId)
      } else {
        const problem = validateNewPerson(draft)
        if (problem) return setError(problem)
        await onCreateAndPlace(draft)
      }
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong")
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      aria-label={`Add a person to ${teamName}`}
      className="space-y-2 rounded border border-border-default bg-bg-primary p-2"
    >
      <div role="group" aria-label="Who to add" className="flex gap-1">
        {(["existing", "new"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            disabled={disabled}
            onClick={() => {
              setMode(value)
              setError(null)
            }}
            className={`rounded border px-2 py-0.5 text-[10px] font-body disabled:opacity-40 ${
              mode === value
                ? "border-green-primary/40 bg-green-primary/10 text-green-primary"
                : "border-border-default text-text-dim hover:text-text-secondary"
            }`}
          >
            {value === "existing" ? "Unassigned person" : "New person"}
          </button>
        ))}
      </div>

      {mode === "existing" ? (
        <div>
          <label htmlFor={`${baseId}-existing`} className={LABEL_CLASS}>
            Person
          </label>
          <UsSelect
            id={`${baseId}-existing`}
            value={existingId}
            disabled={disabled}
            onChange={(e) => setExistingId(e.target.value)}
            className={FIELD_CLASS}
          >
            <option value="">{unassigned.length === 0 ? "Nobody is unassigned" : "Select…"}</option>
            {unassigned.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} · {p.primaryRole}
              </option>
            ))}
          </UsSelect>
        </div>
      ) : (
        <NewPersonFields baseId={baseId} draft={draft} disabled={disabled} onChange={setDraft} />
      )}

      {error && (
        <p role="alert" className="text-[10px] font-body text-red">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={disabled}
          className="flex items-center gap-1.5 rounded border border-green-primary/30 bg-green-primary/10 px-2.5 py-1 text-[10px] font-body text-green-primary hover:bg-green-primary/20 disabled:opacity-40"
        >
          {disabled && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
          Add to team
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={disabled}
          className="px-2.5 py-1 text-[10px] font-body text-text-dim hover:text-text-secondary disabled:opacity-40"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

interface NewPersonFieldsProps {
  baseId: string
  draft: NewPersonDraft
  disabled: boolean
  onChange: (next: NewPersonDraft) => void
}

const FIELDS: { key: keyof NewPersonDraft; label: string; type: string; required: boolean }[] = [
  { key: "fullName", label: "Full name", type: "text", required: true },
  { key: "email", label: "Email", type: "email", required: true },
  { key: "primaryRole", label: "Primary role", type: "text", required: true },
  { key: "phone", label: "Phone (optional)", type: "tel", required: false },
]

/** The four text inputs of the "New person" mode. */
function NewPersonFields({ baseId, draft, disabled, onChange }: NewPersonFieldsProps) {
  return (
    <div className="grid grid-cols-1 gap-2">
      {FIELDS.map(({ key, label, type, required }) => (
        <div key={key}>
          <label htmlFor={`${baseId}-${key}`} className={LABEL_CLASS}>
            {label}
          </label>
          <input
            id={`${baseId}-${key}`}
            type={type}
            required={required}
            value={draft[key]}
            disabled={disabled}
            onChange={(e) => onChange({ ...draft, [key]: e.target.value })}
            className={FIELD_CLASS}
          />
        </div>
      ))}
    </div>
  )
}
