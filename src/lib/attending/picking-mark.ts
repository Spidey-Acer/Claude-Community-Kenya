/**
 * Remembers, in this tab only, that the photo picker is open. A phone short of
 * memory can close the page behind the picker; the page then loads afresh and
 * the chosen photo is gone without a word. If the mark is still there when the
 * page opens, that is what happened. It holds no name and no photo.
 */
const KEY = "cck-card-picking"

export const PAGE_CLOSED =
  "Your phone closed this page while you were choosing a photo, so the photo did not arrive. Close your other apps, then add it again."

// Storage can be switched off in the browser; the card works without the mark.
export function markPicking(): void {
  try {
    sessionStorage.setItem(KEY, "1")
  } catch {}
}

export function clearPicking(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {}
}

/** True once after the page was closed behind the picker. */
export function takePicking(): boolean {
  try {
    const marked = sessionStorage.getItem(KEY) !== null
    sessionStorage.removeItem(KEY)
    return marked
  } catch {
    return false
  }
}
