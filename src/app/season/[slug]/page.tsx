import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema"
import { KaribuSeason } from "@/components/karibu/KaribuSeason"
import { findSeason } from "@/data/seasons"
import { SITE_CONFIG } from "@/lib/constants"
import { getSeasonData } from "@/lib/seasons/queries"
import { loadPublicPhotos } from "@/lib/hidden-photos"
import { eventGallery, withEventCover } from "@/lib/event-photos"

// Always check the current photo takedowns before rendering.
export const dynamic = "force-dynamic"

interface SeasonPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: SeasonPageProps): Promise<Metadata> {
  const { slug } = await params
  const season = findSeason(slug)
  if (!season) return { title: "Season Not Found" }
  return {
    title: season.name,
    openGraph: { title: season.name, url: `${SITE_CONFIG.url}/season/${season.slug}`, siteName: SITE_CONFIG.name, type: "website" },
    description: season.intro,
    alternates: { canonical: `${SITE_CONFIG.url}/season/${season.slug}` },
  }
}

export default async function SeasonPage({ params }: SeasonPageProps) {
  const { slug } = await params
  const season = findSeason(slug)
  if (!season) notFound()

  const [data, visible] = await Promise.all([getSeasonData(season), loadPublicPhotos()])
  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: season.name }]} />
      <KaribuSeason
        season={season}
        data={{
          ...data,
          events: data.events.map((event) => withEventCover(event, visible)),
          photos: eventGallery(data.events, data.photos, visible),
        }}
      />
    </>
  )
}
