import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { community, publicEntries, type Entry } from "@/data/stories"
import { HomeStories } from "../HomeStories"
import { KaribuHome } from "../KaribuHome"
import { currentSeason } from "@/data/seasons"
import { homeNumbers } from "@/lib/home/home-data"
import type { Event } from "@/lib/types"
import { resolvePublicPhotos } from "@/lib/hidden-photos"

function render(entries: readonly Entry[]) {
  return renderToStaticMarkup(createElement(HomeStories, { entries }))
}

describe("public story selection", () => {
  it("keeps samples and pending material out of production HTML even with a public URL or confirmation", () => {
    vi.stubEnv("NODE_ENV", "production")
    try {
      const examples: Entry[] = community.flatMap((entry): Entry[] => [
        { ...entry, name: "preview-only", sample: true, consent: "confirmed" },
        { ...entry, name: "waiting-only", consent: "pending", source: entry.source ?? "https://www.claudekenya.org/blog" },
      ])
      expect(publicEntries(examples)).toEqual([])
      const html = render(examples)
      expect(html).not.toMatch(/preview-only|waiting-only|<blockquote|<img|stories-title|voices-title/)
      expect(html).toContain("/showcase/submit")
    } finally { vi.unstubAllEnvs() }
  })
  it("accepts confirmed contributions without a public source, but never an uncredited one", () => {
    const entry: Entry = { ...community[0], source: undefined, consent: "confirmed", href: "/blog/approved" }
    expect(render([entry])).toContain('href="/blog/approved"')
    expect(publicEntries([{ ...entry, consent: undefined } as unknown as Entry])).toEqual([])
  })
  it.each([0, 1, 2, 8])("collapses missing groups with %s entries of each kind", n => {
    const entries = (["story", "voice", "profile"] as const).flatMap(kind => community.filter(e => e.kind === kind).slice(0, n))
    const html = render(entries)
    expect(html.includes("stories-title")).toBe(n > 0)
    expect(html.includes("voices-title")).toBe(n > 0)
    expect(html).not.toMatch(/<img|undefined|Next photo/)
    for (const entry of entries) expect(html).toContain(entry.name)
  })
  it("uses the story's own filtered album and drops the controls after takedown", () => {
    const first = community.find(e => e.kind === "story")!
    const shots = resolvePublicPhotos(new Set()).eventAlbums.find(a => a.slug === first.album)!.photos
    const visible = resolvePublicPhotos(new Set(shots.slice(0, -1).map(photo => photo.src)))
    const html = renderToStaticMarkup(createElement(HomeStories, { entries: [first], photos: visible }))
    expect(html).toContain(encodeURIComponent(shots.at(-1)!.src))
    expect(html).not.toContain(encodeURIComponent(shots[0].src))
    expect(html).not.toContain("Next photo")
  })
})

it("docks an announced event ahead of the previous report, with its own date and link", () => {
  const event = { date: "2026-11-28", slug: "impact-lab-health-nairobi-2026-11",
    title: "Nairobi | Claude Impact Lab: Health", city: "Nairobi", type: "hackathon" } as Event
  const page = renderToStaticMarkup(createElement(KaribuHome, {
    nextEvent: event, season: currentSeason(), seasonLive: true, seasonDates: [], seasonHeld: [],
    lastEvent: { ...event, slug: "past" }, featured: [], latestReport: null, faqItems: [], flagPhotos: [],
  }))
  const cover = page.split("</section>")[0]
  expect(cover).toContain("Next event")
  expect(cover).toContain('href="/events/' + event.slug + '"')
  expect(cover).toContain('dateTime="2026-11-28"')
  expect(cover).not.toContain("/events/past")
})

it("reports only completed past events, deduplicated host cities and a sourced channel count", () => {
  const event = { date: "2026-11-28", city: "Nairobi", status: "completed" } as Event
  expect(homeNumbers([event, { ...event, city: " nairobi " }, { ...event, status: "ended", city: "Kisumu" },
    { ...event, date: "2026-12-18" }], undefined, "2026-12-17")).toEqual([
    { label: "Events held", value: 2 }, { label: "Host cities", value: 1 },
  ])
  expect(homeNumbers([], 0, "2026-12-17")).toEqual([])
  expect(homeNumbers([], 42, "2026-12-17")).toEqual([{ label: "WhatsApp members", value: 42 }])
})

it("drops the sections whose lists are empty", () => {
  const html = renderToStaticMarkup(createElement(KaribuHome, {
    nextEvent: null, season: currentSeason(), seasonLive: false, seasonDates: [], seasonHeld: [],
    lastEvent: undefined, posts: [], featured: [], latestReport: null, faqItems: [], flagPhotos: [],
  }))
  expect(html).not.toMatch(/blog-title|work-title|report-title/)
  expect(html).toContain("No event is scheduled right now.")
  expect(html).not.toContain("<details")
})
