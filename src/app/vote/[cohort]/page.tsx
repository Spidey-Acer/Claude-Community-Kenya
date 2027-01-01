import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VoteScreen } from "@/components/karibu/vote/VoteScreen";
import { Masthead, WRAP } from "@/components/karibu/kit";
import { loadVoteContext } from "@/lib/impact-lab/vote-store";

/**
 * /vote/<cohort>: the builders choose the winner among themselves. Unlinked
 * and noindex, and a 404 until an organiser sets the vote's times in admin, so
 * deploying this page opens nothing.
 */
export const metadata: Metadata = {
  title: "Builders' vote",
  description: "Builders choose their favourite builds.",
  robots: { index: false, follow: false },
  // The page opens other builders' sites; none of them should learn this address.
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

export default async function VotePage({ params }: { params: Promise<{ cohort: string }> }) {
  const context = await loadVoteContext((await params).cohort);
  if (!context?.vote || context.event.status === "DRAFT" || context.event.status === "ARCHIVED") notFound();
  const { event } = context;

  return (
    <div className="bg-paper pb-16">
      <Masthead
        title="Choose the winner."
        lead={`${event.titleLead} ${event.titleAccent}. The builders pick the best builds, and the organisers announce the result.`}
      />
      <div className={WRAP}>
        <VoteScreen cohort={event.cohort} />
      </div>
    </div>
  );
}
