/**
 * The member's Impact Labs. A lab row has no user id, so it is matched by the
 * account's own address, under the same gate as the Impact Lab page. A fixed
 * number of queries, none per row. The frozen run JSON holds other people's
 * details and never leaves this file.
 */
import { prisma } from "@/lib/prisma";
import { resolveMemberEvents } from "@/lib/impact-lab/event-store";
import { extractFrozenTeams } from "@/lib/impact-lab/member";
import { formatForCohort } from "@/lib/impact-lab/event-format";
import { isResultsSnapshot, placementFor } from "@/lib/impact-lab/results";
import { placementTitle, resultCardPath, resultCardSecret, resultCardSlug } from "@/lib/impact-lab/result-card";
import { needsConfirm, type Account } from "./account";

const MAX_LABS = 5;

export interface LabEntry {
  cohort: string;
  eventName: string;
  participantId: string;
  /** Everyone enters on their own: no team and no matching, whatever the run holds. */
  solo: boolean;
  live: boolean;
  teamName: string | null;
  projectName: string | null;
  /** "Winner", "Runner-up", "Third place" or "Built"; null until results are out. */
  result: string | null;
  cardPath: string | null;
  resultsPublishedAt: Date | null;
  submissionsCloseAt: Date | null;
  submitted: boolean;
  checkedIn: boolean;
  profileDone: boolean;
  publicEventId: string | null;
}

export async function loadLabs(account: Account): Promise<LabEntry[]> {
  if (needsConfirm(account)) return [];
  const events = (await resolveMemberEvents(account.email.toLowerCase())).slice(0, MAX_LABS);
  if (events.length === 0) return [];

  const [participants, runs] = await Promise.all([
    prisma.impactLabParticipant.findMany({
      where: { id: { in: events.map((e) => e.participantId) } },
      select: { id: true, consentToMatch: true, checkedInAt: true },
    }),
    prisma.impactLabMatchRun.findMany({
      where: { cohort: { in: events.map((e) => e.cohort) }, isFinal: true },
      orderBy: { createdAt: "desc" },
      select: { id: true, cohort: true, result: true, submissionsCloseAt: true, resultsPublishedAt: true, resultsSnapshot: true },
    }),
  ]);

  const mine = events.map((event) => {
    const run = runs.find((r) => r.cohort === event.cohort) ?? null;
    const team = run ? (extractFrozenTeams(run.result)?.find((t) => t.memberIds.includes(event.participantId)) ?? null) : null;
    return { event, run, team };
  });
  const teams = mine.filter((m) => m.run && m.team);
  const submissions = teams.length
    ? await prisma.impactLabSubmission.findMany({
        where: { OR: teams.map((m) => ({ runId: m.run!.id, teamId: m.team!.id })) },
        select: { runId: true, teamId: true, projectName: true },
      })
    : [];
  const secret = resultCardSecret();

  return mine.map(({ event, run, team }) => {
    const person = participants.find((p) => p.id === event.participantId);
    const submission = run && team ? submissions.find((s) => s.runId === run.id && s.teamId === team.id) : undefined;
    const published = run?.resultsPublishedAt && isResultsSnapshot(run.resultsSnapshot) ? run.resultsSnapshot : null;
    const placement = published && team ? placementFor(published, team.id) : null;
    return {
      cohort: event.cohort,
      eventName: event.name,
      participantId: event.participantId,
      solo: Boolean(formatForCohort(event.cohort).shortEntry),
      live: event.status === "LIVE",
      teamName: team?.name ?? null,
      projectName: submission?.projectName ?? null,
      result: placement ? placementTitle(placement) : null,
      cardPath: placement && run && team && secret ? resultCardPath(resultCardSlug(run.id, team.id, secret)) : null,
      resultsPublishedAt: published ? run!.resultsPublishedAt : null,
      submissionsCloseAt: run?.submissionsCloseAt ?? null,
      submitted: Boolean(submission),
      checkedIn: Boolean(person?.checkedInAt),
      profileDone: Boolean(person?.consentToMatch),
      publicEventId: event.publicEventId,
    };
  });
}
