import { eventEnd } from "@/lib/event-dates"

/** A conversation takes answers until this long after its event ends. */
export const CONVERSATION_OPEN_DAYS = 14

export function isConversationOver(date: Date, time?: string | null): boolean {
  const end = eventEnd(date, time)
  return end !== null && Date.now() > end.getTime() + CONVERSATION_OPEN_DAYS * 24 * 60 * 60 * 1000
}
