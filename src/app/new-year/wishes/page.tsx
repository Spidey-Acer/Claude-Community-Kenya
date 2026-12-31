import type { Metadata } from "next";
import { Masthead, WRAP } from "@/components/karibu/kit";
import { Wishes } from "@/components/karibu/new-year/Wishes";
import { COMMUNITY_SHARE_IMAGE, SITE_CONFIG } from "@/lib/constants";
import type { WishWall } from "@/lib/new-year/wishes";
import { loadWishWall } from "@/lib/new-year/wishes-store";

const title = "New Year wishes";
const description = "Write a wish for 2027 and read what others hope for.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${SITE_CONFIG.url}/new-year/wishes` },
  robots: { index: false, follow: true },
  openGraph: { title, description, url: `${SITE_CONFIG.url}/new-year/wishes`, images: [COMMUNITY_SHARE_IMAGE] },
};

export const dynamic = "force-dynamic";

const CLOSED: WishWall = { open: false, wishes: [] };

export default async function WishesPage() {
  const wall = await loadWishWall().catch((error: unknown) => {
    console.error("[NEW_YEAR_WISHES] Failed to read for the page:", error);
    return CLOSED;
  });
  return (
    <div className="bg-paper pb-16">
      <Masthead title="Wishes for 2027" lead="What do you hope for this year?" />
      <div className={WRAP}><Wishes initial={wall} /></div>
    </div>
  );
}
