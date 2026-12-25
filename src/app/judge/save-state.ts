/** What the scorecard says about the open sheet. A failed save must say so. */
export type SaveTone = "failed" | "saving" | "unsaved" | "saved" | "none"

export function saveState(input: {
  saving: boolean
  failed: boolean
  dirty: boolean
  savedAtLabel: string | null
}): { tone: SaveTone; label: string } {
  if (input.saving) return { tone: "saving", label: "Saving…" }
  if (input.failed) return { tone: "failed", label: "Save failed" }
  if (input.dirty) return { tone: "unsaved", label: "Not saved yet" }
  if (input.savedAtLabel) return { tone: "saved", label: `Saved ${input.savedAtLabel}` }
  return { tone: "none", label: "Not scored" }
}
