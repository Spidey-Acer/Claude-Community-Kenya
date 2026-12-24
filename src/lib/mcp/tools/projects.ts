import type { ShowcasePostView } from "@/lib/showcase/queries"
import { readShowcase } from "./readers"
import { page } from "./shared"

export const projectItem = (post: ShowcasePostView) => ({
  title: post.title,
  summary: post.shortDescription,
  by: post.authorName,
  page: page(`/showcase/${post.slug}`),
})

/** Everything on the public showcase (approved only), newest first. */
export async function showcaseProjects(limit: number) {
  return (await readShowcase()).slice(0, limit).map(projectItem)
}
