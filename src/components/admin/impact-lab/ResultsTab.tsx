"use client"

import { useState } from "react"
import { AwaitingScoreSection } from "./results/AwaitingScoreSection"
import { AnnouncementSelection } from "./results/shared"
import { PublishPanel } from "./results/PublishPanel"
import { CorrectionPanel } from "./results/CorrectionPanel"
import { ReviewsSection } from "./results/ReviewsSection"
import { PreviewEmailPanel } from "./results/PreviewEmailPanel"
import { NotifyPanel } from "./results/NotifyPanel"
import { ExportPanel } from "./results/ExportPanel"

/**
 * Results tab — organiser-facing surfaces for closing out judging.
 *
 * Starts with the one section this program needs first: the teams the panel
 * never reached. The publish panel follows, then team reviews, then the email
 * preview panel, then the send panel — reviews sit above the preview because
 * the preview renders them, and the preview sits above send deliberately,
 * since it exists to be checked before pressing send; screen order should
 * teach that order of use. Each section is its own component rendered in a
 * simple stack, fetching its own data independently.
 */
export function ResultsTab({ cohort }: { cohort: string }) {
  // The announced selection lives here, not inside PublishPanel, because two
  // panels depend on it: the one that publishes and the one that previews
  // what publishing would send. While this state was private to PublishPanel,
  // the preview had no way to read it and rendered the score-only ranking —
  // so it showed a different champion and different track winners than the
  // email it was supposed to be previewing. Carries `mode` alongside the ids
  // (not just a bare id list) since "who" and "podium or per-track" are the
  // same decision — a preview built from the ids alone, defaulting to
  // podium, is exactly the shape that mislabelled Impact Lab 02's per-track
  // calls as an overall 1-2-3.
  const [announcement, setAnnouncement] = useState<AnnouncementSelection>({
    mode: "podium",
    announcedTeamIds: [],
    announcedTrackWinnerIds: [],
    confirmPodium: false,
  })

  return (
    <div className="space-y-6">
      <AwaitingScoreSection cohort={cohort} />
      <div className="border-t border-[var(--adm-line)] pt-6">
        <PublishPanel cohort={cohort} onAnnouncementChange={setAnnouncement} />
      </div>
      <div className="border-t border-[var(--adm-line)] pt-6">
        <ReviewsSection cohort={cohort} />
      </div>
      <div className="border-t border-[var(--adm-line)] pt-6">
        <PreviewEmailPanel
          cohort={cohort}
          announcementMode={announcement.mode}
          announcedTeamIds={announcement.announcedTeamIds}
          announcedTrackWinnerIds={announcement.announcedTrackWinnerIds}
        />
      </div>
      <div className="border-t border-[var(--adm-line)] pt-6">
        <NotifyPanel cohort={cohort} />
      </div>
      <div className="border-t border-[var(--adm-line)] pt-6">
        <CorrectionPanel cohort={cohort} />
      </div>
      <div className="border-t border-[var(--adm-line)] pt-6">
        <ExportPanel cohort={cohort} />
      </div>
    </div>
  )
}
