import { getShowcasePostBySlug } from "@/lib/showcase/queries"
import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Showcase — Claude Community Kenya"
export const dynamic = "force-dynamic"

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = await getShowcasePostBySlug(slug).catch(() => null)
  return socialCard(post?.title ?? "What the community is building", "Showcase")
}
