import { getEventBySlug } from "@/lib/data"
import { formatDay } from "@/lib/dates"
import { socialCard } from "@/lib/social-card"

export { size, contentType } from "@/lib/social-card"
export const alt = "Event — Claude Community Kenya"
export const dynamic = "force-dynamic"

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const event = await getEventBySlug(slug).catch(() => null)
  return event ? socialCard(event.title, `${event.city} · ${formatDay(event.date)}`) : socialCard("Community events", "Events")
}
