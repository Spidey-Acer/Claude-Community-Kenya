import type { Metadata } from "next";
import { Suspense } from "react";
import { KaribuEvents } from "@/components/karibu/KaribuEvents";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { getEvents } from "@/lib/data";
import { loadPublicPhotos } from "@/lib/hidden-photos";
import { withEventCover } from "@/lib/event-photos";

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
    title: "Events | Claude Community Kenya",
    description:
      "Claude developer meetups, workshops, and career talks in Nairobi, Mombasa and Kisumu. Join Claude Community Kenya events.",
    url: "https://www.claudekenya.org/events",
    siteName: "Claude Community Kenya",
    type: "website",
  },
};

export default async function EventsPage() {
  const [events, visible] = await Promise.all([getEvents().catch(() => []), loadPublicPhotos()]);
  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "Events" }]} />
      <Suspense>
        <KaribuEvents
          events={events.map((event) => withEventCover(event, visible))}
          mombasaPhotos={visible.mombasaBuildDay}
        />
      </Suspense>
    </>
  );
}
