import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { KaribuEvents } from "@/components/karibu/KaribuEvents"
import type { Event } from "@/lib/types"

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), usePathname: () => "/events" }))
vi.mock("@/contexts/SocialLinksContext", () => ({ useSocialLinks: () => ({}) }))

const event = (slug: string, date: string, photo?: boolean): Event => ({
  slug,
  title: slug,
  date,
  time: "4 PM",
  venue: "Hall",
  city: "Nairobi",
  type: "workshop",
  status: "completed",
  description: "",
  ...(photo && { coverPhoto: { src: `/images/${slug}.webp`, alt: slug } as Event["coverPhoto"] }),
})

const html = () =>
  renderToStaticMarkup(
    createElement(KaribuEvents, {
      events: [
        event("day-28", "2025-11-28", true),
        event("day-26", "2025-11-26"),
        event("day-19", "2025-11-19"),
        event("day-15", "2025-11-15", true),
        event("day-10", "2025-11-10"),
      ],
    }),
  )

describe("the past events list", () => {
  it("keeps date order inside a month, photo cards and tickets alike", () => {
    const page = html()
    const order = [...page.matchAll(/href="\/events\/(day-\d+)"/g)].map((m) => m[1])
    expect([...new Set(order)]).toEqual(["day-28", "day-26", "day-19", "day-15", "day-10"])
  })

  it("has no separate Mombasa photo block", () => {
    expect(html()).not.toContain("mombasa-build-day")
  })
})
