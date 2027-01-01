/**
 * Access for the short entry form, which has no accounts.
 *
 * Three signed values, all derived from the server's secret so nothing new
 * is stored and nothing has to be configured before a night:
 *
 * - the event code: read out in the room, so a stranger with the link cannot
 *   file entries;
 * - the edit code: given to a builder after they save, so they can reopen
 *   their own entry on another phone;
 * - the session cookie: keeps that phone signed in to that one entry.
 *
 * The edit code and the cookie are both bound to the participant row's random
 * entryKey, so changing the key shuts out everyone who held the old ones.
 *
 * Each HMAC input starts with its own purpose, so no value here can stand in
 * for another, or for the judge cookie signed with the same secret.
 */

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"

export const ENTRY_COOKIE = "il_entry"

/** Covers a 5 PM to 8 AM night with room to spare. */
export const ENTRY_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24

/** No 0/O, 1/I/L: these are read off one phone and typed into another. */
const EDIT_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
const EDIT_CODE_LENGTH = 6

/** Shared with vote-access.ts, which has purposes of its own. */
export function mac(purpose: string, value: string): Buffer {
  const key = process.env.AUTH_SECRET || process.env.CSRF_SECRET
  if (!key) throw new Error("Entry access is not configured: AUTH_SECRET is not set")
  return createHmac("sha256", key).update(`il-entry:${purpose}:${value}`).digest()
}

export function same(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

/** The eight-digit code organisers read out for this event. */
export function eventCode(cohort: string): string {
  return String(mac("event", cohort).readUInt32BE(0) % 100_000_000).padStart(8, "0")
}

export function eventCodeMatches(cohort: string, input: string): boolean {
  return same(input.replace(/[\s-]/g, ""), eventCode(cohort))
}

/** "12345678" as "1234 5678", which is easier to read off a screen and type. */
export function spacedCode(code: string): string {
  return `${code.slice(0, 4)} ${code.slice(4)}`
}

export function newEntryKey(): string {
  return randomBytes(16).toString("base64url")
}

/** The builder's own code for reopening their entry. */
export function editCode(cohort: string, participantId: string, entryKey: string | null): string {
  const digest = mac("edit", `${cohort}:${participantId}:${entryKey ?? ""}`)
  let code = ""
  for (let i = 0; i < EDIT_CODE_LENGTH; i++) {
    code += EDIT_CODE_ALPHABET[digest[i] % EDIT_CODE_ALPHABET.length]
  }
  return code
}

export function editCodeMatches(cohort: string, participantId: string, entryKey: string | null, input: string): boolean {
  return same(input.replace(/[\s-]/g, "").toUpperCase(), editCode(cohort, participantId, entryKey))
}

export interface EntrySession {
  participantId: string
  /** The row's key when this cookie was made. The caller checks it still is. */
  entryKey: string | null
}

/** Cookie value for one person's entry in one cohort. */
export function encodeEntrySession(
  cohort: string,
  participantId: string,
  entryKey: string | null,
  now = Date.now()
): string {
  const body = Buffer.from(
    JSON.stringify({ cohort, participantId, entryKey, iat: Math.floor(now / 1000) }),
    "utf8"
  ).toString("base64url")
  return `${body}.${mac("session", body).toString("base64url")}`
}

/** What a cookie value vouches for in this cohort, or null. */
export function decodeEntrySession(raw: string | undefined, cohort: string, now = Date.now()): EntrySession | null {
  if (!raw) return null
  const [body, signature] = raw.split(".")
  if (!body || !signature) return null
  if (!same(signature, mac("session", body).toString("base64url"))) return null
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Record<string, unknown>
    if (parsed.cohort !== cohort || typeof parsed.participantId !== "string") return null
    if (typeof parsed.iat !== "number") return null
    const age = now / 1000 - parsed.iat
    if (age < -60 || age > ENTRY_SESSION_MAX_AGE_SECONDS) return null
    const entryKey = typeof parsed.entryKey === "string" ? parsed.entryKey : null
    return { participantId: parsed.participantId, entryKey }
  } catch {
    return null
  }
}

/** Who this phone says it is for a cohort, or null. */
export async function readEntrySession(cohort: string): Promise<EntrySession | null> {
  const store = await cookies()
  return decodeEntrySession(store.get(ENTRY_COOKIE)?.value, cohort)
}
