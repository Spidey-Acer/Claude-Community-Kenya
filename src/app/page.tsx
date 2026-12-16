import type { Metadata } from "next";
import { Suspense } from "react";
import HomeLoading from "./HomeLoading";
import { KaribuHome } from "@/components/karibu/KaribuHome";
import { loadHomeData } from "@/lib/home/home-data";
import { withEventCover } from "@/lib/event-photos";
import { loadPublicPhotos } from "@/lib/hidden-photos";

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

export default function Home() {
  return <Suspense fallback={<HomeLoading />}><HomeContent /></Suspense>;
}

async function HomeContent() {
  const [homeData, photos] = await Promise.all([loadHomeData(), loadPublicPhotos()]);
  return (
    <KaribuHome
      {...homeData}
      nextEvent={homeData.nextEvent && withEventCover(homeData.nextEvent, photos)}
      lastEvent={homeData.lastEvent && withEventCover(homeData.lastEvent, photos)}
      seasonDates={homeData.seasonDates.map((event) => withEventCover(event, photos))}
      seasonHeld={homeData.seasonHeld.map((event) => withEventCover(event, photos))}
      flagPhotos={photos.flag}
      healthLabCover={photos.healthLab[0]}
    />
  );
}
