"use client"

import { useState } from "react"
import type { AnnouncementSelection } from "./results-shared"
import { AwaitingScoreSection } from "./AwaitingScoreSection"
import { PublishPanel } from "./PublishPanel"
import { CorrectionPanel } from "./CorrectionPanel"
import { ReviewsSection } from "./ReviewsSection"
import { PreviewEmailPanel, NotifyPanel } from "./NotifyPanel"
import { ExportPanel } from "./ExportPanel"

export function ResultsTab({ cohort }: { cohort: string }) {
  const [announcement, setAnnouncement] = useState<AnnouncementSelection>({
    mode: "podium",
    announcedTeamIds: [],
    announcedTrackWinnerIds: [],
    confirmPodium: false,
  })

  return (
    <div className="space-y-6">
      <AwaitingScoreSection cohort={cohort} />
      <div className="border-t border-border-default pt-6">
        <PublishPanel cohort={cohort} onAnnouncementChange={setAnnouncement} />
      </div>
      <div className="border-t border-border-default pt-6">
        <ReviewsSection cohort={cohort} />
      </div>
      <div className="border-t border-border-default pt-6">
        <PreviewEmailPanel
          cohort={cohort}
          announcementMode={announcement.mode}
          announcedTeamIds={announcement.announcedTeamIds}
          announcedTrackWinnerIds={announcement.announcedTrackWinnerIds}
        />
      </div>
      <div className="border-t border-border-default pt-6">
        <NotifyPanel cohort={cohort} />
      </div>
      <div className="border-t border-border-default pt-6">
        <CorrectionPanel cohort={cohort} />
      </div>
      <div className="border-t border-border-default pt-6">
        <ExportPanel cohort={cohort} />
      </div>
    </div>
  )
}
