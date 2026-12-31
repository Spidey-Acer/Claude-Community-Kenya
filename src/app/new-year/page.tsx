import type { Metadata } from "next";
import { NewYearCountdown } from "@/components/karibu/new-year/NewYearCountdown";
import { COMMUNITY_SHARE_IMAGE, SITE_CONFIG } from "@/lib/constants";
import { rehearsalSeconds } from "@/lib/new-year/new-year";
import { findWishesSession } from "@/lib/new-year/wishes-store";

/**
 * The New Year's Eve countdown, for the build night's projector and for phones.
 *
 * `?rehearse=15` plays the last fifteen seconds and the burst at any time, so
 * the projector can be tried before midnight. Out of the search results: it is
 * one night's page.
 */
const title = "New Year countdown";
const description = "Count down to 2027 with Claude Community Kenya. Midnight is on Nairobi time.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${SITE_CONFIG.url}/new-year` },
  robots: { index: false, follow: true },
  openGraph: { title, description, url: `${SITE_CONFIG.url}/new-year`, images: [COMMUNITY_SHARE_IMAGE] },
};

// The page carries the server's time, so a stored copy would start the clock late.
export const dynamic = "force-dynamic";

/** Read outside the component: the time belongs to the request, not to a render. */
function requestTime(): number {
  return Date.now();
}

/** The clock never waits on this answer being yes: with no database there is simply no link. */
async function wishesAreOpen(): Promise<boolean> {
  try {
    return (await findWishesSession())?.isOpen ?? false;
  } catch (error) {
    console.error("[NEW_YEAR_WISHES] Failed to read for the countdown:", error);
    return false;
  }
}

export default async function NewYearPage({
  searchParams,
}: {
  searchParams: Promise<{ rehearse?: string | string[] }>;
}) {
  const [{ rehearse }, wishesOpen] = await Promise.all([searchParams, wishesAreOpen()]);
  const seconds = rehearsalSeconds(rehearse);
  // The key starts a fresh countdown when a rehearsal ends.
  return <NewYearCountdown key={seconds ?? "midnight"} serverNow={requestTime()} rehearse={seconds} wishesOpen={wishesOpen} />;
}
