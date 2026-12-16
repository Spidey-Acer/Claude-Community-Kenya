import type { Metadata } from "next"
import { COMMUNITY_SHARE_IMAGE } from "@/lib/constants"
import { Suspense } from "react"
import ShowcaseLoading from "./ShowcaseLoading"
import { getShowcasePosts } from "@/lib/showcase/queries"
import { isShowcaseSort } from "@/lib/showcase/ranking"
import { TYPE_PARAM } from "@/lib/showcase/constants"
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema"
import { ShowcaseFeed } from "@/components/karibu/showcase/ShowcaseFeed"

export const revalidate = 300

export const metadata: Metadata = {
  title: "Showcase",
  description:
    "What the Claude Community Kenya is building — projects, demos, tools, prompts and workflows from members across the country.",
  alternates: { canonical: "https://www.claudekenya.org/showcase" },
  openGraph: {
    images: [COMMUNITY_SHARE_IMAGE],
    title: "Showcase | Claude Community Kenya",
    description: "What the Claude Community Kenya is building.",
    url: "https://www.claudekenya.org/showcase",
    siteName: "Claude Community Kenya",
    type: "website",
  },
}

interface ShowcasePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default function ShowcasePage(props: ShowcasePageProps) {
  return <Suspense fallback={<ShowcaseLoading />}><Feed {...props} /></Suspense>
}

async function Feed({ searchParams }: ShowcasePageProps) {
  const params = await searchParams
  const rawSort = typeof params.sort === "string" ? params.sort : "hot"
  const sort = isShowcaseSort(rawSort) ? rawSort : "hot"
  const typeKey = typeof params.type === "string" && params.type in TYPE_PARAM ? params.type : undefined
  const type = typeKey ? TYPE_PARAM[typeKey] : undefined
  const eventId = typeof params.event === "string" ? params.event : undefined
  const need = typeof params.need === "string" ? params.need : undefined
  const rawPage = typeof params.page === "string" ? parseInt(params.page, 10) : 1
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1

  // A database failure must not render as a cheerful "nothing here yet" —
  // the feed distinguishes an outage from a genuinely empty feed.
  let items: Awaited<ReturnType<typeof getShowcasePosts>>["items"] = []
  let total = 0
  let dbError = false
  try {
    ;({ items, total } = await getShowcasePosts({ sort, type, eventId, need, page }))
  } catch (error) {
    console.error("[SHOWCASE] Failed to load posts feed:", error)
    dbError = true
  }

  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "Showcase" }]} />
      <ShowcaseFeed
        items={items}
        total={total}
        activeSort={sort}
        activeType={typeKey}
        activeEvent={eventId}
        activeNeed={need}
        page={page}
        dbError={dbError}
      />
    </>
  )
}
