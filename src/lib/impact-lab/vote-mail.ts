/** Builds the builders' vote emails for one event: who gets one, with which link. */

import { prisma } from "@/lib/prisma"
import { APP_URL, voteEmail, type BatchEmailItem, type VoteEmailKind } from "@/lib/email"
import { nairobiWhen } from "./event-format"
import { votePhase } from "./peer-vote"
import { encodeVoteAccess } from "./vote-access"
import type { VoteContext } from "./vote-store"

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
  replyTo?: string
): BatchEmailItem {
  const { event, format, vote } = context
  const now = new Date()
  const key = participantId ? `#key=${encodeVoteAccess("vote-link", event.cohort, participantId)}` : ""
  return voteEmail({
    kind,
    to,
    eventName: event.titleAccent || event.name,
    mark: format.peerVote.mark,
    voteUrl: `${APP_URL}/vote/${event.cohort}${key}`,
    opens: votePhase(vote, now) === "before" ? nairobiDate(vote.openAt) : null,
    closes: nairobiDate(vote.closeAt),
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
