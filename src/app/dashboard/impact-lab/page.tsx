import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { REQUIRE_EMAIL_VERIFICATION } from "@/lib/email-verification";
import { validCohort, pickMemberEvent } from "@/lib/impact-lab/event-lifecycle";
import { openRegistrationEvent, resolveMemberEvents } from "@/lib/impact-lab/event-store";
import { resolveRubric } from "@/lib/impact-lab/rubric-store";
import { totalOutOf } from "@/lib/impact-lab/judging";
import { getConversationsReportForEvent } from "@/lib/conversations/queries";
import { H1, LEAD, LINK } from "@/components/karibu/kit/tokens";
import { VerifyEmailBanner } from "../VerifyEmailBanner";
import { extractFrozenTeams } from "@/lib/impact-lab/member";
import { isResultsSnapshot, type ResultsSnapshot } from "@/lib/impact-lab/results";
import { formatForCohort } from "@/lib/impact-lab/event-format";
import { loadSoloState, requestedSoloEvent } from "../solo-state";
import { ImpactLabClient } from "./ImpactLabClient";
import { resultsSubtitle } from "./resultsViewCopy";

export const metadata: Metadata = {
  title: "Impact Lab",
  description: "Your Impact Lab page.",
  robots: { index: false, follow: false },
};

export default async function ImpactLabPage({
  searchParams,
}: {
  searchParams: Promise<{ cohort?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.email || !session.user.id) {
    redirect("/login?callbackUrl=/dashboard/impact-lab");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { emailVerified: true, emailConfirmedAt: true },
  });
  if (!user) redirect("/login");

  const email = session.user.email.toLowerCase();
  const { cohort: requestedCohort } = await searchParams;
  // An unconfirmed account may be holding someone else's address: it is shown
  // no history of that address, results view included.
  const memberEvents = REQUIRE_EMAIL_VERIFICATION && !user.emailVerified ? [] : await resolveMemberEvents(email, session.user.id);
  const openEvent = await openRegistrationEvent();
  // With no event named in the URL, the event open right now leads. A
  // returning member who has not yet joined it lands on its registration
  // (its own tracks), not on their previous event with a banner; their older
  // events stay one click away in the switcher below.
  const namedSolo = await requestedSoloEvent(
    validCohort(requestedCohort),
    memberEvents.map((e) => e.cohort),
  );
  const picked = namedSolo ? null : pickMemberEvent(
    memberEvents,
    validCohort(requestedCohort) ?? openEvent?.cohort ?? null
  ) ?? (namedSolo || openEvent ? null : pickMemberEvent(memberEvents, null));
  // No event of the member's own: fall back to whatever is currently open
  // for self-registration, so the page still names something and the
  // registration invitation can appear — same fallback the dashboard card
  // and the profile route use.
  const activeEvent = namedSolo ?? picked ?? openEvent;
  const cohortActive = activeEvent?.status === "LIVE";
  // A returning participant — someone with a membership of their own
  // (`picked`, however old or closed) who is not yet a member of the event
  // now open — still deserves the invitation to join it. Additive to
  // `activeEvent`, not a replacement: their own event keeps driving the
  // page's main content below; this only decides whether the invite banner
  // also shows. A member with no event of their own already sees the full
  // invite as their main view (`activeEvent = openEvent` above), so there is
  // nothing more to add there.
  const inviteEvent =
    picked && openEvent && openEvent.cohort !== picked.cohort ? openEvent : null;
  const conversationsReport = activeEvent?.conversationsEventId
    ? await getConversationsReportForEvent(activeEvent.conversationsEventId)
    : null;
  // What the side rail shows a team during the build, all off the event
  // record so the next event needs no code change. The rubric is reduced to
  // label, points at full marks and the denominator: `weight` is the points a
  // criterion contributes, which under "normalized" scoring is not `max`
  // (a 1 to 5 scale worth 25 points) and under "points" scoring equals it.
  const eventInfo = activeEvent
    ? {
        formatNote: activeEvent.formatNote,
        groundRules: activeEvent.groundRules,
        location: activeEvent.location,
        dates: activeEvent.dates,
      }
    : null;
  // Whether this event's results are out, and the viewer's own ranked
  // project if so — for the header line only. The client fetches the full
  // payload itself; this reads just enough of the same published run to
  // say "Results are in" above it on first paint, and never an unpublished
  // snapshot (the guard is the results route's own).
  const finalRun = activeEvent
    ? await prisma.impactLabMatchRun.findFirst({
        where: { cohort: activeEvent.cohort, isFinal: true },
        orderBy: { createdAt: "desc" },
        select: { result: true, resultsPublishedAt: true, resultsSnapshot: true },
      })
    : null;
  const resultsPublished = Boolean(finalRun?.resultsPublishedAt && isResultsSnapshot(finalRun.resultsSnapshot));
  let viewerProject: string | null = null;
  if (resultsPublished && finalRun && picked) {
    const snapshot = finalRun.resultsSnapshot as unknown as ResultsSnapshot;
    const team = extractFrozenTeams(finalRun.result)?.find((t) => t.memberIds.includes(picked.participantId));
    viewerProject = team ? (snapshot.ranking.find((r) => r.teamId === team.id)?.projectName ?? null) : null;
  }
  const fullRubric = activeEvent ? await resolveRubric(activeEvent.cohort) : null;
  const rubric = fullRubric
    ? {
        label: fullRubric.label,
        criteria: fullRubric.criteria.map((c) => ({ key: c.key, label: c.label, max: c.weight })),
        totalOutOf: totalOutOf(fullRubric),
      }
    : null;

  const solo =
    activeEvent && formatForCohort(activeEvent.cohort).shortEntry
      ? await loadSoloState(
          activeEvent,
          picked?.participantId ?? null,
          !user.emailConfirmedAt,
        )
      : null;

  return (
    <div className="pb-12 pt-4 sm:pt-8">
      <div className="mx-auto max-w-6xl px-5 md:px-10">
        <header className="mb-6">
          <Link href="/dashboard" className={`gap-1.5 ${LINK}`}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            Dashboard
          </Link>
          {/* The event's own name while it runs; the generic title once it
              has wrapped, when this page is a record rather than a venue. */}
          <h1 className={H1}>
            {cohortActive && activeEvent?.name ? activeEvent.name : "Impact Lab Hackathon"}
          </h1>
          <p className={`mt-2 ${LEAD}`}>
            {resultsSubtitle({ cohortActive: Boolean(cohortActive), published: resultsPublished, projectName: solo ? null : viewerProject, solo: solo !== null })}
          </p>
        </header>

        {/* A member of more than one event (past + current, or two
            concurrent ones) picks which to view here — plain links, not
            client state, so the choice survives a reload and is shareable.
            Fewer than two memberships: nothing to switch between. */}
        {(memberEvents.length > 1 || (memberEvents.length > 0 && !picked)) && (
          <nav aria-label="Choose event" className="mb-6 flex flex-wrap gap-2">
            {memberEvents.map((e) => (
              <Link
                key={e.cohort}
                href={`/dashboard/impact-lab?cohort=${encodeURIComponent(e.cohort)}`}
                className={
                  picked?.cohort === e.cohort
                    ? "inline-flex min-h-11 items-center rounded-full border border-band-bg bg-band-bg px-4 py-2 font-inter text-small font-semibold text-on-band"
                    : "inline-flex min-h-11 items-center rounded-full border border-sand-2 bg-paper-card px-4 py-2 font-inter text-small font-semibold text-ink-soft hover:border-clay"
                }
              >
                {e.name}
              </Link>
            ))}
          </nav>
        )}

        {/* Gate on the same flag the API uses. When verification is off we send
            no verification mail, so blocking here on emailVerified alone locks
            out every account created before the flag flipped, with no way to
            comply — the participant is told to check an inbox nothing was sent
            to. */}
        {/* The verification gate only exists to protect a live matching
            profile. With the cohort closed there is nothing left to gate, and
            asking someone to verify an email to view a finished event's record
            is a dead end. */}
        {cohortActive && !solo && REQUIRE_EMAIL_VERIFICATION && !user.emailVerified ? (
          <>
            <VerifyEmailBanner />
            <p className="font-inter text-small text-ink-soft">
              Verify your email to open your hackathon matching profile. This
              confirms the email you registered with on Luma is really yours.
            </p>
          </>
        ) : (
          <ImpactLabClient
            // Forces a clean remount when the switcher picks a different
            // event — otherwise the previous event's team/results state
            // would flash under the newly-highlighted chip until the
            // refetch lands.
            key={activeEvent?.cohort}
            sessionEmail={session.user.email}
            cohortActive={Boolean(cohortActive)}
            cohortLabel={activeEvent?.name ?? "Impact Lab"}
            cohort={activeEvent?.cohort}
            tracks={activeEvent?.tracks ?? []}
            inviteEvent={
              inviteEvent
                ? { cohort: inviteEvent.cohort, name: inviteEvent.name, tracks: inviteEvent.tracks }
                : null
            }
            conversationsReport={conversationsReport}
            eventInfo={eventInfo}
            rubric={rubric}
            solo={solo}
          />
        )}
      </div>
    </div>
  );
}
