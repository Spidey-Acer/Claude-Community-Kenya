import { createElement, type ReactNode } from "react"
import { renderToReadableStream } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { FLAG_PHOTOS, MASTHEAD_PHOTOS } from "@/components/karibu/photos"
import { SITE_CONFIG } from "@/lib/constants"
import BlogPage from "../page"
import BlogPostPage, { generateMetadata } from "../[slug]/page"

// Keep the public data mapper, tag filter, PostCard, article and next/image real.
const { blogPost, hiddenPhoto, search } = vi.hoisted(() => ({
  blogPost: { findMany: vi.fn(), findFirst: vi.fn(), update: vi.fn(async () => ({})) },
  hiddenPhoto: { findMany: vi.fn() },
  search: new URLSearchParams(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: { blogPost, hiddenPhoto } }))
vi.mock("next/navigation", () => ({ useSearchParams: () => search }))

const project = "https://example.supabase.co"
const uploaded = `${project}/storage/v1/object/public/cck-bucket/blog/123-cover.jpg`
const local = FLAG_PHOTOS[0]
const params = Promise.resolve({ slug: "meetup-notes" })
const title = "Meetup notes"

function setPost(coverImage: string | null) {
  const row = {
    slug: "meetup-notes", title, coverImage, publishedAt: new Date("2026-12-01"),
    excerpt: "Our recap", content: "Article body", author: "Community", tags: ["meetup"],
    status: "PUBLISHED", featured: false, readingTime: 3, views: 10,
  }
  blogPost.findMany.mockResolvedValue([row])
  blogPost.findFirst.mockResolvedValue(row)
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", project)
  search.delete("tag")
  // Keep the index masthead out so the only possible image is the post cover.
  hiddenPhoto.findMany.mockResolvedValue([{ src: MASTHEAD_PHOTOS.blog }])
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

// Wait for Suspense to resolve before reading the HTML, including the filtered cards.
async function renderPage(page: ReactNode) {
  // A large page makes React stream a finished boundary after its fallback; keep it inline
  // so the HTML holds only what the reader ends up seeing.
  const stream = await renderToReadableStream(page, { progressiveChunkSize: Number.POSITIVE_INFINITY })
  await stream.allReady
  return new Response(stream).text()
}

async function renderPost() {
  const index = await renderPage(createElement(BlogPage))
  const article = await renderPage(createElement(BlogPostPage, { params }))
  const { openGraph } = await generateMetadata({ params })
  return { index, article, openGraph }
}

describe("public blog covers", () => {
  it.each([local, uploaded])("renders %s on the index and article with the title as alt text", async (src) => {
    setPost(src)
    const { index, article, openGraph } = await renderPost()
    for (const html of [index, article]) {
      expect(html).toMatch(/<img [^>]*alt="Meetup notes"/)
      expect(html).toContain(encodeURIComponent(src))
    }
    expect(article.indexOf("<img ")).toBeLessThan(article.indexOf("Article body"))
    const url = new URL(src, SITE_CONFIG.url).href
    expect(openGraph?.images).toEqual([{ url, alt: title }])
    expect(article).toContain(`"image":"${url}"`)
  })

  it("uses the same cover on the matching tag and omits it for other tags", async () => {
    setPost(local)
    search.set("tag", "meetup")
    expect(await renderPage(createElement(BlogPage))).toContain(encodeURIComponent(local))
    search.set("tag", "other")
    expect(await renderPage(createElement(BlogPage))).not.toContain(encodeURIComponent(local))
  })

  it.each([null, "https://outside.example/cover.jpg"])("keeps the text and default sharing image for %s", async (src) => {
    setPost(src)
    const { index, article, openGraph } = await renderPost()
    expect(index).toContain(title)
    expect(article).toContain("Article body")
    expect(index + article).not.toContain("<img ")
    expect(openGraph).not.toHaveProperty("images")
    expect(article).toContain(`"image":"${SITE_CONFIG.url}/blog/meetup-notes/opengraph-image"`)
  })

  it("omits a hidden static cover from the index, article, JSON-LD and Open Graph", async () => {
    setPost(local)
    hiddenPhoto.findMany.mockResolvedValue([{ src: local }, { src: MASTHEAD_PHOTOS.blog }])
    const { index, article, openGraph } = await renderPost()
    expect(index + article).not.toContain("<img ")
    expect(index + article).not.toContain(local)
    expect(openGraph).not.toHaveProperty("images")
  })

  it("hides a static cover whose letter case differs from the hide list", async () => {
    const shouted = local.replace(/\.(\w+)$/, (_, ext: string) => `.${ext.toUpperCase()}`)
    setPost(shouted)
    hiddenPhoto.findMany.mockResolvedValue([{ src: local }, { src: MASTHEAD_PHOTOS.blog }])
    const { index, article, openGraph } = await renderPost()
    expect(index + article).not.toContain("<img ")
    expect(openGraph).not.toHaveProperty("images")
  })

  it("fails closed for static covers when the hide list fails, keeping uploaded covers visible", async () => {
    hiddenPhoto.findMany.mockRejectedValue(new Error("offline"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    setPost(local)
    const { index, article, openGraph } = await renderPost()
    expect(index + article).not.toContain("<img ")
    expect(article).not.toContain(local)
    expect(openGraph).not.toHaveProperty("images")
    setPost(uploaded)
    const remote = await renderPost()
    expect(remote.index).toContain(encodeURIComponent(uploaded))
    expect(remote.article).toContain(encodeURIComponent(uploaded))
    expect(remote.openGraph?.images).toEqual([{ url: uploaded, alt: title }])
  })
})
