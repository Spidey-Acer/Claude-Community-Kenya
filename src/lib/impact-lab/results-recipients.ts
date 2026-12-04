/**
 * The one list of people the Impact Lab results email goes to.
 *
 * Publishing queues one `ImpactLabResultsEmail` row per entry of this list,
 * and the publish screen's dry-run shows `list.length` as its recipient
 * count. Both call `buildRecipientList`, so the number an organiser reads
 * before the click is the number of rows the click writes. It replaces a
 * count of participant ids, which said 93 when 77 distinct addresses existed.
 *
 * One address receives one email per run: participants who share an address
 * (a duplicate registration, a shared inbox) collapse to the lowest
 * participant id, so nobody is mailed the same results twice.
 */

/** The fields of an `ImpactLabParticipant` this list needs. */
export interface RecipientCandidate {
  id: string
  email: string | null | undefined
}

/** One queued results email: the participant it is filed under and the address it goes to. */
export interface QueuedRecipient {
  participantId: string
  /** Trimmed and lower-cased. */
  email: string
}

/**
 * Distinct, trimmed, lower-cased, non-empty addresses, each filed under the
 * lowest participant id that holds it, in participant-id order.
 */
export function buildRecipientList(participants: RecipientCandidate[]): QueuedRecipient[] {
  const byAddress = new Map<string, QueuedRecipient>()
  const ordered = [...participants].sort((a, b) => a.id.localeCompare(b.id))
  for (const participant of ordered) {
    const email = (participant.email ?? "").trim().toLowerCase()
    if (email === "" || byAddress.has(email)) continue
    byAddress.set(email, { participantId: participant.id, email })
  }
  return [...byAddress.values()]
}
