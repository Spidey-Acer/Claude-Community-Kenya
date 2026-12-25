import { CircleCheck, CircleX, Clock, LoaderCircle } from "lucide-react"

export type SaveState = "clean" | "unsaved" | "saving" | "saved" | "failed"

const VIEW = {
  unsaved: ["wait", "Unsaved changes", Clock],
  saving: ["info", "Saving", LoaderCircle],
  saved: ["go", "Saved", CircleCheck],
  failed: ["fail", "Not saved", CircleX],
} as const

interface Props {
  state: SaveState
  /** Why it failed. */
  detail?: string
  onSave: () => void
  onDiscard?: () => void
  /** The word on the button when saving is not what it does. */
  saveLabel?: string
}

export function SaveBar({ state, detail, onSave, onDiscard, saveLabel = "Save" }: Props) {
  if (state === "clean") return null
  const [tone, label, Icon] = VIEW[state]
  const pending = state === "unsaved" || state === "failed"
  return (
    <div className="adm-savebar">
      <span role="status" data-tone={tone} className="flex items-center gap-2">
        <Icon size={16} aria-hidden="true" />
        {detail ? `${label}: ${detail}` : label}
      </span>
      <span className="flex gap-2">
        {onDiscard && pending && (
          <button type="button" className="adm-btn" data-variant="ghost" onClick={onDiscard}>Discard</button>
        )}
        {state !== "saved" && (
          <button type="button" className="adm-btn" data-variant="primary" disabled={state === "saving"} onClick={onSave}>
            {state === "failed" ? "Try again" : saveLabel}
          </button>
        )}
      </span>
    </div>
  )
}
