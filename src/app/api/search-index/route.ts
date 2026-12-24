import { NextResponse } from "next/server"
import { getBlogPosts, getEvents } from "@/lib/data"

/**
 * Public read-only list of events and published articles.
 *
 * Nothing on the site calls this route. The hosted Claude connector's
 * `list_events` tool does, so removing it breaks the connector.
 */
export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const [events, blogPosts] = await Promise.all([getEvents(), getBlogPosts()])

    return NextResponse.json(
      {
        events: events.map(({ slug, title, city, date }) => ({ slug, title, city, date })),
        blogPosts: blogPosts.map(({ slug, title, excerpt }) => ({ slug, title, excerpt })),
      },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    )
  } catch (error) {
    // An empty list would tell the connector that the community has no events.
    console.error("Search index read failed", error)
    return NextResponse.json(
      { error: "Events and articles are unavailable right now." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    )
  }
}
