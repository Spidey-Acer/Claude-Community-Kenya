import type { Metadata } from "next";
import { formatForCohort } from "@/lib/impact-lab/event-format";
import { validCohort } from "@/lib/impact-lab/event-lifecycle";
import { StageScreen } from "./StageScreen";

/**
 * Projector screen for the finals: who is up, the two-minute clock with its
 * steps, and who is next. Opened on the venue laptop as `?cohort=<slug>` by
 * someone signed in as a judge or organiser; the data route does the check.
 */
export const metadata: Metadata = {
  title: "On stage | Claude Community Kenya",
  robots: { index: false, follow: false },
};

export default async function StagePage({ searchParams }: { searchParams: Promise<{ cohort?: string }> }) {
  const cohort = validCohort((await searchParams).cohort);
  if (!cohort) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg-primary p-8">
        <p className="font-mono text-text-secondary">Open this screen from the Finals tab in admin.</p>
      </main>
    );
  }
  const { pitchSeconds, pitchSegments } = formatForCohort(cohort);
  return <StageScreen cohort={cohort} pitchSeconds={pitchSeconds} segments={pitchSegments} />;
}
