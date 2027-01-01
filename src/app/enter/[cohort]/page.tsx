import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SHORT_ENTRY_PRIVACY, ShortEntryForm, VOTED_ENTRY_PRIVACY } from "@/components/karibu/entry/ShortEntryForm";
import { Masthead, WRAP } from "@/components/karibu/kit";
import { checkApiPermission } from "@/lib/rbac";
import { clockLabel, formatForCohort } from "@/lib/impact-lab/event-format";
import { validCohort } from "@/lib/impact-lab/event-lifecycle";
import { getEventByCohort } from "@/lib/impact-lab/event-store";
import { votePhase } from "@/lib/impact-lab/peer-vote";
import { loadVoteContext } from "@/lib/impact-lab/vote-store";
import { resolveRubric } from "@/lib/impact-lab/rubric-store";

/**
 * /enter/<cohort>: a builder types up their entry on their phone, in the room,
 * with no account. Unlinked and noindex, since the way in is a QR code at the
 * venue. A DRAFT event answers 404 to everyone but staff, so making the event
 * in admin publishes nothing.
 */
export const metadata: Metadata = {
  title: "Your entry",
  description: "Type up what you built.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function EnterPage({ params }: { params: Promise<{ cohort: string }> }) {
  const cohort = validCohort((await params).cohort);
  const format = cohort ? formatForCohort(cohort) : null;
  const event = cohort && format?.shortEntry ? await getEventByCohort(cohort) : null;
  if (!event || !format?.shortEntry || event.status === "ARCHIVED") notFound();

  const isPreview = event.status === "DRAFT";
  if (isPreview && !(await checkApiPermission("impact-lab", "view")).authorized) notFound();

  const [rubric, context] = await Promise.all([resolveRubric(event.cohort), loadVoteContext(event.cohort)]);
  // Set up once the organisers set when the builders' vote closes.
  const voted = Boolean(context?.vote);
  const voteOver = Boolean(context?.vote && votePhase(context.vote, new Date()) === "closed");

  return (
    <div className="bg-paper pb-16">
      <Masthead
        title="Tell us what you built."
        lead={`${event.titleLead} ${event.titleAccent}. Five short answers, a few minutes on your phone. ${voted ? "Then the builders choose the winner." : "The judges read these first."}`}
      >
        {isPreview && (
          <p className="mt-4 rounded-ctl border border-sand-2 bg-paper-card p-3 font-inter text-small text-ink-soft">
            Preview. Only organisers can see this page until the event is launched.
          </p>
        )}
      </Masthead>
      <div className={`${WRAP} grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]`}>
        <ShortEntryForm cohort={event.cohort} questions={format.shortEntry.questions} proofs={format.shortEntry.proofs} voted={voted} voteOver={voteOver} />
        <aside className="space-y-3 font-inter text-body sm:text-small text-ink-soft">
          <h2 className="font-display text-title font-medium text-ink">{voted ? "What to judge by" : "How it is judged"}</h2>
          <ul className="space-y-2">
            {rubric.criteria.map((criterion) => (
              <li key={criterion.key} className="flex justify-between gap-4 border-b border-sand pb-2">
                <span>{criterion.label}</span>
                <span className="font-semibold text-ink">{criterion.weight}</span>
              </li>
            ))}
          </ul>
          {format.finalistCount && !voted && (
            <>
              <h2 className="pt-3 font-display text-title font-medium text-ink">
                If you make the top {format.finalistCount}
              </h2>
              <p>You get {clockLabel(format.pitchSeconds)} on stage, with your build running.</p>
              <ol className="space-y-1">
                {format.pitchSegments.map((segment) => (
                  <li key={segment.label} className="flex justify-between gap-4">
                    <span>{segment.label}</span>
                    <span>{segment.seconds} seconds</span>
                  </li>
                ))}
              </ol>
            </>
          )}
          <h2 className="pt-3 font-display text-title font-medium text-ink">Who sees this</h2>
          <p>{voted ? VOTED_ENTRY_PRIVACY : SHORT_ENTRY_PRIVACY}</p>
        </aside>
      </div>
    </div>
  );
}
