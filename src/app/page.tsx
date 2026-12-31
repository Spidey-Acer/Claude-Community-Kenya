import type { Metadata } from "next";
import { KaribuHome } from "@/components/karibu/KaribuHome";
import { loadHomeData } from "@/lib/home/home-data";
import { withEventCover } from "@/lib/event-photos";
import { loadPublicPhotos } from "@/lib/hidden-photos";
import { NewYearPill } from "@/components/karibu/new-year/NewYearPill";
import { newYearVisit } from "@/lib/new-year/new-year";
import type { Event } from "@/lib/types";

export const metadata: Metadata = {
  alternates: { canonical: "https://www.claudekenya.org" },
  title: { absolute: "Claude Community Kenya — Build with Claude AI" },
  description:
    "Kenya's independent, volunteer-run Claude developer community. Join meetups, workshops, and build with Claude AI.",
  openGraph: {
    title: "Claude Community Kenya — Build with Claude AI",
    description:
      "Kenya's independent, volunteer-run Claude developer community. Join meetups, workshops, and build with Claude AI.",
    url: "https://www.claudekenya.org",
    siteName: "Claude Community Kenya",
    locale: "en_KE",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Claude Community Kenya — Build with Claude AI",
    description:
      "Kenya's independent, volunteer-run Claude developer community. Join meetups, workshops, and build with Claude AI.",
  },
};

// Read the current photo takedown list for every request.
export const dynamic = "force-dynamic";

// Return the real cover in the first visible HTML. A streamed skeleton
// delays discovery of the lower photo row and needs JS to swap in the page.
export default async function Home() {
  const [homeData, photos] = await Promise.all([loadHomeData(), loadPublicPhotos()]);
  // Uploaded posters bypass the event photo takedown list. On the home
  // page only show the album photo that passed this request's filter.
  const withPhoto = (event: Event) => withEventCover({ ...event, posterUrl: undefined }, photos);
  // New Year's Eve and New Year's Day only. It takes itself down.
  const newYearNow = newYearVisit();
  return (
    <>
      {newYearNow !== null && <NewYearPill serverNow={newYearNow} />}
      <KaribuHome
        {...homeData}
        nextEvent={homeData.nextEvent && withPhoto(homeData.nextEvent)}
        lastEvent={homeData.lastEvent && withPhoto(homeData.lastEvent)}
        seasonDates={homeData.seasonDates.map(withPhoto)}
        seasonHeld={homeData.seasonHeld.map(withPhoto)}
        flagPhotos={photos.flag}
        photos={photos}
        healthLabCover={photos.healthLab[0]}
      />
    </>
  );
}
