import type { Metadata } from "next";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { SITE_CONFIG, SITE_SELF_DESCRIPTION } from "@/lib/constants";
import { KaribuJoin } from "@/components/karibu/KaribuJoin";
import { loadPublicPhotos } from "@/lib/hidden-photos";

const JOIN_DESCRIPTION = `${SITE_SELF_DESCRIPTION} Meetups in Nairobi, Mombasa and Kisumu.`;

export const metadata: Metadata = {
  title: `Join | ${SITE_CONFIG.name}`,
  description:
    JOIN_DESCRIPTION,
  alternates: {
    canonical: `${SITE_CONFIG.url}/join`,
  },
  openGraph: {
    title: `Join | ${SITE_CONFIG.name}`,
    description:
      JOIN_DESCRIPTION,
    url: `${SITE_CONFIG.url}/join`,
    siteName: SITE_CONFIG.name,
    type: "website",
  },
};

export const revalidate = 3600;

export default async function JoinPage() {
  const staticPhotos = await loadPublicPhotos();
  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "Join" }]} />
      <KaribuJoin mastheadPhoto={staticPhotos.masthead.join} />
    </>
  );
}
