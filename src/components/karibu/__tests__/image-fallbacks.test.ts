import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { FLAG_PHOTOS, HEALTH_LAB_COHORT, HEALTH_LAB_PHOTOS, type StaticPhoto } from "../photos"
import { RecapGallery } from "../RecapGallery"
import { SiteImage, imageSource } from "../kit/SiteImage"
import { PhotoFlag } from "../PhotoFlag"
import { ReportCover } from "../ReportCover"
import { KaribuProjectsSection } from "../KaribuProjectsSection"
import { KaribuWinnersSection } from "../KaribuWinnersSection"
import { EventRow } from "../kit/EventRow"
import type { Event } from "@/lib/types"

describe("public image fallbacks", () => {
  it("keeps the photo removal link but drops empty ribbon controls", () => {
    const html = renderToStaticMarkup(createElement(PhotoFlag, { photos: [], label: "Meetups", footer: "Remove a photo" }))
    expect(html).toContain("Remove a photo")
    expect(html).not.toContain("<button")
    expect(html).not.toContain("<img")
  })

  it.each([null, "  ", "not-a-url", "//host/image", "/_next/image?url=x", "javascript:alert(1)", "https://%"])(
    "renders a pattern instead of a broken request for %s",
    (src) => {
      const html = renderToStaticMarkup(createElement(SiteImage, { src, alt: "Poster", fill: true }))
      expect(html).toContain("<svg")
      expect(html).not.toContain("<img")
    },
  )

  it("prevents arbitrary image fields from resurfacing a static photo", () => {
    const src = FLAG_PHOTOS[0]
    expect(imageSource(src)).toBeNull()
    expect(imageSource("https://www.claudekenya.org" + src + "?v=1")).toBeNull()
    expect(imageSource(src.replace("community", "%63ommunity"))).toBeNull()
    expect(imageSource(src, true)).toBe(src)
    expect(imageSource("https://media.claudekenya.org/events/image.webp")).toBeTruthy()
  })

  it.each([
    "/images//events/2026-09-19-fable-build-day/02.webp",
    "//images/events/2026-09-19-fable-build-day/02.webp",
    "https://www.claudekenya.org//images/events/2026-09-19-fable-build-day/02.webp",
    "https://www.claudekenya.org/images///community/flag-i2.webp?v=1",
    "/images/%2Fevents/2026-09-19-fable-build-day/02.webp",
    "/images/%5Ccommunity/flag-i2.webp",
    "https://www.claudekenya.org//_next//image?url=%2Fimages%2Fcommunity%2Fflag-i2.webp",
  ])("blocks a repeated separator in the image path %s", (src) => {
    expect(imageSource(src)).toBeNull()
    const html = renderToStaticMarkup(createElement(SiteImage, { src, alt: "Poster", fill: true }))
    expect(html).not.toContain("<img")
  })

  it("uses one still when only the repeated crowd photo remains", () => {
    const photos = FLAG_PHOTOS.filter((src) => src.endsWith("/crowd-nairobi.webp"))
    const html = renderToStaticMarkup(createElement(PhotoFlag, { photos, label: "Meetups" }))
    expect(html.match(/<img\b/g)).toHaveLength(1)
    expect(html).toContain('alt="Meetups"')
  })

  it("uses only the public project name for a project with no media consent", () => {
    const html = renderToStaticMarkup(createElement(KaribuProjectsSection, {
      projects: [{
        name: "Library", teamId: "private-team-id", track: "Books", honour: null, members: "",
        pitch: null, descriptionParagraphs: [], review: null, links: [], showcased: false,
      }],
    }))
    expect(html).toContain("Library")
    expect(html).toContain(">L</span>")
    expect(html).not.toContain("private-team-id")
    expect(html).not.toContain("<img")
  })

  it("keeps a winner's initial behind its card picture, out of a screen reader's way", () => {
    const card = { teamId: "t1", caption: "Champion", projectName: "Gleam", imageUrl: "/api/card.png", href: null }
    const html = renderToStaticMarkup(createElement(KaribuWinnersSection, {
      results: { podium: [card], tracks: [], commendations: [], emailedOn: "20 December 2026" },
    }))
    expect(html).toMatch(/<span aria-hidden="true"[^>]*>G<\/span><img/)
    expect(html).toContain('alt="Champion: Gleam"')
  })

  it("prints the event's own date and place without borrowing a photo", () => {
    const event = { slug: "talk", title: "A talk", city: "Kisumu", date: "2026-01-24", type: "meetup" } as Event
    const html = renderToStaticMarkup(createElement(EventRow, { event, href: "/events/talk", tile: true }))
    expect(html).toContain("Kisumu")
    expect(html).toContain("Jan")
    expect(html).toContain("A talk")
    expect(html).not.toContain("<img")
  })

  it.each([false, true])("uses the first visible photo only for its own report (thumbnail %s)", (thumbnail) => {
    const href = "/impact-lab/" + HEALTH_LAB_COHORT
    const [hidden, visible] = HEALTH_LAB_PHOTOS
    const cover = (path: string, healthLabCover?: StaticPhoto) =>
      renderToStaticMarkup(createElement(ReportCover, { href: path, healthLabCover, thumbnail }))

    expect(cover(href, hidden)).toContain(hidden.alt)
    expect(cover(href, hidden)).toContain("flag-i2.webp")
    expect(cover(href, visible)).toContain(visible.alt)
    expect(cover(href, visible)).not.toContain(hidden.alt)
    expect(cover(href)).toContain("<svg")
    expect(cover(href)).not.toContain("<img")
    expect(cover(href + "-other", visible)).not.toContain("<img")
    expect(cover("/reports/other.pdf", visible)).not.toContain("<img")
  })

  it("shows the full visible album with an expandable grid and a removal link", () => {
    const href = "/impact-lab/" + HEALTH_LAB_COHORT
    const html = renderToStaticMarkup(createElement(RecapGallery, { href, photos: HEALTH_LAB_PHOTOS }))
    expect(html.match(/<img\b/g)).toHaveLength(16)
    expect(html).toContain("All 16 photos")
    expect(html).toContain('href="/photos/remove"')
    for (const photo of HEALTH_LAB_PHOTOS) expect(html).toContain(photo.alt)
  })

  it("counts only the visible images and omits the gallery controls when none remain", () => {
    const href = "/impact-lab/" + HEALTH_LAB_COHORT
    const subset = HEALTH_LAB_PHOTOS.slice(1, 3)
    const small = renderToStaticMarkup(createElement(RecapGallery, { href, photos: subset }))
    expect(small).not.toContain(HEALTH_LAB_PHOTOS[0].alt)
    expect(small).toContain("Open photo 1 of 2")
    expect(small).not.toContain("<details")
    const empty = renderToStaticMarkup(createElement(RecapGallery, { href, photos: [] }))
    expect(empty).toContain("<svg")
    expect(empty).not.toMatch(/<img|<button|<details|photos\/remove/)
  })
})

describe("Supabase pictures", () => {
  const picture = (host: string) =>
    renderToStaticMarkup(
      createElement(SiteImage, { src: `https://${host}/storage/v1/object/public/b/p.jpg`, alt: "Poster", width: 40, height: 40 }),
    )

  it("optimises our own project's", () => {
    expect(picture("wqjtoljjntwvtxfbyfgw.supabase.co")).toContain("/_next/image?url=")
  })

  it("loads another project's directly, since the optimiser would refuse it", () => {
    expect(picture("abcdefghijklmnopqrst.supabase.co")).not.toContain("/_next/image")
  })
})
