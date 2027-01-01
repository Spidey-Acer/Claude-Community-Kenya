/**
 * The draft kept on the phone, as it may fill a signed-in account's form: one
 * typed under another email, or under none, may belong to whoever used the
 * phone before.
 * Client-safe: no imports.
 */
export function draftForAccount(draft: Record<string, string>, email: string): Record<string, string> {
  const typed = draft.email?.trim().toLowerCase()
  return typed === email ? draft : {}
}

/** The entry's own fields, as against who is typing and the codes. */
export const ANSWER_KEYS = ["projectName", "story", "fix", "workflow", "works", "video", "link", "code", "more"]

/**
 * What to show when a saved entry is opened on a phone that holds a draft, and
 * which of the two that is (null when there is nothing to choose between).
 */
export function draftOverSaved(
  draft: Record<string, string>,
  email: string,
  saved: Record<string, string>,
  updatedAt: string | null
): { values: Record<string, string>; shown: "draft" | "saved" | null } {
  const differs =
    draft.email?.trim().toLowerCase() === email &&
    ANSWER_KEYS.some((key) => draft[key] !== undefined && draft[key].trim() !== (saved[key] ?? ""))
  if (!differs) return { values: saved, shown: null }
  const newer = !updatedAt || Number(draft.savedAt ?? 0) > Date.parse(updatedAt)
  return newer ? { values: { ...saved, ...draft }, shown: "draft" } : { values: saved, shown: "saved" }
}
