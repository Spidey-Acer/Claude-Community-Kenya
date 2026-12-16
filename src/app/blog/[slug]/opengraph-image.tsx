import { getBlogPostBySlug } from "@/lib/data"
import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Blog post — Claude Community Kenya"
export const dynamic = "force-dynamic"

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = await getBlogPostBySlug(slug, false).catch(() => null)
  return post ? socialCard(post.title, `Blog · ${post.date}`) : socialCard("Notes from the community", "Blog")
}
