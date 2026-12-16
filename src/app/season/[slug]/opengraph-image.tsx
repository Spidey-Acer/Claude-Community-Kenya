import { findSeason } from "@/data/seasons"
import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Community season — Claude Community Kenya"
export const dynamic = "force-dynamic"

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const season = findSeason(slug)
  return socialCard(season?.name ?? "Community seasons", "Season")
}
