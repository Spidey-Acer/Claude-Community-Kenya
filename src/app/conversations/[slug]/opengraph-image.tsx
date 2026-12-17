import { getConversationsPageBySlug } from "@/lib/conversations/queries"
import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Claude Conversations — Claude Community Kenya"
export const dynamic = "force-dynamic"

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const page = await getConversationsPageBySlug(slug).catch(() => null)
  return socialCard(page?.heroHeadline ?? "Community discussions", "Claude Conversations")
}
