import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VoteScreen } from "@/components/karibu/vote/VoteScreen";
import { H1_ON_DARK, PANEL_DARK, WRAP } from "@/components/karibu/kit";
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
  const { event, format } = context;
  const { mark, title, lead } = format.peerVote;

  return (
    <div className="bg-paper pb-16">
      <div className={`${WRAP} pb-8 pt-6 sm:pb-12 sm:pt-10`}>
        <header className={`${PANEL_DARK} relative overflow-hidden px-5 pb-7 pt-6 sm:px-10 sm:pb-10 sm:pt-9`}>
          <p className="font-display text-[5rem] font-medium leading-none tracking-tight text-clay-light sm:text-[8rem]">
            {mark}
          </p>
          <p className="mt-3 font-inter text-small text-on-panel-dark-muted">
            {event.titleAccent || event.name} · {event.dates}
          </p>
          <h1 className={`${H1_ON_DARK} mt-6`}>{title}</h1>
          <p className="mt-3 max-w-[620px] font-inter text-body text-on-panel-dark">{lead}</p>
        </header>
      </div>
      <div className={WRAP}>
        <VoteScreen cohort={event.cohort} />
      </div>
    </div>
  );
}
