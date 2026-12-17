import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema"
import { Button, H1, LEAD, SectionHeading, WRAP } from "@/components/karibu/kit"
import { RecapGallery } from "@/components/karibu/RecapGallery"
import { HEALTH_LAB_COHORT } from "@/components/karibu/photos"
import { loadPublicPhotos } from "@/lib/hidden-photos"
import { SITE_CONFIG } from "@/lib/constants"
import { findPublicRecap } from "@/lib/impact-lab/public-recap-store"
import type { PublicRecap } from "@/lib/impact-lab/public-recap"

/**
 * The public recap of one Impact Lab cohort — the page the winners reel
 * points at ("The story of the tracks is on the site"). Server-rendered from
 * the run's published snapshot; nothing here is hardcoded copy for any one
 * cohort. See `findPublicRecap` for exactly what may reach this page and
 * `src/lib/impact-lab/public-recap.ts` for why.
 *
 * Never cached: an organiser's post-publish correction to a snapshot must
 * show on the next load, the same reasoning as the private result card.
 */
export const dynamic = "force-dynamic"

type Params = { params: Promise<{ cohort: string }> }

function recapPath(cohort: string): string {
  return `/impact-lab/${cohort}`
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { cohort } = await params
  const recap = await findPublicRecap(cohort)
  if (!recap) {
    return { title: "Impact Lab recap not found", robots: { index: false, follow: false } }
  }

  const url = `${SITE_CONFIG.url}${recapPath(recap.cohort)}`
  const title = `${recap.event.name} — Impact Lab`
  const description = `${recap.numbers.teamsFormed} teams, ${recap.numbers.projectsSubmitted} projects, ${recap.numbers.tracksCount} tracks — the results of ${recap.event.name}, hosted by Claude Community Kenya.`

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_CONFIG.name,
      type: "article",
      images: [{ url: `${url}/opengraph-image`, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description },
  }
}

/** "70+" for a recorded door count, "42 checked in on site" for the site's own — never the reverse. */
function checkedInLabel(numbers: PublicRecap["numbers"]): { value: string; label: string } {
  return numbers.checkedInIsRecorded
    ? { value: `${numbers.checkedIn}+`, label: "Checked in" }
    : { value: String(numbers.checkedIn), label: "Checked in on site" }
}

function NumberTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-card border border-sand bg-paper-card p-4">
      <p className="font-display text-title font-medium leading-none text-ink">{value}</p>
      <p className="mt-2 font-inter text-caption text-ink-muted">{label}</p>
    </div>
  )
}

export default async function ImpactLabRecapPage({ params }: Params) {
  const { cohort } = await params
  const recap = await findPublicRecap(cohort)
  if (!recap) notFound()

  const photos = recap.cohort === HEALTH_LAB_COHORT ? (await loadPublicPhotos()).healthLab : []
  const checkedIn = checkedInLabel(recap.numbers)
  const winnerByTrack = new Map(recap.trackWinners.map((w) => [w.track, w]))

  return (
    <>
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "/" },
          { name: "Reports", url: "/reports" },
          { name: recap.event.name },
        ]}
      />

      <div className={`${WRAP} pb-12 pt-6 lg:pt-12`}>
        <div className="space-y-12 lg:max-w-3xl">
          {/* Header */}
          <header className="space-y-3">
            <p className="font-inter text-small font-semibold text-clay">Impact Lab</p>
            <h1 className={H1}>{recap.event.name}</h1>
            <p className={LEAD}>
              {recap.event.dates}
              {recap.event.venue && recap.event.city
                ? ` · ${recap.event.venue}, ${recap.event.city}`
                : recap.event.city
                  ? ` · ${recap.event.city}`
                  : ""}
            </p>
          </header>

          <RecapGallery photos={photos} href={recapPath(recap.cohort)} />

          {/* The numbers */}
          <section aria-labelledby="recap-numbers-heading">
            <SectionHeading id="recap-numbers-heading" title="The numbers" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <NumberTile value={checkedIn.value} label={checkedIn.label} />
              <NumberTile value={String(recap.numbers.teamsFormed)} label="Teams formed" />
              <NumberTile value={String(recap.numbers.projectsSubmitted)} label="Projects submitted" />
              <NumberTile value={String(recap.numbers.judges)} label="Judges" />
              <NumberTile value={String(recap.numbers.tracksCount)} label="Tracks" />
            </div>
          </section>

          {/* The tracks */}
          {recap.tracks.length > 0 && (
            <section aria-labelledby="recap-tracks-heading">
              <SectionHeading id="recap-tracks-heading" title="The tracks" />
              <div className="space-y-3">
                {recap.tracks.map((track) => {
                  const winner = winnerByTrack.get(track.label)
                  const problemText = track.problem || track.description
                  return (
                    <div key={track.key} className="rounded-card border border-sand bg-paper-card p-5">
                      <p className="font-display text-subtitle font-medium text-ink">
                        {track.label}
                        {track.englishName ? (
                          <span className="block font-inter text-small font-normal text-ink-muted">
                            {track.englishName}
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-3 font-inter text-body text-ink-soft">
                        {problemText || "Problem statement not published for this track."}
                      </p>
                      {winner && (
                        <p className="mt-4 border-t border-sand pt-3 font-inter text-small font-semibold text-clay">
                          Winner: {winner.projectName}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* The results */}
          {(recap.champion || recap.trackWinners.length > 0) && (
            <section aria-labelledby="recap-results-heading">
              <SectionHeading id="recap-results-heading" title="The results" />
              {recap.champion && (
                <div className="mb-3 rounded-card border border-clay/40 bg-paper-card p-5">
                  <p className="font-inter text-small font-semibold text-clay">Overall champion</p>
                  <p className="mt-1 font-display text-title font-medium text-ink">{recap.champion.projectName}</p>
                </div>
              )}
              {recap.trackWinners.length > 0 && (
                <div className="space-y-3">
                  {recap.trackWinners.map((winner) => (
                    <div key={winner.track} className="rounded-card border border-sand bg-paper-card p-5">
                      <p className="font-inter text-small text-ink-muted">{winner.track}</p>
                      <p className="mt-1 font-display text-subtitle font-medium text-ink">{winner.projectName}</p>
                      <p className="mt-1 font-inter text-caption text-ink-muted">{winner.basisLabel}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Closing */}
          <section className="space-y-4 rounded-card border border-sand bg-paper-alt p-5">
            <p className={LEAD}>Built by the Claude Community Kenya community, in one room, in one day.</p>
            {recap.event.eventHref && (
              <Button variant="outline" href={recap.event.eventHref} className="w-full sm:w-auto">
                Back to the event
              </Button>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
