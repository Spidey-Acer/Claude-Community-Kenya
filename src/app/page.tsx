import type { Metadata } from "next";
import { Suspense } from "react";
import HomeLoading from "./HomeLoading";
import { KaribuHome } from "@/components/karibu/KaribuHome";
import { loadHomeData } from "@/lib/home/home-data";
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

export const revalidate = 3600;

export default function Home() {
  return <Suspense fallback={<HomeLoading />}><HomeContent /></Suspense>;
}

async function HomeContent() {
  const [homeData, photos] = await Promise.all([loadHomeData(), loadPublicPhotos()]);
  return <KaribuHome {...homeData} flagPhotos={photos.flag} />;
}
