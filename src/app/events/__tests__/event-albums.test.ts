import { describe, expect, it } from "vitest";
import type { PublicPhotos } from "@/lib/hidden-photos";
import type { Event } from "@/lib/types";
import { leadWithPhoto, withNamedAlbums, secondaryPoster } from "../event-albums";

const photo = { src: "/visible.webp", alt: "People at tables" };
const visible: PublicPhotos = {
  flag: [], masthead: null, firstMeetup: null, healthLab: [photo], karura: [], eventAlbums: [], mombasaBuildDay: [],
} as unknown as PublicPhotos;
const event = (slug: string, date: string) => ({ slug, date, title: "T", city: "Nairobi", posterUrl: "https://x.test/p.png" }) as Event;

describe("event albums", () => {
  const albums = withNamedAlbums(visible);

  it("leads with a visible photo over the poster", () => {
    const lead = leadWithPhoto(event("impact-lab-health-nairobi-2026-11", "2026-11-28"), albums);
    expect(lead.coverPhoto).toEqual(photo);
    expect(lead.posterUrl).toBeUndefined();
  });

  it("keeps the poster when every photo of the event is hidden", () => {
    const lead = leadWithPhoto(event("touch-grass-at-karura-2026-11", "2026-11-15"), albums);
    expect(lead.coverPhoto).toBeUndefined();
    expect(lead.posterUrl).toBe("https://x.test/p.png");
  });
});

describe("the poster below the lead photo", () => {
  const upload = "https://x.test/p.png";
  const source = event("a", "2026-11-28");
  it("shows the uploaded poster only when a photo leads", () => {
    expect(secondaryPoster(source, { ...source, coverPhoto: { src: "/images/a.webp", alt: "" } })).toBe(upload);
    expect(secondaryPoster(source, source)).toBeNull();
    expect(secondaryPoster({ ...source, posterUrl: "  " }, { ...source, coverPhoto: { src: "/images/a.webp", alt: "" } })).toBeNull();
  });
});
