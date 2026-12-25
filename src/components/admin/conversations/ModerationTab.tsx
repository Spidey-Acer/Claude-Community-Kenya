"use client"

import { ModerationQueue } from "./ModerationQueue"

/** Moderation tab: both questions and contributions for this event, combined. */
export function ModerationTab({ eventId }: { eventId: string }) {
  return (
    <div className="adm-panel p-4">
      <h2 className="text-[13px] font-mono font-semibold text-[var(--adm-muted)] mb-3">
        Moderation Queue
      </h2>
      <ModerationQueue eventId={eventId} />
    </div>
  )
}
