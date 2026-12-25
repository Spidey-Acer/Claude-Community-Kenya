import type { EventDeleteImpact } from "@/lib/admin/events"

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** What the delete dialog lists: only what there is. */
export function goesWithEvent({ deleted, unlinked }: EventDeleteImpact): string[] {
  const rows: [number, string, string?, string?][] = [
    [deleted.guests, "guest list entry", "guest list entries", " deleted"],
    [deleted.questionSessions, "question session", undefined, " deleted"],
    [deleted.questions, "question", undefined, " deleted"],
    [deleted.contributions, "contribution", undefined, " deleted"],
    [deleted.conversationsPages, "Conversations page", undefined, " deleted"],
    [unlinked.photos, "photo", undefined, " kept, but in no album"],
    [unlinked.communitySubmissions, "community submission", undefined, " kept, unlinked"],
    [unlinked.conversationsLinks + unlinked.cohortLinks, "Impact Lab link", undefined, " removed"],
    [unlinked.demoRequests, "demo request", undefined, " kept"],
  ]
  return rows.filter(([n]) => n > 0).map(([n, one, many, after]) => count(n, one, many) + after)
}
