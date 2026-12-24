import type { Metadata } from "next";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { getTeamMembers, getEvents, getGalleryPhotos } from "@/lib/data";
import { COMMUNITY_SHARE_IMAGE, SITE_SELF_DESCRIPTION } from "@/lib/constants";
import { KaribuAbout } from "@/components/karibu/KaribuAbout";
import { loadPublicPhotos } from "@/lib/hidden-photos";
import { splitTitleCity } from "@/components/karibu/kit";

function formatTimelineDate(iso: string): string {
  // iso comes in as YYYY-MM-DD (already mapped by getEvents)
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function shortHash(slug: string): string {
  // Stable 7-char "commit-like" hash from slug
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) | 0;
  return Math.abs(h).toString(16).padStart(7, "0").slice(0, 7);
}

export const metadata: Metadata = {
  title: "About",
  description:
    SITE_SELF_DESCRIPTION,
  alternates: {
    canonical: "https://www.claudekenya.org/about",
  },
  openGraph: {
    images: [COMMUNITY_SHARE_IMAGE],
    title: "About | Claude Community Kenya",
    description:
      SITE_SELF_DESCRIPTION,
    url: "https://www.claudekenya.org/about",
    siteName: "Claude Community Kenya",
    type: "website",
  },
};

// Recheck photo removals on every request.
export const dynamic = "force-dynamic";

export default async function AboutPage() {
  // loadPublicPhotos never throws: a failed read hides every static photo
  // rather than showing a hidden one (see src/lib/hidden-photos.ts).
  const [team, allEvents, photos, staticPhotos] = await Promise.all([
    getTeamMembers().catch(() => []),
    getEvents().catch(() => []),
    getGalleryPhotos().catch(() => []),
    loadPublicPhotos(),
  ]);

  // Timeline = past events, newest first. Source of truth: admin-managed DB.
  const timelineEntries = allEvents
    .filter((e) => e.status === "completed")
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => ({
      date: formatTimelineDate(e.date),
      ...splitTitleCity(e.title),
      description: e.description,
      hash: shortHash(e.slug),
    }));

  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "About" }]} />
      <KaribuAbout
        team={team}
        timelineEntries={timelineEntries}
        photos={photos}
        karuraPhotos={staticPhotos.karura}
        mastheadPhoto={staticPhotos.masthead.about}
        firstMeetupPhoto={staticPhotos.firstMeetup}
      />
    </>
  );
}
