import type { Metadata } from "next";
import { connection } from "next/server";
import { COMMUNITY_SHARE_IMAGE } from "@/lib/constants";
import { Suspense } from "react";
import { ListingUnavailable } from "@/components/karibu/ListingUnavailable";
import EventsLoading from "./EventsLoading";
import { KaribuEvents } from "@/components/karibu/KaribuEvents";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { getEvents } from "@/lib/data";
import { loadPublicPhotos } from "@/lib/hidden-photos";
import { leadWithPhoto, withNamedAlbums } from "./event-albums";

// Always check the current photo takedowns before rendering.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Events",
  description:
    "Claude developer meetups, workshops, and career talks in Nairobi, Mombasa and Kisumu. Join Claude Community Kenya events.",
  alternates: {
    canonical: "https://www.claudekenya.org/events",
  },
  openGraph: {
    images: [COMMUNITY_SHARE_IMAGE],
    title: "Events | Claude Community Kenya",
    description:
      "Claude developer meetups, workshops, and career talks in Nairobi, Mombasa and Kisumu. Join Claude Community Kenya events.",
    url: "https://www.claudekenya.org/events",
    siteName: "Claude Community Kenya",
    type: "website",
  },
};

export default function EventsPage() {
  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "Events" }]} />
      <Suspense fallback={<EventsLoading />}>
        <EventList />
      </Suspense>
    </>
  );
}

async function EventList() {
  const [events, photos] = await Promise.all([getEvents().catch(() => null), loadPublicPhotos()]);
  if (events === null) {
    // Keep a transient read failure out of the ISR cache.
    await connection();
    return <ListingUnavailable listing="events" />;
  }
  const visible = withNamedAlbums(photos);
  return (
    <KaribuEvents
      events={events.map((event) => leadWithPhoto(event, visible))}
      mombasaPhotos={visible.mombasaBuildDay}
    />
  );
}
