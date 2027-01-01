/**
 * How a builder is recognised on the voting page, which has no accounts.
 *
 * Two signed values, both naming one participant row and nothing else about
 * them: the key inside an emailed link, and the cookie it is exchanged for.
 * The link proves the mailbox on the entry, so it opens the entry form as well
 * (see the vote route's PUT). Each has its own purpose in the HMAC, so a
 * key cannot be used as a cookie or the other way round.
 */

import { createHash } from "node:crypto"
import { cookies } from "next/headers"
import { mac, same } from "./entry-access"

export const VOTE_COOKIE = "il_vote"

/** Long enough for a vote over a few days, whenever the link was asked for. */
export const VOTE_ACCESS_MAX_AGE_SECONDS = 60 * 60 * 24 * 7

/**
 * "vote-link" is the key in an email. The other two are the cookie: one from
 * such a link, one from an edit code. Only the first proves a mailbox, and only
 * it may reopen the entry after its code has been used on another phone.
 */
export type VoteAccessKind = "vote-link" | "vote-session" | "vote-session-by-link"

export function encodeVoteAccess(kind: VoteAccessKind, cohort: string, participantId: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ cohort, participantId, iat: Math.floor(now / 1000) }), "utf8").toString("base64url")
  return `${body}.${mac(kind, body).toString("base64url")}`
}

/** The participant a value vouches for in this cohort, or null. */
export function decodeVoteAccess(
  kind: VoteAccessKind,
  raw: string | undefined,
  cohort: string,
  now = Date.now()
): string | null {
  const [body, signature] = raw?.split(".") ?? []
  if (!body || !signature || !same(signature, mac(kind, body).toString("base64url"))) return null
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Record<string, unknown>
    if (parsed.cohort !== cohort || typeof parsed.participantId !== "string" || typeof parsed.iat !== "number") return null
    const age = now / 1000 - parsed.iat
    return age < -60 || age > VOTE_ACCESS_MAX_AGE_SECONDS ? null : parsed.participantId
  } catch {
    return null
  }
}

/** Whoever this phone may vote as, however it signed in. */
export async function readVoteSession(cohort: string): Promise<string | null> {
  const raw = (await cookies()).get(VOTE_COOKIE)?.value
  return decodeVoteAccess("vote-session-by-link", raw, cohort) ?? decodeVoteAccess("vote-session", raw, cohort)
}

/** The same, only when it came from an emailed link. */
export async function readLinkedSession(cohort: string): Promise<string | null> {
  return decodeVoteAccess("vote-session-by-link", (await cookies()).get(VOTE_COOKIE)?.value, cohort)
}

/**
 * The entries in this voter's own order, the same each time they look. The
 * first few on a long list get the most votes, so no entry may be first for
 * everybody.
 */
export function orderForVoter(voterId: string, teamIds: readonly string[]): string[] {
  const key = (id: string) => createHash("sha256").update(`${voterId}:${id}`).digest("hex")
  return [...teamIds].map((id) => [key(id), id]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, id]) => id)
}
