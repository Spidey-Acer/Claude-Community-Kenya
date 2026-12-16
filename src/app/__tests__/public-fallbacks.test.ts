import { createElement } from "react";
import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server";
import { connection } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { currentSeason } from "@/data/seasons";
import { getBlogPosts, getEvents } from "@/lib/data";
import { KaribuHome } from "@/components/karibu/KaribuHome";
import BlogPage from "../blog/page";
import EventsPage from "../events/page";
import GlobalError from "../error";

vi.mock("next/navigation", () => ({ usePathname: () => "/events", useSearchParams: () => new URLSearchParams() }));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("@/lib/data", () => ({ getEvents: vi.fn(), getBlogPosts: vi.fn() }));
vi.mock("@/lib/hidden-photos", () => ({ loadPublicPhotos: async () => ({ masthead: { blog: null }, mombasaBuildDay: [], eventAlbums: [] }) }));

describe.each([
  { path: "/events", Page: EventsPage, read: getEvents, empty: "Nothing on the calendar yet." },
  { path: "/blog", Page: BlogPage, read: getBlogPosts, empty: "No posts yet." },
])("$path listing", ({ path, Page, read, empty }) => {
  beforeEach(() => vi.clearAllMocks());

  async function renderListing() {
    const stream = await renderToReadableStream(createElement(Page));
    await stream.allReady;
    return new Response(stream).text();
  }

  it("keeps a failed read out of ISR and offers a fresh request", async () => {
    vi.mocked(read).mockRejectedValueOnce(new Error("offline"));
    const html = await renderListing();
    expect(connection).toHaveBeenCalledTimes(1);
    expect(html).toContain("couldn’t load");
    expect(html).toContain(`href="${path}"`);
    expect(html).toContain("Try again");
  });

  it("keeps a successful empty listing eligible for ISR", async () => {
    vi.mocked(read).mockResolvedValueOnce([]);
    expect(await renderListing()).toContain(empty);
    expect(connection).not.toHaveBeenCalled();
  });
});

describe("public fallback states", () => {
  it("offers recovery without terminal commands on a public page", () => {
    const html = renderToStaticMarkup(createElement(GlobalError, { error: Error("sample"), reset: vi.fn() }));
    expect(html).toContain('role="alert"');
    expect(html).toContain("Try again");
    expect(html).toContain('href="/"');
    expect(html).not.toContain("sample");
  });

  it("distinguishes unavailable dates from no dates and omits empty photo controls", () => {
    const render = (nextEvent: null | undefined) => renderToStaticMarkup(createElement(KaribuHome, {
      nextEvent, season: currentSeason(), seasonLive: false, seasonDates: [], seasonHeld: [],
      lastEvent: null, featured: [], latestReport: null, faqItems: [], flagPhotos: [],
    }));
    expect(render(null)).toContain("No event is scheduled");
    const html = render(undefined);
    expect(html).toContain("couldn’t load the next date");
    expect(html).not.toContain("No event is scheduled");
    expect(html).not.toMatch(/Pause|Play|data-motion=/);
  });
});
