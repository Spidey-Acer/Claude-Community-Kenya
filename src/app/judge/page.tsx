import type { Metadata } from "next";
import { readJudgeSession } from "@/lib/impact-lab/judge-access";
import { listEvents } from "@/lib/impact-lab/event-store";
import { prisma } from "@/lib/prisma";
import type { NightRecord } from "./JudgeBrief";
import { JudgeGate } from "./JudgeGate";

/**
 * Judge entry point.
 *
 * Deliberately outside /admin and unlinked from navigation: judges have no
 * accounts tonight, so this is a code-gated door rather than a staff surface.
 * noindex because it is a one-night operational page, not site content.
 */
export const metadata: Metadata = {
  title: "Judging | Impact Lab",
  description: "Score the Impact Lab demos.",
  robots: { index: false, follow: false },
};

/** Deadline and the organisers' words for each event, for the brief. */
async function readNights(): Promise<Record<string, NightRecord>> {
  try {
    const [events, runs] = await Promise.all([
      listEvents(),
      prisma.impactLabMatchRun.findMany({
        where: { isFinal: true },
        orderBy: { createdAt: "desc" },
        select: { cohort: true, submissionsCloseAt: true },
      }),
    ]);
    return Object.fromEntries(
      events.map((event) => [
        event.cohort,
        {
          closeAt: runs.find((run) => run.cohort === event.cohort)?.submissionsCloseAt?.toISOString() ?? null,
          formatNote: event.formatNote ?? null,
          groundRules: event.groundRules ?? null,
        },
      ]),
    );
  } catch {
    // The brief still stands without them; scoring must not depend on this read.
    return {};
  }
}

export default async function JudgePage() {
  const session = await readJudgeSession();

  return (
    // No padding here on purpose: the signed-in screen has a sticky header
    // that has to sit flush against the top of the viewport, so each state
    // below owns its own gutters.
    <main className="karibu min-h-screen bg-paper">
      <JudgeGate initialJudge={session?.displayName ?? null} nights={session ? await readNights() : undefined} />
    </main>
  );
}
