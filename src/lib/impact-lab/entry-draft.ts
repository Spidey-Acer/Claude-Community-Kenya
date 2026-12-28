/**
 * The draft kept on the phone, as it may fill a signed-in account's form: one
 * typed under another email belongs to whoever used the phone before.
 * Client-safe: no imports.
 */
export function draftForAccount(draft: Record<string, string>, email: string): Record<string, string> {
  const typed = draft.email?.trim().toLowerCase()
  return typed && typed !== email ? {} : draft
}
