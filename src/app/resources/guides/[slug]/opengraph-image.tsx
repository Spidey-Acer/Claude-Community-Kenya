import { getGuideBySlug } from "@/lib/data"
import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Community guide — Claude Community Kenya"
export const dynamic = "force-dynamic"

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const guide = await getGuideBySlug(slug).catch(() => null)
  return socialCard(guide?.title ?? "Community guides", "Learn")
}
