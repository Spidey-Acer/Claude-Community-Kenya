"use client";

import { useEffect, useState } from "react";
import { formatForCohort } from "@/lib/impact-lab/event-format";
import type { SoloState } from "@/components/member/solo-event-copy";
import { SoloPanel } from "./SoloPanel";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Laptop,
  Pencil,
  SearchX,
  Sparkles,
  Users,
} from "lucide-react";
import type {
  MemberProfile,
  MemberTeamStatus,
  TeamRevealView,
} from "@/lib/impact-lab/member";
import type { Judge, OnStage } from "@/lib/impact-lab/roster";
import { SOCIAL_LINKS } from "@/lib/constants";
import { DeadlineCountdown } from "./DeadlineCountdown";
import { MatchProfileForm, type MatchProfileTrack } from "./MatchProfileForm";
import { TeamReveal } from "./TeamReveal";
import { TrackPicker } from "./TrackPicker";
import { TrackGuide } from "./TrackGuide";
import { JoinRequestCard } from "./JoinRequestCard";
import { JudgesPanel } from "./JudgesPanel";
import { NightRail, type NightRailEvent, type NightRailRubric } from "./NightRail";
import { ResultsView, type ResultsViewProps } from "./ResultsView";
import { ConversationsReportCard } from "./ConversationsReportCard";
import type { ConversationsReportView } from "@/lib/conversations/queries";

interface ProfileResponse {
  success?: boolean;
  registered?: boolean;
  profile?: MemberProfile;
  error?: string;
}

interface TeamResponse {
  success?: boolean;
  status?: MemberTeamStatus;
  team?: TeamRevealView;
  /** The published panel. Absent on an older response — degrades to no section. */
  judges?: Judge[];
  /** The team the desk has on stage. Absent on an older response. */
  onStage?: OnStage | null;
  error?: string;
}

interface ResultsResponse {
  success?: boolean;
  published?: boolean;
  results?: ResultsViewProps["results"];
  viewerHadTeam?: boolean;
  yourTeam?: ResultsViewProps["yourTeam"];
  rubric?: ResultsViewProps["rubric"];
  error?: string;
}

type Phase =
  | "loading"
  | "error"
  | "not-registered"
  | "profile"
  | "unassigned"
  | "revealed"
  | "results";

interface InviteEvent {
  cohort: string;
  name: string;
  /** The invited event's own tracks: registering into it must offer these,
   *  never the tracks of the event the page is currently showing. */
  tracks?: MatchProfileTrack[];
}

/**
 * Client state machine for /dashboard/impact-lab. The server page has already
 * enforced session + verified email; this component derives one of the four
 * spec states from GET /api/impact-lab/profile and GET /api/impact-lab/team:
 * not-registered, profile form, waiting (profile saved, teams pending), reveal.
 */
export function ImpactLabClient({
  sessionEmail,
  cohortActive,
  cohortLabel,
  cohort,
  tracks,
  inviteEvent,
  conversationsReport,
  eventInfo = null,
  rubric = null,
  solo = null,
}: {
  sessionEmail: string;
  cohortActive: boolean;
  /** Name of the event now running, so registration copy can say which one. */
  cohortLabel: string;
  /**
   * The event these API calls read — appended as `?cohort=` on every fetch.
   * Undefined when the caller has no resolvable event (nothing to scope to).
   */
  cohort?: string;
  /** The active event's declared tracks, passed straight to MatchProfileForm. */
  tracks?: MatchProfileTrack[];
  /**
   * A different event, currently open for registration, that the caller is
   * not yet a member of — set only when the caller already has an event of
   * their own (`cohort` above may be an old, closed one). Additive: renders
   * as a banner above whatever `cohort`'s own state is showing, never in
   * place of it. Null when there's nothing more to invite the caller into.
   */
  inviteEvent?: InviteEvent | null;
  /** The Claude Conversations report for this cohort's linked event, if any. */
  conversationsReport?: ConversationsReportView | null;
  /**
   * The active event's own format note, ground rules, location and dates,
   * read off the event record for the revealed-phase side rail. Null when
   * there is no resolvable event, in which case the rail has nothing to say.
   */
  eventInfo?: NightRailEvent | null;
  /** The event's judging rubric, reduced to what a participant is shown. */
  rubric?: NightRailRubric | null;
  /** Set for a solo event: no profile, pool or team screens. */
  solo?: SoloState | null;
}) {
  const router = useRouter();
  const cohortQuery = cohort ? `?cohort=${encodeURIComponent(cohort)}` : "";
  const [phase, setPhase] = useState<Phase>("loading");
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [team, setTeam] = useState<TeamRevealView | null>(null);
  const [judges, setJudges] = useState<Judge[]>([]);
  // Seeded from the same payload the team card comes from, so the "you're on
  // stage" banner is right on first paint instead of up to 30s late. Kept
  // current after that by TeamReveal's existing poll.
  const [onStage, setOnStage] = useState<OnStage | null>(null);
  const [results, setResults] = useState<ResultsViewProps | null>(null);
  const [editing, setEditing] = useState(false);
  // An object payload distinguishes registering into `inviteEvent` (from the
  // additive banner, which can appear over any phase) from `true` — the
  // not-registered card's own flow, registering into `cohort` itself. Holding
  // the target cohort in state (captured at click time) rather than a literal
  // tag keeps the two paths mutually exclusive by construction in `onSaved`
  // below — there's no way to reach the invite's navigation branch without an
  // actual cohort to navigate to.
  const [registering, setRegistering] = useState<boolean | { cohort: string }>(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/impact-lab/profile${cohortQuery}`),
      fetch(`/api/impact-lab/team${cohortQuery}`),
      // Caught here, not left to reject Promise.all: the results endpoint is
      // rate-limited per client IP (RESULTS_READ), and hackathon venues put dozens
      // of participants behind one NAT address. A burst right after the
      // results email goes out can 429 this single fetch — that must not
      // black out profile/team, which have nothing to do with results.
      fetch(`/api/impact-lab/results${cohortQuery}`).catch(() => null),
    ])
      .then(async ([profileRes, teamRes, resultsRes]) => {
        const profileJson: ProfileResponse = await profileRes.json();
        const teamJson: TeamResponse = await teamRes.json();
        // Soft-fail only: a missing/non-ok/malformed results response
        // degrades to "not published yet" instead of failing the page.
        // Profile and team below keep their existing all-or-nothing checks.
        let resultsJson: ResultsResponse = { success: true, published: false };
        if (resultsRes && resultsRes.ok) {
          try {
            const parsed: ResultsResponse = await resultsRes.json();
            if (parsed.success) resultsJson = parsed;
          } catch {
            // Malformed body — treat as not published, same as a 429.
          }
        }
        if (!active) return;
        if (
          !profileRes.ok ||
          !profileJson.success ||
          !teamRes.ok ||
          !teamJson.success
        ) {
          setPhase("error");
          return;
        }

        // Results published takes precedence over the team reveal — once
        // results are out, the hackathon is over and this is what matters.
        // `rubric` travels on every response the route sends (see its own
        // doc comment), so its absence here means a malformed payload —
        // treated the same as "not published yet" rather than rendering the
        // results view with no criteria to show.
        if (resultsJson.published && resultsJson.results && resultsJson.rubric) {
          setResults({
            results: resultsJson.results,
            viewerHadTeam: resultsJson.viewerHadTeam === true,
            yourTeam: resultsJson.yourTeam,
            rubric: resultsJson.rubric,
          });
          setPhase("results");
          return;
        }

        // Set before the status branching below: the panel is event-wide and
        // travels on both the revealed and unassigned payloads.
        setJudges(teamJson.judges ?? []);
        setOnStage(teamJson.onStage ?? null);

        if (teamJson.status === "revealed" && teamJson.team) {
          setTeam(teamJson.team);
          setPhase("revealed");
          return;
        }
        if (!profileJson.registered || !profileJson.profile) {
          setPhase("not-registered");
          return;
        }
        setProfile(profileJson.profile);
        setPhase(teamJson.status === "unassigned" ? "unassigned" : "profile");
      })
      .catch(() => {
        if (active) setPhase("error");
      });
    return () => {
      active = false;
    };
  }, [reloadKey, cohortQuery]);

  // Published results still come through below; everything else is one panel.
  if (solo && phase !== "results" && phase !== "loading") {
    return (
      <div className="max-w-3xl">
        {conversationsReport && <ConversationsReportCard report={conversationsReport} />}
        <SoloPanel state={solo} />
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <p
        className="font-inter text-small text-ink-muted"
        role="status"
        aria-live="polite"
      >
        Loading your Impact Lab page…
      </p>
    );
  }

  if (phase === "error") {
    return (
      <div className="max-w-3xl rounded-card border border-error bg-paper-card p-5">
        <p className="flex items-center gap-2 font-inter text-small text-error">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Couldn&apos;t load your Impact Lab status.
        </p>
        <button
          onClick={() => {
            setPhase("loading");
            setReloadKey((k) => k + 1);
          }}
          className="min-h-11 mt-3 inline-flex items-center gap-1.5 rounded-ctl border border-sand bg-paper-card px-4 py-1.5 text-small font-inter text-ink-soft hover:border-clay hover:text-clay transition-colors"
        >
          Try again
        </button>
      </div>
    );
  }

  // Registering takes over the screen regardless of what else is showing —
  // triggered either by the not-registered card's own button (`true`,
  // registering into `cohort`) or by the invite banner below (`{ cohort }`,
  // registering into `inviteEvent`). Self-registration always targets
  // whichever event is open server-side, so the form itself doesn't need to
  // know which one; only what happens after saving differs.
  if (registering) {
    return (
      <div className="max-w-3xl">
      <MatchProfileForm
        isNew
        cohort={typeof registering === "object" ? registering.cohort : cohort}
        tracks={typeof registering === "object" ? (inviteEvent?.tracks ?? []) : tracks}
        profile={{
          fullName: "",
          email: sessionEmail,
          phone: null,
          institution: null,
          experienceLevel: "BEGINNER",
          primaryRole: "",
          secondaryRoles: [],
          technicalSkills: [],
          interests: [],
          availability: [],
          projectIdeas: null,
          preferredTeammates: [],
          blockedTeammates: [],
          // Matched by default: newcomers untick to choose their own team
          // instead (organiser's rule, 2026-11-28).
          consentToMatch: true,
          consentToShareContact: false,
        }}
        onSaved={() => {
          if (typeof registering === "object") {
            // Registered into a different event than the one this page is
            // currently showing — navigate to it so the server re-resolves
            // membership (now including the row just created) and the page
            // renders that event's own state, not a stale reload of the old
            // one. router.refresh() forces the server component to re-run
            // rather than serve a cached RSC payload for this URL.
            router.push(`/dashboard/impact-lab?cohort=${encodeURIComponent(registering.cohort)}`);
            router.refresh();
            return;
          }
          setRegistering(false);
          setPhase("loading");
          setReloadKey((k) => k + 1);
        }}
        onCancel={() => setRegistering(false)}
      />
      </div>
    );
  }

  // Everything past this point is `cohort`'s own state — the invite banner,
  // when present, renders once above it rather than inside every branch.
  const content = (() => {
    if (phase === "results" && results) {
      return (
        <ResultsView
          results={results.results}
          viewerHadTeam={results.viewerHadTeam}
          cohort={cohort}
          yourTeam={results.yourTeam}
          rubric={results.rubric}
        />
      );
    }

    if (phase === "revealed" && team) {
      const hasTracks = Boolean(tracks && tracks.length > 0);
      // The leader travels on the team payload as a flag per member, which is
      // all the picker needs to decide between "you may move the team",
      // "ask <name>" and "nobody has claimed this team yet".
      const leader = team.members.find((m) => m.isLeader) ?? null;
      // Two columns from lg up: the team and its actions on the left, the
      // countdown and the event's reference notes in a sticky 20rem rail on
      // the right. Below lg the same three grid children stack as countdown,
      // main column, rail, so the deadline is still the first thing on a
      // phone and nothing renders twice.
      //
      // The rail wrapper is `display: contents` below lg, which hands the
      // countdown and NightRail to the outer grid as separate items whose
      // `order-*` puts the main column between them. At lg it becomes a real
      // block again so the two share one sticky containing block: a sticky
      // item cannot leave its own grid row, so the countdown could never
      // stick from a row of its own above NightRail.
      return (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
          <div className="contents lg:col-start-2 lg:row-start-1 lg:block lg:self-start lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:overscroll-contain">
            {cohortActive && (
              <div className="order-1 sticky top-header z-20 lg:static lg:mb-8">
                <DeadlineCountdown cohort={cohort} compact />
              </div>
            )}
            <div className="order-3">
              <NightRail event={eventInfo} rubric={rubric} judges={judges} />
            </div>
          </div>

          <div className="order-2 min-w-0 space-y-6 lg:col-start-1 lg:row-start-1">
            {/* Remount on an actual track change so `useOwnTrack` re-fetches:
                the hook loads once per mount, and a stale own-track against the
                team's new one would show the mismatch warning to the very
                person who just moved the team. */}
            <TeamReveal
              key={team.trackKey ?? ""}
              team={team}
              onStage={onStage}
              onOnStageChange={setOnStage}
              cohortActive={cohortActive}
              cohort={cohort}
              tracks={tracks}
              // Refetch in place. Dropping to "loading" first would unmount the
              // team card and replay its entrance animation on every accept —
              // the phase is already "revealed" and the load below sets it again.
              onTeamChanged={() => setReloadKey((k) => k + 1)}
            />
            {cohortActive && hasTracks && (
              <TrackPicker
                cohort={cohort}
                tracks={tracks!}
                team={{
                  trackKey: team.trackKey,
                  table: team.table,
                  leaderName: leader?.fullName ?? null,
                  iAmLeader: leader?.isSelf ?? false,
                }}
                // Refetch team + profile in place. Deliberately not
                // setPhase("loading") — that would unmount TrackPicker and take
                // the server's confirmation message away before it is read.
                onTeamTrackChanged={() => setReloadKey((k) => k + 1)}
              />
            )}
            {hasTracks && (
              // Keyed for the same reason as TeamReveal above: the guide seeds
              // which cards are open once, at mount. Without a remount a moved
              // team gets its new track sorted first but collapsed, with the
              // old one still expanded.
              <TrackGuide
                key={team.trackKey ?? ""}
                cohort={cohort}
                tracks={tracks!}
                teamTrackKey={team.trackKey}
              />
            )}
          </div>
        </div>
      );
    }

    // ─── Closed cohort ─────────────────────────────────────────────────────
    // Past this point every branch invites an action — complete your profile,
    // wait for teams, contact an organiser before the event. None of that is
    // true once the cohort closes, so a participant without a team sees the
    // record and everyone else is told plainly that nothing is running.
    if (!cohortActive) {
      return (
        <section
          className="rounded-card border border-sand bg-paper-card p-4 sm:p-6"
          aria-label="Impact Lab archive"
        >
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl border border-sand bg-paper-card">
              <Clock className="h-5 w-5 text-ink-muted" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-inter text-body font-semibold text-ink">
                Impact Lab has wrapped
              </h2>
              <p className="mt-2 text-small leading-relaxed text-ink-soft">
                {profile
                  ? "Thanks for taking part. Your matching profile is kept as part of the event record and is no longer editable."
                  : "There's no Impact Lab running right now. When the next one opens, this is where your matching profile and team will appear."}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={SOCIAL_LINKS.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-11 inline-flex items-center gap-1.5 rounded-ctl border border-band-bg bg-band-bg px-4 py-1.5 font-inter text-small font-semibold text-on-band transition-colors hover:bg-band-bg-hover"
                >
                  Hear about the next one
                </a>
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (phase === "not-registered") {
      return (
        <section
          className="rounded-card border border-clay bg-paper-card p-4 sm:p-6"
          aria-label="Registration not found"
        >
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl border border-clay bg-paper-alt">
              <SearchX className="h-5 w-5 text-clay" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-inter text-body font-semibold text-ink">
                No registration found for {cohortLabel}
              </h2>
              <p className="mt-2 text-small text-ink-soft leading-relaxed">
                We couldn&apos;t find a registration under{" "}
                <span className="break-all font-inter text-ink">{sessionEmail}</span>{" "}
                for <span className="text-ink">{cohortLabel}</span>. If
                you are attending that event, register here using the same email
                you gave the organisers. That address is what links this account
                to your team. Your team leader then adds you to the team.
              </p>
              <p className="mt-2 text-small text-ink-soft leading-relaxed">
                Not attending? Nothing to do. This card only concerns the event
                currently running.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={() => setRegistering(true)}
                  className="inline-flex w-full min-h-11 items-center justify-center gap-1.5 rounded-ctl border border-band-bg bg-band-bg px-4 py-1.5 text-small font-inter font-semibold text-on-band hover:bg-band-bg-hover transition-colors sm:w-auto"
                >
                  Register now
                </button>
                <a
                  href={SOCIAL_LINKS.discord}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-ctl border border-sand bg-paper-card px-4 py-1.5 text-small font-inter text-ink-soft hover:border-clay hover:text-clay transition-colors"
                >
                  Discord
                </a>
                <a
                  href={SOCIAL_LINKS.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-ctl border border-sand bg-paper-card px-4 py-1.5 text-small font-inter text-ink-soft hover:border-clay hover:text-clay transition-colors"
                >
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (!profile) return null;

    if (phase === "unassigned") {
      const hasTracks = Boolean(tracks && tracks.length > 0);
      return (
        <div className="space-y-6">
          {cohortActive && (
            <div className="sticky top-header z-20">
              <DeadlineCountdown cohort={cohort} compact />
            </div>
          )}
          {cohortActive && hasTracks && <TrackPicker cohort={cohort} tracks={tracks!} />}
          <section
            className="rounded-card border border-clay bg-paper-card p-4 sm:p-6"
            aria-label="Team status"
          >
            <div className="flex flex-wrap items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl border border-clay bg-paper-alt">
                <Users className="h-5 w-5 text-clay" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-inter text-body font-semibold text-ink">
                  You&apos;re not on a team yet
                </h2>
                <p className="mt-2 text-small text-ink-soft leading-relaxed">
                  {profile.consentToMatch
                    ? "Ask to join a team below to get on one now. The organizers can also place you on a team once they have checked you in at the desk. You can also reach out on "
                    : "You chose to pick your own team: ask to join one below. To be placed by the organizers instead, tick \"Place me on a team\" in your profile. You can also find an organizer at the venue, or reach out on "}
                  <a
                    href={SOCIAL_LINKS.discord}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-clay font-semibold hover:text-clay-dark"
                  >
                    Discord
                  </a>{" "}
                  or{" "}
                  <a
                    href={SOCIAL_LINKS.whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-clay font-semibold hover:text-clay-dark"
                  >
                    WhatsApp
                  </a>{" "}
                  and we&apos;ll find you a spot on a team.
                </p>
              </div>
            </div>
          </section>

          {/* Finding an organiser in a loud room is not a plan. This lets the
              person raise one ask that every team in their track with room can
              see and accept — the only self-service way onto a team once the
              roster is locked. `onPlaced` re-runs the load above, which flips
              this whole branch to the team reveal. */}
          {cohortActive && (
            <JoinRequestCard
              cohort={cohort}
              tracks={tracks}
              onPlaced={() => {
                setPhase("loading");
                setReloadKey((k) => k + 1);
              }}
            />
          )}

          <JudgesPanel judges={judges} />

          <section
            className="rounded-card border border-sand bg-paper-card p-5"
            aria-label="Your matching profile"
          >
            <p className="font-inter text-caption text-ink-muted mb-2">
              Your matching profile
            </p>
            <p className="font-inter text-small text-ink">
              {profile.fullName}
            </p>
            <p className="mt-1 font-inter text-caption text-ink-muted">
              {profile.primaryRole} &middot;{" "}
              {profile.experienceLevel.toLowerCase()}
            </p>
            {profile.technicalSkills.length > 0 && (
              <p className="mt-1 font-inter text-caption text-ink-muted">
                {profile.technicalSkills.join(", ")}
              </p>
            )}
          </section>

          {hasTracks && <TrackGuide cohort={cohort} tracks={tracks!} />}
        </div>
      );
    }

    // phase === "profile": teams not final yet. A profile counts as complete
    // once the member has opted in to matching (imported rows start at false).
    const profileComplete = profile.consentToMatch;

    if (profileComplete && !editing) {
      return (
        <div className="space-y-6">
          <section
            className="rounded-card border border-clay bg-paper-card p-4 sm:p-6"
            aria-label="Profile status"
          >
            <div className="flex flex-wrap items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl border border-clay bg-paper-alt">
                <Clock className="h-5 w-5 text-clay" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-inter text-body font-semibold text-ink">
                  Profile saved. You&apos;re in the matching pool
                </h2>
                <p className="mt-1 text-small text-ink-soft">
                  Teams are revealed during the event. This page updates itself
                  the moment your team is ready, so there is no need to refresh.
                </p>
              </div>
            </div>
          </section>

          {tracks && tracks.length > 0 && <TrackGuide cohort={cohort} tracks={tracks} />}

          <section
            aria-label="What happens next"
            className="rounded-card border border-sand bg-paper-card p-5"
          >
            <h3 className="mb-3 flex items-center gap-2 font-inter text-caption text-ink-muted">
              <Sparkles className="h-3.5 w-3.5 text-clay" />
              What happens next
            </h3>
            <ol className="space-y-2.5 text-small text-ink-soft">
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 font-inter text-caption text-clay">1.</span>
                <span>
                  Organizers run the matcher against everyone&apos;s profile:
                  roles, skills, and interests get grouped into balanced teams.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 font-inter text-caption text-clay">2.</span>
                <span>
                  Teams are finalised by the organisers and revealed here on
                  the day.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-0.5 font-inter text-caption text-clay">3.</span>
                <span>
                  This page flips straight to your team, teammates, and
                  suggested project direction. No separate announcement to
                  chase.
                </span>
              </li>
            </ol>
          </section>

          <section
            aria-label="What to bring"
            className="rounded-card border border-sand bg-paper-card p-5"
          >
            <h3 className="mb-3 flex items-center gap-2 font-inter text-caption text-ink-muted">
              <Laptop className="h-3.5 w-3.5 text-ink-soft" />
              What to bring
            </h3>
            <ul className="grid gap-2 sm:grid-cols-2">
              {[
                "Laptop + charger",
                "The AI tools you plan to use, signed in and ready",
                "Whatever you need to demo: repo, data, hardware, deck",
                "A decision on who presents",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-small text-ink-soft"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-clay" />
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section
            className="rounded-card border border-sand bg-paper-card p-5"
            aria-label="Your matching profile"
          >
            <div className="flex flex-wrap items-start gap-4">
              <div className="flex-1 min-w-0">
                <p className="font-inter text-caption text-ink-muted mb-2">
                  Your matching profile
                </p>
                <p className="font-inter text-small text-ink">
                  {profile.fullName}
                </p>
                <p className="mt-1 font-inter text-caption text-ink-muted">
                  {profile.primaryRole} &middot;{" "}
                  {profile.experienceLevel.toLowerCase()}
                </p>
                {profile.technicalSkills.length > 0 && (
                  <p className="mt-1 font-inter text-caption text-ink-muted">
                    {profile.technicalSkills.join(", ")}
                  </p>
                )}
              </div>
              <button
                onClick={() => setEditing(true)}
                className="min-h-11 inline-flex items-center gap-1.5 rounded-ctl border border-sand bg-paper-card px-3 py-1.5 text-small font-inter text-ink-soft hover:border-clay hover:text-clay transition-colors"
              >
                <Pencil className="h-3 w-3" />
                Edit profile
              </button>
            </div>
            <p className="mt-3 text-caption font-inter text-ink-muted">
              Changed your mind about a skill or track? You can edit up until
              teams are matched.
            </p>
          </section>
        </div>
      );
    }

    return (
      <MatchProfileForm
        profile={profile}
        cohort={cohort}
        tracks={tracks}
        onSaved={(saved) => {
          setProfile(saved);
          setEditing(false);
        }}
        onCancel={profileComplete ? () => setEditing(false) : undefined}
      />
    );
  })();

  // The page container is wide enough for the revealed phase's two columns;
  // every other phase is a single column of cards and stays at the width it
  // was designed for, left-aligned under the header.
  return (
    <div className={phase === "revealed" ? undefined : "max-w-3xl"}>
      {inviteEvent && (
        <section
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-card border border-clay bg-paper-alt p-4"
          aria-label="New event open for registration"
        >
          <p className="text-small text-ink-soft">
            <span className="font-inter font-semibold text-ink">
              {inviteEvent.name}
            </span>{" "}
            is open for registration.
          </p>
          <button
            type="button"
            onClick={() =>
              formatForCohort(inviteEvent.cohort).shortEntry
                ? router.push(`/enter/${encodeURIComponent(inviteEvent.cohort)}`)
                : setRegistering({ cohort: inviteEvent.cohort })
            }
            className="min-h-11 inline-flex items-center gap-1.5 rounded-ctl border border-band-bg bg-band-bg px-3 py-1.5 text-small font-inter font-semibold text-on-band transition-colors hover:bg-band-bg-hover"
          >
            Register now
          </button>
        </section>
      )}
      {conversationsReport && <ConversationsReportCard report={conversationsReport} />}
      {content}
    </div>
  );
}
