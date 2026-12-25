// The Finale runs 5 PM 31 December to 8 AM 1 January. Every surface says
// "On now" for exactly that span, Nairobi time.

import { createElement, type ComponentProps, type ReactElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import DashboardPage from "@/app/dashboard/page"
import { buildBandCopy } from "@/components/karibu/band-copy"
import { KaribuEventDetail } from "@/components/karibu/KaribuEventDetail"
import { KaribuHome } from "@/components/karibu/KaribuHome"
import { EventTicket } from "@/components/karibu/kit/EventTicket"
import { getUpcomingEvents } from "@/lib/data"
import { isEventOnNow, publicEventRegistration } from "@/lib/event-dates"
import { currentSeason } from "@/data/seasons"
import type { Event } from "@/lib/types"

const FINALE = "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT"
const user = vi.hoisted(() => ({ id: "u1", email: "a@example.test", firstName: "A", createdAt: new Date("2026-01-01") }))
const rows = vi.hoisted(() => ({ events: [] as unknown[] }))
vi.mock("@/auth", () => ({ auth: async () => ({ user }) }))
vi.mock("@/lib/prisma", () => {
  const model = { findUnique: async () => user, findMany: async () => [] }
  const event = { findMany: async () => rows.events }
  return { prisma: new Proxy({}, { get: (_t, name) => (name === "event" ? event : model) }) }
})
vi.mock("next/navigation", () => ({
  useRouter: () => ({}), usePathname: () => "/", useSearchParams: () => new URLSearchParams(), redirect: () => {}, notFound: () => {},
}))
vi.mock("@/contexts/SocialLinksContext", () => ({ useSocialLinks: () => ({}) }))
vi.mock("@/lib/social-links", () => ({ getSocialLinks: async () => ({}) }))
vi.mock("@/lib/impact-lab/event-store", () => ({ resolveMemberEvent: async () => null, resolveMemberEvents: async () => [], linkedCohortForPublicEvent: async () => null, openRegistrationEvent: async () => null }))
vi.mock("@/app/dashboard/SignOutButton", () => ({ SignOutButton: () => null }))
vi.mock("@/app/dashboard/VerifyEmailBanner", () => ({ VerifyEmailBanner: () => null }))
vi.mock("@/app/dashboard/ProfileEditor", () => ({ ProfileEditor: () => null }))

const row = {
  id: "f", slug: "finale", title: "Season Finale", date: new Date("2026-12-31"), time: FINALE, venue: "Hall", city: "Nairobi",
  type: "HACKATHON", status: "REGISTRATION_OPEN", description: "", audiences: [], registrationUrl: "https://example.test/r", lumaUrl: null,
}

beforeEach(() => {
  rows.events = [row]
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.resetModules()
})
afterEach(() => vi.useRealTimers())

const html = (element: ReactElement) => renderToStaticMarkup(element)

/** Which surfaces say "On now" for the event as the site would load it. */
async function surfaces(event: Event) {
  const { buildKaribuPrompt: chat } = await import("@/lib/karibu/system-prompt")
  const home = {
    nextEvent: event, lastEvent: null, season: currentSeason(), seasonLive: false, seasonDates: [], seasonHeld: [],
    featured: [], posts: [], numbers: [], latestReport: null, faqItems: [], photos: null, flagPhotos: [],
  } as unknown as ComponentProps<typeof KaribuHome>
  const page = {
    event, descriptionParagraphs: [], approvedDemos: [], relatedEvents: [], photos: [], twitterShareUrl: "", linkedInShareUrl: "",
    openQuestionSession: null, judgesCohort: null, recapHref: null, results: null, projects: null,
  } as unknown as ComponentProps<typeof KaribuEventDetail>
  const said = (markup: string) => markup.includes("On now")
  return {
    home: said(html(createElement(KaribuHome, home))),
    list: said(html(createElement(EventTicket, { event, href: "/e", actionLabel: "See details" }))),
    card: said(html(createElement(EventTicket, { event, href: "/e" }))),
    eventPage: said(html(createElement(KaribuEventDetail, page))),
    band: buildBandCopy({ latestPastEvent: null, teamsSubmitted: null, citiesActive: [], nextEvent: event }).text.startsWith("On now"),
    dashboard: said(html(createElement("div", null, await DashboardPage()))),
    chat: (await chat()).includes("on now"),
  }
}

const all = (value: boolean) => ({ home: value, list: value, card: value, eventPage: value, band: value, dashboard: value, chat: value })

describe("the Finale", () => {
  it.each([
    ["2026-12-31T16:59", false],
    ["2026-12-31T17:00", true],
    ["2026-12-31T23:59", true],
    ["2027-01-01T00:05", true],
    ["2027-01-01T07:59", true],
  ])("at %s on now is %s everywhere", async (local, onNow) => {
    vi.setSystemTime(new Date(`${local}:00+03:00`))
    const [event] = await getUpcomingEvents()
    expect(await surfaces(event)).toEqual(all(onNow))
    expect(Boolean(publicEventRegistration(row as never).registrationUrl)).toBe(!onNow)
  })

  it("is over at 08:01", async () => {
    vi.setSystemTime(new Date("2027-01-01T08:01:00+03:00"))
    expect(await getUpcomingEvents()).toEqual([])
    expect(isEventOnNow("2026-12-31", FINALE)).toBe(false)
  })
})

describe("a start the text gives", () => {
  const at = (local: string, time: string) => {
    vi.setSystemTime(new Date(`${local}:00+03:00`))
    return isEventOnNow("2026-12-31", time)
  }

  it.each([
    ["4 PM to 7 PM EAT", "16:00"],
    ["2:00 PM - 7:00 PM", "14:00"],
    ["8:30 AM - 1:30 PM", "08:30"],
    ["17:00-23:00", "17:00"],
    ["4:00 PM", "16:00"],
    ["12 PM to 3 PM", "12:00"],
    ["Thu 31 Dec, 6 p.m. till late", "18:00"],
  ])("starts %s at %s", (time, start) => {
    const before = new Date(new Date(`2026-12-31T${start}:00+03:00`).getTime() - 60_000)
    vi.setSystemTime(before)
    expect(isEventOnNow("2026-12-31", time)).toBe(false)
    expect(at(`2026-12-31T${start}`, time)).toBe(true)
  })

  it.each(["5-8 pm", "All evening", "Doors open after work, ends 9 PM", "18 PM to 9 PM", ""])("reads none from %j", (time) => {
    expect(at("2026-12-31T23:59", time)).toBe(false)
  })
})
