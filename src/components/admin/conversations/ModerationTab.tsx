"use client"

import { ModerationQueue } from "./ModerationQueue"

/** Moderation tab: both questions and contributions for this event, combined. */
export function ModerationTab({ eventId }: { eventId: string }) {
  return (
    <div className="bg-bg-secondary border border-border-default rounded-lg p-4">
      <h2 className="text-[11px] font-body font-semibold text-text-faint uppercase tracking-wider mb-3">
        Moderation Queue
      </h2>
      <ModerationQueue eventId={eventId} />
    </div>
  )
}
