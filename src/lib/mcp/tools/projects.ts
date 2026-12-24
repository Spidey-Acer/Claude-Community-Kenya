import { getShowcasePosts, type ShowcasePostView } from "@/lib/showcase/queries"
import { page } from "./shared"

export const projectItem = (post: ShowcasePostView) => ({
  title: post.title,
  summary: post.shortDescription,
  by: post.authorName,
  page: page(`/showcase/${post.slug}`),
})

/** Everything on the public showcase (approved only), newest first. */
export async function showcaseProjects(limit: number) {
  const { items } = await getShowcasePosts({ sort: "recent", limit })
  return items.map(projectItem)
}
