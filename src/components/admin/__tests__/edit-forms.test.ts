// An edit form shows stored text so that saving it back changes nothing a reader
// sees: the update route strips whatever sits between < and >.

import { isValidElement, type ReactElement, type ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { toBody, toForm } from "@/app/admin/blog/blog-fields"
import EditBlogPostPage from "@/app/admin/blog/[id]/edit/page"
import EditCommunityPage from "@/app/admin/community/[id]/edit/page"
import { communityBody, type CommunityValues } from "@/app/admin/community/[id]/edit/community-body"
import ConversationsManagePage from "@/app/admin/conversations/[eventId]/page"
import EditEventPage from "@/app/admin/events/[id]/edit/page"
import GuidesAdminPage from "@/app/admin/guides/page"
import PartnerDetailPage from "@/app/admin/partners/[id]/page"
import EditPhotoPage from "@/app/admin/photos/[id]/page"
import EditTeamMemberPage from "@/app/admin/team/[id]/page"
import { cleanBlogUpdate } from "@/lib/admin/blog"
import { decodeForEdit, decodeHtmlEntities as reader, sanitizeMultilineText } from "@/lib/input-sanitization"

const row = vi.hoisted(() => ({ current: {} as Record<string, unknown> }))

vi.mock("@/lib/prisma", () => {
  const model = { findUnique: async () => row.current, findMany: async () => [row.current], groupBy: async () => [] }
  return { prisma: new Proxy({}, { get: () => model }) }
})
vi.mock("@/lib/auth-helpers", () => ({ requireAdminSession: async () => ({}) }))
vi.mock("@/auth", () => ({ auth: async () => ({ user: { role: "SUPER_ADMIN" } }) }))
vi.mock("next/navigation", () => ({ notFound: () => {}, redirect: () => {}, useRouter: () => ({}) }))

/** The first element prop of that name in a server page's returned tree. */
function prop<T>(node: ReactNode, name: string): T | undefined {
  if (Array.isArray(node)) return node.map((child) => prop<T>(child, name)).find((found) => found !== undefined)
  if (!isValidElement(node)) return undefined
  const props = (node as ReactElement<Record<string, unknown>>).props
  return (props[name] as T) ?? prop<T>(props.children as ReactNode, name) ?? prop<T>(props.summary as ReactNode, name)
}

const CODE = "Use &lt;div&gt; in the markup, not a table. A &amp; B, Ng&#x27;ang&#x27;a."
const COMPARE = "If x &lt; 5 stop here and read on. Later &gt; a quote follows the paragraph."
const TWICE = "Write &amp;lt;br&amp;gt; to show a tag, and &amp;amp; for an ampersand."

const blog = (content: string) => ({
  id: "b", slug: "s", title: "Ng&#x27;ang&#x27;a on &lt;head&gt;", excerpt: content, content, author: "CCK", tags: ["a&lt;b"],
  coverImage: null, status: "DRAFT", featured: false, readingTime: 1, audiences: [], intents: [], views: 0, publishedAt: null,
})

async function openAndSaveBlog() {
  const shown = prop<Parameters<typeof toForm>[0]>(await EditBlogPostPage({ params: Promise.resolve({ id: "b" }) }), "post")!
  // The form sends every field, so a change of status alone rewrites the text.
  const result = cleanBlogUpdate(toBody({ ...toForm(shown), status: "PUBLISHED" }, true))
  if (!result.success) throw result.error
  return result.data
}

describe("open a post and change only its status", () => {
  beforeEach(() => { row.current = {} })

  it.each([["a code sample", CODE], ["a comparison before a quote", COMPARE], ["a value encoded twice", TWICE]])("keeps %s", async (_, stored) => {
    row.current = blog(stored)
    const saved = await openAndSaveBlog()
    expect(reader(saved.content!)).toBe(reader(stored))
    expect(reader(saved.excerpt!)).toBe(reader(stored))
    expect(reader(saved.title!)).toBe("Ng'ang'a on <head>")
    expect(saved.tags!.map(reader)).toEqual(["a<b"])
  })
})

describe("the community edit form", () => {
  it("keeps tags in angle brackets when the description is changed", async () => {
    row.current = { id: "c", title: "A title", shortDescription: "s".repeat(30), fullDescription: CODE, tags: [], status: "PENDING" }
    const initial = prop<CommunityValues>(await EditCommunityPage({ params: Promise.resolve({ id: "c" }) }), "initial")!
    const body = communityBody({ ...initial, fullDescription: `${initial.fullDescription} More.` }, initial)
    expect(reader(sanitizeMultilineText(body.fullDescription as string))).toBe(`${reader(CODE)} More.`)
  })
})

describe("every edit form leaves encoded angle brackets as they are", () => {
  const stored = "&lt;b&gt; Ng&#x27;a"
  const shown = "&lt;b&gt; Ng'a"
  const params = Promise.resolve({ id: "x", eventId: "x" })
  const date = new Date("2026-01-01T00:00:00Z")

  it.each([
    ["events", () => EditEventPage({ params }), "event", (v: { title: string }) => v.title],
    ["team", () => EditTeamMemberPage({ params }), "member", (v: { title: string }) => v.title],
    ["photos", () => EditPhotoPage({ params }), "photo", (v: { title: string }) => v.title],
    ["guides", () => GuidesAdminPage(), "initialGuides", (v: { title: string }[]) => v[0].title],
    ["conversations", () => ConversationsManagePage({ params }), "initialPage", (v: { heroHeadline: string }) => v.heroHeadline],
    ["partner notes", () => PartnerDetailPage({ params }), "initialNotes", (v: string) => v],
  ] as const)("%s", async (_, render, name, pick) => {
    row.current = {
      id: "x", title: stored, name: stored, url: "", storageKey: null, date, createdAt: date, updatedAt: date, consentAt: date, statusChangedAt: date,
      publishedAt: null, takenAt: null, adminNotes: stored, questionSessions: [], conversationsPage: { heroHeadline: stored },
    }
    const value = prop<never>(await render(), name)!
    expect((pick as (v: never) => string)(value)).toBe(shown)
  })
})

describe("decodeForEdit", () => {
  it("never changes what a reader sees after save", () => {
    const bits = ["&lt;", "&gt;", "&amp;", "&#x27;", "&#x2F;", "&quot;", "a", " b ", "&amp;lt;", "&amp;amp;", "div", "lt;", "\n> q", "&"]
    let seed = 1
    const pick = () => bits[(seed = (seed * 48271) % 2147483647) % bits.length]
    let checked = 0
    for (let i = 0; i < 2000; i++) {
      const stored = "x" + Array.from({ length: 8 }, pick).join("") + "x"
      if (sanitizeMultilineText(stored) !== stored) continue // only text the clean-up would have stored
      checked++
      expect(reader(sanitizeMultilineText(decodeForEdit(stored))), stored).toBe(reader(stored))
    }
    expect(checked).toBeGreaterThan(300)
  })
})
