"use client"

import { useCallback, useState, type ReactNode } from "react"
import { ChevronDown, ChevronRight } from "lucide-react"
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

  // Results out or not decides which step is open until the organiser picks one.
  const [published, setPublished] = useState<boolean | null>(null)
  const [justPublished, setJustPublished] = useState(false)
  const [chosen, setChosen] = useState<Record<string, boolean>>({})
  const onStatus = useCallback((next: boolean) => {
    setPublished((previous) => {
      if (previous === false && next) setJustPublished(true)
      return next
    })
  }, [])
  const nextStep = published === null ? null : published ? "email" : "publish"

  const fold = (id: string, title: string, children: ReactNode) => (
    <Fold
      title={title}
      open={chosen[id] ?? id === nextStep}
      onToggle={(open) => setChosen((prev) => ({ ...prev, [id]: open }))}
    >
      {children}
    </Fold>
  )
  // The panels that depend on publishing read it once, so they read again after it.
  const stage = justPublished ? "after" : "before"

  return (
    <div className="space-y-2">
      {fold("scores", "1. Teams awaiting a score", <AwaitingScoreSection cohort={cohort} />)}
      {fold(
        "publish",
        "2. Winners, checks and publish",
        <PublishPanel cohort={cohort} onAnnouncementChange={setAnnouncement} onStatus={onStatus} />
      )}
      {fold("reviews", "3. Team reviews", <ReviewsSection cohort={cohort} />)}
      {fold(
        "email",
        "4. Preview and send the email",
        <div className="space-y-6">
          <PreviewEmailPanel
            cohort={cohort}
            announcementMode={announcement.mode}
            announcedTeamIds={announcement.announcedTeamIds}
            announcedTrackWinnerIds={announcement.announcedTrackWinnerIds}
          />
          <NotifyPanel key={stage} cohort={cohort} />
        </div>
      )}
      {fold("correct", "5. Correct a published result", <CorrectionPanel key={stage} cohort={cohort} />)}
      {fold("export", "6. Export the record", <ExportPanel cohort={cohort} />)}
    </div>
  )
}

/** A folded step. Its content stays mounted, so it loads and keeps state while closed. */
function Fold({
  title,
  open,
  onToggle,
  children,
}: {
  title: string
  open: boolean
  onToggle: (open: boolean) => void
  children: ReactNode
}) {
  const Icon = open ? ChevronDown : ChevronRight
  return (
    <section className="lab-step">
      <h2>
        <button type="button" aria-expanded={open} onClick={() => onToggle(!open)}>
          <Icon size={16} aria-hidden="true" />
          {title}
        </button>
      </h2>
      <div className="lab-step-body" hidden={!open}>
        {children}
      </div>
    </section>
  )
}
