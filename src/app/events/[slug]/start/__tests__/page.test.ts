import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import StartPage, { metadata } from "../page"

const state = vi.hoisted(() => ({
  event: null as null | Record<string, unknown>,
  run: null as null | { id: string; closeAt: Date | null },
  opensAt: null as Date | null,
  files: [] as string[],
}))

vi.mock("node:fs", async (original) => ({
  ...(await original<typeof import("node:fs")>()),
  existsSync: (path: string) => state.files.some((name) => String(path).endsWith(name)),
}))
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND") } }))
vi.mock("@/lib/data", () => ({ getEventBySlug: async () => state.event }))
vi.mock("@/lib/impact-lab/event-store", () => ({ linkedCohortForPublicEvent: async () => "c" }))
vi.mock("@/lib/impact-lab/short-entry", () => ({ loadEntryRun: async () => state.run }))
vi.mock("@/lib/prisma", () => ({ prisma: { impactLabMatchRun: { findUnique: async () => ({ submissionsOpenAt: state.opensAt }) } } }))

const render = async () =>
  renderToStaticMarkup(createElement("div", null, await StartPage({ params: Promise.resolve({ slug: "finale" }) })))

beforeEach(() => {
  state.event = { id: "e", slug: "finale", title: "Season Finale", date: "2026-12-31", cardOpen: true }
  state.run = { id: "r", closeAt: new Date("2026-12-31T20:30:00+03:00") }
  state.opensAt = new Date("2026-12-31T17:00:00+03:00")
  state.files = []
})

describe("who gets the page", () => {
  it("is not there for an unknown event", async () => {
    state.event = null
    await expect(render()).rejects.toThrow("NOT_FOUND")
  })

  it("is not there for an event without a card page", async () => {
    state.event = { ...state.event, cardOpen: false }
    await expect(render()).rejects.toThrow("NOT_FOUND")
  })

  it("is kept out of search", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })

  it("has seven steps and says nothing of credits, places or a waitlist", async () => {
    const html = await render()
    expect(html.match(/<h2/g)).toHaveLength(7)
    expect(html).not.toMatch(/credit|waitlist|waiting list|places left|sold out|full house/i)
  })
})

describe("times come from the run", () => {
  it("shows the run's opening and closing", async () => {
    expect(await render()).toContain("opens at 5 PM on Thursday and closes at 8:30 PM")
  })

  it("follows the run when it changes", async () => {
    state.opensAt = new Date("2026-12-31T18:15:00+03:00")
    state.run = { id: "r", closeAt: new Date("2027-01-01T01:00:00+03:00") }
    expect(await render()).toContain("opens at 6:15 PM on Thursday and closes at 1 AM on Friday")
  })

  it("names no time it does not have", async () => {
    state.run = null
    const html = await render()
    expect(html).toContain("Your dashboard shows when it opens and closes.")
    expect(html).not.toMatch(/8:30|5 PM/)
  })
})

describe("pictures", () => {
  it("leaves no slot for a picture that does not exist", async () => {
    expect(await render()).not.toContain("<img alt=\"The")
    expect(await render()).not.toContain("finale-start")
  })

  it("shows a picture once its file is there, with alt text and a fixed size", async () => {
    state.files = ["card.webp"]
    const html = await render()
    expect(html.match(/finale-start/g)!.length).toBeGreaterThan(0)
    expect(html).toContain("alt=\"The card page")
    expect(html).toContain("width=\"360\"")
    expect(html).toContain("height=\"720\"")
    expect(html.match(/<img[^>]+alt="The /g)).toHaveLength(1)
  })
})
