/** Builds the builders' vote emails for one event: who gets one, with which link. */

import { prisma } from "@/lib/prisma"
import { APP_URL, voteEmail, type BatchEmailItem, type VoteEmailKind } from "@/lib/email"
import { nairobiWhen } from "./event-format"
import type { VoteMailKind } from "./peer-vote"
import { encodeVoteAccess } from "./vote-access"
import type { VoteContext } from "./vote-store"

/** What decides which version of an email a builder gets. */
export interface EntryState {
  hasProof: boolean
  /** Whether they have said yes or no to the other builders reading their entry. */
  answered: boolean
}

/** Every version of an email that somebody can get, for reading and testing before it goes. */
export function voteMailVersions(kind: VoteMailKind): { who: string; state: EntryState }[] {
  const ready = { hasProof: true, answered: true }
  if (kind === "finish") {
    return [
      { who: "No video or link yet", state: { ...ready, hasProof: false } },
      { who: "Already has a video or link", state: ready },
    ]
  }
  if (kind === "nudge") {
    return [
      { who: "In the vote, but hasn't said whether voters can see it", state: { hasProof: true, answered: false } },
      { who: "No video or link yet", state: { hasProof: false, answered: true } },
      { who: "Both are missing", state: { hasProof: false, answered: false } },
    ]
  }
  return [{ who: "Everyone it goes to", state: ready }]
}

type Ready = VoteContext & { vote: NonNullable<VoteContext["vote"]> }

/**
 * One email. Without a participant its link only opens the page, signed in as
 * nobody: that is what a preview or a test carries.
 *
 * The key travels after the `#`, which browsers never send, so it stays out of
 * server logs, and a mail scanner opening the link uses nothing up.
 */
export function buildVoteEmail(
  context: Ready,
  kind: VoteEmailKind,
  to: string,
  participantId: string | null,
  { hasProof, answered }: EntryState,
  replyTo?: string
): BatchEmailItem {
  const { event, format, vote } = context
  const key = participantId ? `#key=${encodeVoteAccess("vote-link", event.cohort, participantId)}` : ""
  return voteEmail({
    kind,
    to,
    eventName: event.titleAccent || event.name,
    mark: format.peerVote.mark,
    voteUrl: `${APP_URL}/vote/${event.cohort}${key}`,
    entriesClose: nairobiDate((context.entriesCloseAt ?? new Date(vote.openAt)).toISOString()),
    voteCloses: nairobiDate(vote.closeAt),
    hasProof,
    answered,
    replyTo,
  })
}

/** Always names the day: an email is read on another day than it was written. */
function nairobiDate(iso: string): string {
  return nairobiWhen(iso, new Date(0))
}

/** Every address on these teams, with the team each belongs to. */
export async function voteRecipients(
  context: VoteContext,
  teamIds: readonly string[]
): Promise<{ teamId: string; participantId: string; email: string }[]> {
  const wanted = new Set(teamIds)
  const teamOf = new Map(
    context.teams.filter((team) => wanted.has(team.id)).flatMap((team) => team.memberIds.map((id) => [id, team.id]))
  )
  const people = await prisma.impactLabParticipant.findMany({
    where: { cohort: context.event.cohort, id: { in: [...teamOf.keys()] } },
    select: { id: true, email: true },
  })
  return people.map((person) => ({ teamId: teamOf.get(person.id)!, participantId: person.id, email: person.email }))
}
