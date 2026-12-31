// Stored text is HTML-encoded. The admin shows it decoded, as the public pages
// do, and an edit form saves it back as written.

import { createElement, isValidElement, type ReactElement, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import EditBlogPostPage from "@/app/admin/blog/[id]/edit/page"
import BlogAdminPage from "@/app/admin/blog/page"
import { toReviewItem } from "@/components/admin/review/queue"
import { ReviewRecord } from "@/components/admin/review/ReviewRecord"
import { zodSanitizeString } from "@/lib/input-sanitization"

const post = vi.hoisted(() => ({
  id: "b", title: "Rain Couldn&#x27;t Stop Us", excerpt: "Twitter&#x2F;X", content: "A &amp; B", author: "Ng&#x27;ang&#x27;a",
  tags: ["Q&amp;A"], status: "DRAFT", featured: false, views: 0, publishedAt: null,
}))

vi.mock("@/lib/prisma", () => ({ prisma: { blogPost: { findUnique: async () => post, findMany: async () => [post] } } }))
vi.mock("@/lib/auth-helpers", () => ({ requireAdminSession: async () => ({}) }))
vi.mock("@/components/admin/review/DecisionBar", () => ({ DecisionBar: ({ name }: { name: string }) => createElement("p", null, name) }))
vi.mock("next/navigation", () => ({ notFound: () => {}, useRouter: () => ({}) }))

/** The first element prop of that name in a server page's returned tree. */
function prop<T>(node: ReactNode, name: string): T | undefined {
  if (Array.isArray(node)) return node.map((child) => prop<T>(child, name)).find((found) => found !== undefined)
  if (!isValidElement(node)) return undefined
  const props = (node as ReactElement<Record<string, unknown>>).props
  return (props[name] as T) ?? prop<T>(props.children as ReactNode, name)
}

describe("the admin shows stored text decoded", () => {
  it("in the review lists", () => {
    const item = toReviewItem({ id: "1", title: "Ng&#x27;ang&#x27;a", sub: "a@example.test", extra: "Twitter&#x2F;X", status: "PENDING", createdAt: new Date() }, new Date())
    expect(item).toMatchObject({ title: "Ng'ang'a", extra: "Twitter/X" })
  })

  it("on a review record, never as HTML", () => {
    const markup = renderToStaticMarkup(
      createElement(ReviewRecord, {
        title: "Ng&#x27;ang&#x27;a",
        back: { href: "/", label: "Back" },
        facts: [["Heard from", "Twitter&#x2F;X"]],
        sections: [["Why", "I can&#x27;t wait &lt;script&gt;"]],
        decision: { id: "1", status: "PENDING", api: "/a", mail: "join", name: "Ng&#x27;ang&#x27;a", email: "a@example.test", canApprove: false, nextHref: null },
      }),
    )
    expect(markup).toContain("Twitter/X")
    expect(markup).not.toContain("&amp;#x")
    expect(markup).not.toContain("<script>")
  })

  it("in the blog list", async () => {
    const [row] = prop<Array<typeof post>>(await BlogAdminPage(), "posts")!
    expect(row).toMatchObject({ title: "Rain Couldn't Stop Us", author: "Ng'ang'a", tags: ["Q&A"] })
  })

  it("in the blog edit form, which saves it back without a second escape", async () => {
    const shown = prop<typeof post>(await EditBlogPostPage({ params: Promise.resolve({ id: "b" }) }), "post")!
    expect(shown).toMatchObject({ title: "Rain Couldn't Stop Us", excerpt: "Twitter/X", content: "A & B", tags: ["Q&A"] })
    // Saving no longer encodes: what the form shows is what is stored.
    expect(zodSanitizeString(shown.title)).toBe("Rain Couldn't Stop Us")
    expect(zodSanitizeString(shown.excerpt)).toBe("Twitter/X")
  })
})
