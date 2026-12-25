import { csrfToken } from "@/lib/csrf-client"

/** A refused or failed save: a sentence, and the field each complaint belongs to. */
export class AdminError extends Error {
  constructor(message: string, readonly fields: Record<string, string> = {}) {
    super(message)
  }
}

interface Reply {
  success?: boolean
  error?: string
  details?: { path?: (string | number)[]; message: string }[]
}

/** One admin write: CSRF token, JSON or form body, and the reply or an AdminError. */
export async function adminSend<T = unknown>(url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<T> {
  let res: Response
  let json: Reply
  try {
    const form = body instanceof FormData
    res = await fetch(url, {
      method,
      headers: { "x-csrf-token": await csrfToken(), ...(body !== undefined && !form ? { "Content-Type": "application/json" } : {}) },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    })
    json = (await res.json().catch(() => ({}))) as Reply
  } catch {
    throw new AdminError("Could not reach the server. Check the connection and try again.")
  }
  if (res.ok && json.success !== false) return json as T
  const fields = Object.fromEntries((json.details ?? []).map((d) => [String(d.path?.[0] ?? ""), d.message]))
  const first = json.details?.[0]
  throw new AdminError(first ? `${first.path?.join(".") ?? "Field"}: ${first.message}` : json.error || `The server refused (${res.status}).`, fields)
}
