import type { Metadata } from "next";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { COMMUNITY_SHARE_IMAGE, SITE_CONFIG, SITE_SELF_DESCRIPTION } from "@/lib/constants";
import { KaribuJoin } from "@/components/karibu/KaribuJoin";
import { getSocialLinks } from "@/lib/social-links";
import { loadPublicPhotos } from "@/lib/hidden-photos";

const JOIN_DESCRIPTION = `${SITE_SELF_DESCRIPTION} Meetups in Nairobi, Mombasa and Kisumu.`;

export const metadata: Metadata = {
  title: "Join",
  description:
    JOIN_DESCRIPTION,
  alternates: {
    canonical: `${SITE_CONFIG.url}/join`,
  },
  openGraph: {
    images: [COMMUNITY_SHARE_IMAGE],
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
  const [staticPhotos, links] = await Promise.all([loadPublicPhotos(), getSocialLinks()]);
  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "Join" }]} />
      <KaribuJoin links={links} mastheadPhoto={staticPhotos.masthead.join} closingPhoto={staticPhotos.masthead.blog} />
    </>
  );
}
