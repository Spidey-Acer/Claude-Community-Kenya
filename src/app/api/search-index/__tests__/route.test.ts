// GET /api/search-index: the hosted Claude connector reads `events[]` with
// `date`, `title` and `city`. The route was once deleted as unused, which broke
// the connector's list_events tool, so this test pins the shape it depends on.

import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/data", () => ({ getEvents: vi.fn(), getBlogPosts: vi.fn() }))

import { getBlogPosts, getEvents } from "@/lib/data"
import { GET } from "../route"

const event = {
  slug: "kisumu-meetup",
  title: "Kisumu | Claude Meetup",
  city: "Kisumu",
  date: "2026-05-23",
  description: "Not part of the public list",
}
const post = {
  slug: "first-post",
  title: "First post",
  excerpt: "A short summary",
  author: "Not part of the public list",
}

describe("GET /api/search-index", () => {
  beforeEach(() => {
    vi.mocked(getEvents).mockReset().mockResolvedValue([event] as never)
    vi.mocked(getBlogPosts).mockReset().mockResolvedValue([post] as never)
    vi.spyOn(console, "error").mockImplementation(() => {})
  })

  it("returns only the fields the connector and a search list need", async () => {
    const response = await GET()

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      events: [
        { slug: "kisumu-meetup", title: "Kisumu | Claude Meetup", city: "Kisumu", date: "2026-05-23" },
      ],
      blogPosts: [{ slug: "first-post", title: "First post", excerpt: "A short summary" }],
    })
    expect(response.headers.get("cache-control")).toContain("s-maxage=300")
  })

  it.each([
    ["events", getEvents],
    ["articles", getBlogPosts],
  ])("reports an outage instead of an empty list when %s cannot be read", async (_, read) => {
    vi.mocked(read).mockRejectedValue(new Error("database unreachable"))

    const response = await GET()

    expect(response.status).toBe(503)
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(await response.json()).toEqual({ error: "Events and articles are unavailable right now." })
  })
})
