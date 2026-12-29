/**
 * Called before an account signs out. Two people share a phone on the night, so
 * the typed draft and the entry cookie must not stay behind for the next one.
 * Never throws: signing out has to happen regardless.
 */

import { csrfHeaders } from "@/lib/csrf-client"

export async function forgetEntry(): Promise<void> {
  try {
    const store = window.localStorage
    const drafts = Array.from({ length: store.length }, (_, i) => store.key(i)).filter((key) =>
      key?.startsWith("cck.entry.")
    )
    for (const key of drafts) store.removeItem(key as string)
  } catch {
    // Private mode: there is no stored draft to drop.
  }
  try {
    await fetch("/api/impact-lab/entry", { method: "DELETE", headers: await csrfHeaders() })
  } catch {
    // Offline: the account still wins over a cookie for another email.
  }
}
