"use client"

/**
 * Inline "Add person" form for one team tile on the Teams tab. Two modes:
 * place an existing unassigned participant, or enter a brand-new person. The
 * form only collects input and reports errors; the parent owns the API calls
 * (create + move) so every write funnels through one place.
 */

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { Field, Select } from "@/components/admin/ui/Field"
import { validateNewPerson, type PersonView } from "./teamsView"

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

const EMPTY_DRAFT: NewPersonDraft = { fullName: "", email: "", primaryRole: "", phone: "" }

/** Form body for adding one person to a team; closes itself on success. */
export function AddPersonForm(props: AddPersonFormProps) {
  const { teamName, unassigned, disabled, onPlaceExisting, onCreateAndPlace, onClose } = props
  const [mode, setMode] = useState<"existing" | "new">(unassigned.length > 0 ? "existing" : "new")
  const [existingId, setExistingId] = useState("")
  const [draft, setDraft] = useState<NewPersonDraft>(EMPTY_DRAFT)
  const [error, setError] = useState<string | null>(null)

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
      className="mt-2 space-y-3 rounded border border-[var(--adm-line)] bg-[var(--adm-ground)] p-3"
    >
      <div role="group" aria-label="Who to add" className="lab-chips">
        {(["existing", "new"] as const).map((value) => (
          <button
            key={value}
            type="button"
            className="adm-btn"
            aria-pressed={mode === value}
            disabled={disabled}
            onClick={() => {
              setMode(value)
              setError(null)
            }}
          >
            {value === "existing" ? "Unassigned person" : "New person"}
          </button>
        ))}
      </div>

      {mode === "existing" ? (
        <Select
          label="Person"
          value={existingId}
          disabled={disabled}
          onChange={(e) => setExistingId(e.target.value)}
          options={[
            { value: "", label: unassigned.length === 0 ? "Nobody is unassigned" : "Choose a person" },
            ...unassigned.map((p) => ({ value: p.id, label: `${p.fullName} · ${p.primaryRole}` })),
          ]}
        />
      ) : (
        FIELDS.map(({ key, label, type, required }) => (
          <Field
            key={key}
            label={label}
            type={type}
            required={required}
            value={draft[key]}
            disabled={disabled}
            onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
          />
        ))
      )}

      {error && (
        <p role="alert" data-tone="fail" className="text-sm">
          {error}
        </p>
      )}

      <div className="lab-actions">
        <button type="submit" disabled={disabled} className="adm-btn" data-variant="primary">
          {disabled && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Add to team
        </button>
        <button type="button" onClick={onClose} disabled={disabled} className="adm-btn" data-variant="ghost">
          Cancel
        </button>
      </div>
    </form>
  )
}

const FIELDS: { key: keyof NewPersonDraft; label: string; type: string; required: boolean }[] = [
  { key: "fullName", label: "Full name", type: "text", required: true },
  { key: "email", label: "Email", type: "email", required: true },
  { key: "primaryRole", label: "Primary role", type: "text", required: true },
  { key: "phone", label: "Phone (optional)", type: "tel", required: false },
]
