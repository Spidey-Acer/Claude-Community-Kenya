import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema"
import { Button, LEAD, SectionHeading, Slab, SlabMotion, splitTitleCity, WRAP } from "@/components/karibu/kit"
import { Ticket } from "@/components/karibu/inner/Ticket"
import inner from "@/components/karibu/inner/Inner.module.css"
import { RecapGallery } from "@/components/karibu/RecapGallery"
import { HEALTH_LAB_COHORT } from "@/components/karibu/photos"
import { loadPublicPhotos } from "@/lib/hidden-photos"
import { SITE_CONFIG } from "@/lib/constants"
import { findPublicRecap } from "@/lib/impact-lab/public-recap-store"
import type { PublicRecap } from "@/lib/impact-lab/public-recap"
import { titleStep } from "@/components/karibu/kit/title-step"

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
  const description = `${recap.numbers.teamsFormed} teams, ${recap.numbers.projectsSubmitted} projects${recap.numbers.tracksCount > 0 ? `, ${recap.numbers.tracksCount} tracks` : ""} — the results of ${recap.event.name}, hosted by Claude Community Kenya.`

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

/** One number of the event, plain on the page. */
function Fact({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="mt-2 font-inter text-small text-ink-soft">{label}</dt>
      <dd className={`${inner.heading} figures text-ink`}>{value}</dd>
    </div>
  )
}

/** A winning project as a framed print: its place, its name, and the note under it. */
function WinnerPrint({ place, name, note, champion = false }: { place: string; name: string; note?: string; champion?: boolean }) {
  return (
    <Slab form="print" flat={!champion} sheets={champion ? 2 : 0} className={champion ? inner.lead : inner.frame}>
      <div className={`${inner.card} ${champion ? "min-h-64 sm:min-h-80" : "min-h-52"}`} data-tone={champion ? "clay" : undefined}>
        <p className={inner.place}>{place}</p>
        <div>
          <h3 className={champion ? inner.wordsLarge : inner.words}>{name}</h3>
          {note && <p className="mt-3">{note}</p>}
        </div>
      </div>
    </Slab>
  )
}

export default async function ImpactLabRecapPage({ params }: Params) {
  const { cohort } = await params
  const recap = await findPublicRecap(cohort)
  if (!recap) notFound()

  const photos = recap.cohort === HEALTH_LAB_COHORT ? (await loadPublicPhotos()).healthLab : []
  const checkedIn = checkedInLabel(recap.numbers)
  // The city prints under the heading, so it comes off the title; a recap
  // whose event records no city keeps the one the title carried.
  const { title, city: titleCity } = splitTitleCity(recap.event.name)
  const city = recap.event.city || titleCity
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

      <SlabMotion />
      <div className={`${WRAP} pb-16 pt-10 sm:pt-16`}>
          <header className="mb-10">
            <p className={`${inner.kicker} mb-3`}>Impact Lab</p>
            <h1 data-title={titleStep(title)} className={`${inner.title} mb-5 max-w-[900px] text-ink`}>{title}</h1>
            <p className={LEAD}>
              {recap.event.dates}
              {recap.event.venue && city ? ` · ${recap.event.venue}, ${city}` : city ? ` · ${city}` : ""}
            </p>
          </header>

          <RecapGallery photos={photos} href={recapPath(recap.cohort)} />

          {/* The numbers */}
          <section aria-labelledby="recap-numbers-heading" className={inner.section}>
            <SectionHeading id="recap-numbers-heading" title="The numbers" large />
            <dl className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
              <Fact value={checkedIn.value} label={checkedIn.label} />
              <Fact value={String(recap.numbers.teamsFormed)} label="Teams formed" />
              <Fact value={String(recap.numbers.projectsSubmitted)} label="Projects submitted" />
              <Fact value={String(recap.numbers.judges)} label="Judges" />
              {recap.numbers.tracksCount > 0 && <Fact value={String(recap.numbers.tracksCount)} label="Tracks" />}
            </dl>
          </section>

          {/* The tracks */}
          {recap.tracks.length > 0 && (
            <section aria-labelledby="recap-tracks-heading" className={inner.section}>
              <SectionHeading id="recap-tracks-heading" title="The tracks" large />
              <ul className="space-y-4">
                {recap.tracks.map((track) => {
                  const winner = winnerByTrack.get(track.label)
                  const problemText = track.problem || track.description
                  return (
                    <li key={track.key}>
                      <Ticket
                        shape="wide"
                        stub={<h3>{track.label}{track.englishName && track.englishName !== track.label ? <small className="mt-1 block">{track.englishName}</small> : null}</h3>}
                      >
                        <p className={`${LEAD} max-w-[65ch]`}>
                          {problemText || "Problem statement not published for this track."}
                        </p>
                        {winner && <p className={`${inner.kicker} mt-3`}>Winner: {winner.projectName}</p>}
                      </Ticket>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {/* The results */}
          {(recap.champion || recap.trackWinners.length > 0) && (
            <section aria-labelledby="recap-results-heading" className={inner.section}>
              <SectionHeading id="recap-results-heading" title="The results" large />
              {recap.champion && (
                <div className="mb-10">
                  <WinnerPrint champion place="Overall champion" name={recap.champion.projectName} />
                </div>
              )}
              {recap.trackWinners.length > 0 && (
                <ul className="grid gap-x-3 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                  {recap.trackWinners.map((winner) => (
                    <li key={winner.track}>
                      <WinnerPrint place={winner.track} name={winner.projectName} note={winner.basisLabel} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Closing */}
          <section className="space-y-6 border-t border-sand pt-8">
            <p className={`${inner.words} max-w-[24ch] text-ink`}>Built by the Claude Community Kenya community, in one room, in one day.</p>
            {recap.event.eventHref && (
              <Button variant="outline" href={recap.event.eventHref} className="w-full sm:w-auto">
                Back to the event
              </Button>
            )}
          </section>
      </div>
    </>
  )
}
