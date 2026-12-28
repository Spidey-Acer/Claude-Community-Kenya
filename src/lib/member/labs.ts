/**
 * The member's Impact Labs. A lab row has no user id, so it is matched by the
 * account's own address, under the same gate as the Impact Lab page. A fixed
 * number of queries, none per row. The frozen run JSON holds other people's
 * details and never leaves this file.
 */
import { prisma } from "@/lib/prisma";
import { eventEnd } from "@/lib/event-dates";
import { resolveMemberEvents } from "@/lib/impact-lab/event-store";
import { extractFrozenTeams } from "@/lib/impact-lab/member";
import { formatForCohort } from "@/lib/impact-lab/event-format";
import { isResultsSnapshot, placementFor } from "@/lib/impact-lab/results";
import { placementTitle, resultCardPath, resultCardSecret, resultCardSlug, soloPlaceWords } from "@/lib/impact-lab/result-card";
import { announcedWinners } from "@/lib/impact-lab/announced-winners";
import { needsConfirm, type Account } from "./account";

const MAX_LABS = 5;
/** A lab still marked LIVE this long after its day no longer leads the page. */
const OVER_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

export interface LabEntry {
  cohort: string;
  eventName: string;
  participantId: string;
  /** Everyone enters on their own: no team and no matching, whatever the run holds. */
  solo: boolean;
  live: boolean;
  /** Its day is well past, whatever the status says. */
  over: boolean;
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
  const events = (await resolveMemberEvents(account.email.toLowerCase(), account.id)).slice(0, MAX_LABS);
  if (events.length === 0) return [];

  const linked = events.map((e) => e.publicEventId).filter((id): id is string => Boolean(id));
  const [days, participants, runs] = await Promise.all([
    // The public event a lab ran at: the linked one, else the one sharing its slug.
    prisma.event.findMany({
      where: { OR: [{ id: { in: linked } }, { slug: { in: events.map((e) => e.cohort) } }] },
      select: { id: true, slug: true, date: true, time: true },
    }),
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
    const solo = Boolean(formatForCohort(event.cohort).shortEntry);
    // A solo place is what was announced: the scores alone never name anyone.
    const soloRank = solo && published && team ? announcedWinners(published).find((w) => w.teamId === team.id)?.rank : undefined;
    const placement = !solo && published && team ? placementFor(published, team.id) : null;
    const result = soloRank ? soloPlaceWords(soloRank) : placement ? placementTitle(placement) : null;
    const day = days.find((d) => d.id === event.publicEventId) ?? days.find((d) => d.slug === event.cohort);
    // With no public event to read, the entry deadline is the only date a lab has.
    const ended = day ? eventEnd(day.date, day.time) : (run?.submissionsCloseAt ?? null);
    return {
      over: ended !== null && Date.now() > ended.getTime() + OVER_AFTER_MS,
      cohort: event.cohort,
      eventName: event.name,
      participantId: event.participantId,
      solo,
      live: event.status === "LIVE",
      teamName: team?.name ?? null,
      projectName: submission?.projectName ?? null,
      result,
      cardPath: result && run && team && secret ? resultCardPath(resultCardSlug(run.id, team.id, secret)) : null,
      resultsPublishedAt: published ? run!.resultsPublishedAt : null,
      submissionsCloseAt: run?.submissionsCloseAt ?? null,
      submitted: Boolean(submission),
      checkedIn: Boolean(person?.checkedInAt),
      profileDone: Boolean(person?.consentToMatch),
      publicEventId: event.publicEventId,
    };
  });
}
