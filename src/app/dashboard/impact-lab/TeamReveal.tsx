"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Copy, Lightbulb, Mail, PartyPopper, UserCheck, Users } from "lucide-react";
import type { TeamRevealView } from "@/lib/impact-lab/teams/member";
import type { OnStage } from "@/lib/impact-lab/teams/roster";
import { csrfHeaders } from "@/lib/csrf-client";
import { useRouter } from "next/navigation";
import { SubmitProject } from "./SubmitProject";
import { TeamRoster } from "./TeamRoster";
import { JoinRequestsInbox } from "./JoinRequestsInbox";
import type { MatchProfileTrack } from "./MatchProfileForm";
import { useOwnTrack } from "./useOwnTrack";
import { teamMembershipChanged } from "./team-membership-changed";
import { trackTone } from "@/lib/impact-lab/judging/track-tone";

interface TeamResponse {
  success?: boolean;
  team?: TeamRevealView;
  /** The team the desk has on stage. Absent on an older response. */
  onStage?: OnStage | null;
}

const TEAMMATE_POLL_INTERVAL_MS = 30_000;

/**
 * The finalized team, as qualities rather than numbers — the API already
 * strips scores; this view shows teammates, roles, strengths, and direction.
 * This is the hero moment of the hackathon dashboard, so it carries a
 * one-time entrance animation (skipped entirely under prefers-reduced-motion).
 */
export function TeamReveal({
  team,
  cohortActive = true,
  cohort,
  tracks = [],
  onStage = null,
  onOnStageChange,
  onTeamChanged,
}: {
  team: TeamRevealView;
  cohortActive?: boolean;
  /**
   * The team the organisers' desk says is presenting right now, seeded by the
   * parent from the page's first team fetch and refreshed by the poll below.
   */
  onStage?: OnStage | null;
  /** Hands the poll's reading back up, so the parent's copy stays current. */
  onOnStageChange?: (onStage: OnStage | null) => void;
  /** The event this team belongs to — appended as `?cohort=` on every fetch. */
  cohort?: string;
  /** The active event's declared tracks — used to label the team's track and
   * detect a mismatch against the caller's own current choice. */
  tracks?: MatchProfileTrack[];
  /**
   * Ask the parent to re-fetch `team`. `router.refresh()` alone cannot do it:
   * this team comes from a client-side GET /api/impact-lab/team, not from the
   * server-rendered payload, so re-running the server component leaves the
   * roster on screen exactly as it was.
   */
  onTeamChanged?: () => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const router = useRouter();
  const cohortQuery = cohort ? `?cohort=${encodeURIComponent(cohort)}` : "";
  const { trackKey: ownTrackKey, loading: ownTrackLoading } = useOwnTrack(cohort, tracks);
  const teamTrackLabel = tracks.find((t) => t.key === team.trackKey)?.label ?? null;
  const ownTrackLabel = tracks.find((t) => t.key === ownTrackKey)?.label ?? null;
  // Held back until the profile fetch settles: `ownTrackKey` is "" until then,
  // which would flash the mismatch warning at everyone on every load.
  const trackMismatch =
    !ownTrackLoading &&
    tracks.length > 0 &&
    team.trackKey &&
    ownTrackKey !== (team.trackKey ?? "");

  // Seeded from the team payload (the caller is always one of the members),
  // then flipped locally the moment the check-in call succeeds — no reload
  // needed to show the confirmed state.
  const [checkedIn, setCheckedIn] = useState(
    () => team.members.find((m) => m.isSelf)?.checkedIn ?? false
  );
  // Held in a ref so the parent passing an inline setter cannot restart the
  // 30s interval below on every render.
  const onStageChangeRef = useRef(onOnStageChange);
  useEffect(() => {
    onStageChangeRef.current = onOnStageChange;
  }, [onOnStageChange]);

  // Refs so the 30s interval always sees the latest members and callback
  // without being torn down and restarted on every render.
  const membersRef = useRef(team.members);
  const onTeamChangedRef = useRef(onTeamChanged);
  useEffect(() => {
    membersRef.current = team.members;
    onTeamChangedRef.current = onTeamChanged;
  }, [team.members, onTeamChanged]);

  const [checkingIn, setCheckingIn] = useState(false);
  const [checkInError, setCheckInError] = useState<string | null>(null);

  // Someone is staring at this screen waiting for "has my teammate arrived
  // yet?" to change on its own — a snapshot from page load isn't enough.
  // Polled independently of `checkedIn` above (which stays purely local —
  // it's the source of truth for the user's own check-in and must never be
  // overwritten by a background fetch racing the tap that just set it).
  // Keyed by teammate id, self excluded on purpose.
  const [teammateCheckedIn, setTeammateCheckedIn] = useState<Record<string, boolean>>(
    () =>
      Object.fromEntries(
        team.members.filter((m) => !m.isSelf).map((m) => [m.id, m.checkedIn])
      )
  );

  useEffect(() => {
    // Nobody is arriving at a finished event, so polling for teammate
    // check-ins would be a background request every 30s, forever, for a
    // value that can no longer change.
    if (!cohortActive) return;
    const interval = setInterval(() => {
      fetch(`/api/impact-lab/team${cohortQuery}`)
        .then((res) => (res.ok ? (res.json() as Promise<TeamResponse>) : null))
        .then((json) => {
          // Failed or errored answer: keep showing current data, retry next tick.
          if (!json?.success) return;
          // The server answered fine but this person is no longer on the team
          // shown (removed or moved): have the parent re-fetch so the stale
          // card, roster and submission form go away. Compared against the
          // members prop the parent refreshes, so it cannot loop.
          if (teamMembershipChanged(json.team, membersRef.current)) {
            onTeamChangedRef.current?.();
          }
          if (!json.team) return;
          // The stage rides on the response this poll already makes — no extra
          // request for a value that changes once per pitch.
          onStageChangeRef.current?.(json.onStage ?? null);
          setTeammateCheckedIn((prev) => {
            const next = { ...prev };
            for (const m of json.team!.members) {
              if (!m.isSelf) next[m.id] = m.checkedIn;
            }
            return next;
          });
        })
        // A failed background refresh must not blank or error out a screen
        // someone is mid-read of — just leave what's on screen and retry
        // on the next tick.
        .catch(() => {});
    }, TEAMMATE_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [cohortActive, cohortQuery]);

  async function handleCheckIn() {
    setCheckingIn(true);
    setCheckInError(null);
    try {
      const res = await fetch(`/api/impact-lab/check-in${cohortQuery}`, {
        method: "POST",
        headers: await csrfHeaders(),
      });
      const json: { success?: boolean; error?: string } = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Check-in failed");
      }
      setCheckedIn(true);
    } catch (e) {
      setCheckInError(e instanceof Error ? e.message : "Check-in failed");
    } finally {
      setCheckingIn(false);
    }
  }

  const container = {
    hidden: {},
    show: {
      transition: { staggerChildren: prefersReducedMotion ? 0 : 0.08 },
    },
  };
  const item = prefersReducedMotion
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" as const } },
      };

  return (
    <motion.div
      className="space-y-6"
      variants={container}
      initial="hidden"
      animate="show"
    >
      <motion.section
        variants={item}
        className="relative overflow-hidden rounded-lg border border-clay/30 bg-[var(--dash-surface)] p-4 sm:p-6"
        aria-label="Your team"
      >
        {/* The desk has put this team up. Full width and above everything else
            on the card, because somebody reading this is about to stand up. */}
        {onStage?.teamId === team.id && (
          <p
            role="status"
            className="relative -mx-4 -mt-4 mb-4 bg-clay px-4 py-3 text-center text-sm font-bold uppercase tracking-wider text-bg-primary sm:-mx-6 sm:-mt-6 sm:mb-6 sm:px-6"
          >
            You&apos;re on stage now. Five minutes, live demo.
          </p>
        )}
        {!prefersReducedMotion && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-clay/10 via-transparent to-transparent"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
          />
        )}
        {/* Phone-first header: below sm the icon tile goes, the eyebrow holds
            one line, and the check-in control drops to a full row under the
            name so the two never fight over 350px of width. */}
        <div className="relative flex flex-wrap items-start gap-4">
          <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded border border-clay/30 bg-clay/10 sm:flex">
            <PartyPopper className="h-6 w-6 text-clay" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="mb-1 whitespace-nowrap text-[11px] uppercase tracking-wider text-clay">
              Your team
            </p>
            <h2 className="flex flex-wrap items-baseline gap-x-2 gap-y-1.5 text-xl break-words font-bold text-ink sm:text-3xl">
              {team.teamName}
              {typeof team.table === "number" && (
                <span className="rounded border border-clay/40 bg-clay/10 px-2.5 py-0.5 text-base uppercase tracking-wider text-clay">
                  Table {team.table}
                </span>
              )}
              {teamTrackLabel && (
                <span className={`rounded border px-2 py-0.5 text-[11px] uppercase tracking-wider ${trackTone(team.trackKey).pill}`}>
                  {teamTrackLabel}
                </span>
              )}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              {team.members.length} members
              {cohortActive
                ? " · see you at the hackathon."
                : " · this is your record from the event."}
            </p>
            {cohortActive && trackMismatch && (
              <p className="mt-2 text-[11px] text-clay">
                {ownTrackLabel
                  ? `You chose ${ownTrackLabel}; your team is in ${teamTrackLabel}.`
                  : `You have not picked a track yet; your team is in ${teamTrackLabel}.`}{" "}
                If the whole team agreed to switch, change your team&apos;s track
                above.
              </p>
            )}
          </div>
          <div className="w-full empty:hidden sm:w-auto sm:shrink-0">
            {!cohortActive ? (
              checkedIn ? (
                <span className="inline-flex items-center gap-1.5 rounded border border-[var(--dash-line)] bg-[var(--dash-surface)] px-3 py-1.5 text-xs font-semibold text-ink-muted">
                  <UserCheck className="h-3.5 w-3.5" />
                  Attended
                </span>
              ) : null
            ) : checkedIn ? (
              <span className="inline-flex items-center gap-1.5 rounded border border-clay/40 bg-clay/10 px-3 py-1.5 text-xs font-semibold text-clay">
                <UserCheck className="h-3.5 w-3.5" />
                You&apos;re checked in
              </span>
            ) : (
              <button
                type="button"
                onClick={handleCheckIn}
                disabled={checkingIn}
                className="inline-flex w-full min-h-11 items-center justify-center gap-1.5 rounded border border-clay/40 bg-clay/10 px-4 py-1.5 text-xs font-semibold text-clay transition-colors hover:bg-clay/20 disabled:opacity-50 sm:w-auto"
              >
                <UserCheck className="h-3.5 w-3.5" />
                {checkingIn ? "Checking in…" : "I'm here, check in"}
              </button>
            )}
          </div>
        </div>
        {checkInError && (
          <p role="alert" className="relative mt-3 text-xs text-error">
            {checkInError}
          </p>
        )}
      </motion.section>

      <motion.section variants={item} aria-label="Teammates">
        <h3 className="mb-3 text-xs uppercase tracking-wider text-ink-muted">
          Teammates
        </h3>
        <ul className="space-y-3">
          {team.members.map((member) => {
            // Self reflects the locally-updated state (no reload needed
            // right after checking in); teammates reflect the polled server
            // view, falling back to the initial payload before the first poll.
            const memberCheckedIn = member.isSelf
              ? checkedIn
              : teammateCheckedIn[member.id] ?? member.checkedIn;
            return (
            <li
              key={member.id}
              className="flex flex-col gap-2 rounded border border-[var(--dash-line)] bg-[var(--dash-surface)] px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3"
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  memberCheckedIn ? "bg-clay" : "bg-text-dim/40"
                }`}
              />
              <span className="text-sm text-ink">
                {member.fullName}
              </span>
              {member.isSelf && (
                <span className="rounded border border-clay/30 bg-clay/10 px-2 py-0.5 text-[11px] uppercase tracking-wider text-clay">
                  you
                </span>
              )}
              <span
                className={`text-[11px] uppercase tracking-wider ${
                  memberCheckedIn ? "text-clay" : "text-ink-muted"
                }`}
              >
                {memberCheckedIn ? "here" : "not yet here"}
              </span>
              {member.primaryRole && (
                <span className="rounded border border-[var(--dash-line)] bg-[var(--dash-surface)] px-2 py-0.5 text-[11px] uppercase tracking-wider text-ink-muted">
                  {member.primaryRole}
                </span>
              )}
              {member.suggestedInternalRole && (
                <span className="rounded border border-[var(--dash-line)] bg-[var(--dash-hover)] px-2 py-0.5 text-[11px] uppercase tracking-wider text-ink-soft">
                  {member.suggestedInternalRole}
                </span>
              )}
              <span className="sm:ml-auto">
                {member.email ? (
                  <EmailAction email={member.email} />
                ) : !member.isSelf ? (
                  <span className="text-[11px] text-ink-muted">
                    contact private
                  </span>
                ) : null}
              </span>
            </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[10px] text-ink-muted">
          Emails appear only for teammates who chose to share their contact.
        </p>
      </motion.section>

      {team.summary && (
        <motion.section variants={item} aria-label="Why this team">
          <h3 className="mb-3 text-xs uppercase tracking-wider text-ink-muted">
            Why this team
          </h3>
          <blockquote className="rounded-lg border border-clay/20 bg-clay/5 p-5 text-sm leading-relaxed text-ink-soft">
            {team.summary}
          </blockquote>
        </motion.section>
      )}

      {team.strengths.length > 0 && (
        <motion.section variants={item} aria-label="Team strengths">
          <h3 className="mb-3 text-xs uppercase tracking-wider text-ink-muted">
            Strengths
          </h3>
          <ul className="space-y-2 rounded-lg border border-[var(--dash-line)] bg-[var(--dash-surface)] p-5">
            {team.strengths.map((strength) => (
              <li
                key={strength}
                className="flex items-start gap-2 text-sm text-ink-soft"
              >
                <span aria-hidden="true" className="text-clay">
                  +
                </span>
                {strength}
              </li>
            ))}
          </ul>
        </motion.section>
      )}

      {team.projectDirection && (
        <motion.section variants={item} aria-label="Suggested project direction">
          <h3 className="mb-3 text-xs uppercase tracking-wider text-ink-muted">
            Suggested direction
          </h3>
          <div className="flex items-start gap-3 rounded-lg border border-clay/30 bg-clay/5 p-5">
            <Lightbulb className="h-5 w-5 shrink-0 text-clay" />
            <p className="text-sm text-ink-soft leading-relaxed">
              {team.projectDirection}
            </p>
          </div>
        </motion.section>
      )}

      <motion.section variants={item} aria-label="First 30 minutes">
        <h3 className="mb-3 flex items-center gap-2 text-xs uppercase tracking-wider text-ink-muted">
          <Users className="h-3.5 w-3.5 text-clay" />
          First 30 minutes
        </h3>
        <ol className="space-y-2.5 rounded-lg border border-[var(--dash-line)] bg-[var(--dash-surface)] p-5 text-sm text-ink-soft">
          <li className="flex items-start gap-2.5">
            <span className="mt-0.5 text-xs text-clay">1.</span>
            <span>Find your teammates in the room. Say hi, sit together.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="mt-0.5 text-xs text-clay">2.</span>
            <span>
              Agree on your track&apos;s problem. Pick one angle from the
              suggested direction above and commit to it.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="mt-0.5 text-xs text-clay">3.</span>
            <span>Set up a group chat so you can coordinate for the rest of the build.</span>
          </li>
        </ol>
      </motion.section>

      {/* Roster edits and project submission are event-time actions. After the
          cohort closes the team is a record, not a thing you can still change,
          so both affordances go rather than sitting there failing on submit. */}
      {cohortActive && (
        <>
          <TeamRoster
            members={team.members}
            cohort={cohort}
            rosterLocked={team.rosterLocked}
            onChanged={() => {
              // Refetch rather than patch local state, so everyone sees the
              // same roster and leader the server now holds. Falls back to a
              // server re-render when no refetch was wired in.
              if (onTeamChanged) onTeamChanged();
              else router.refresh();
            }}
          />

          {/* Rendered next to the roster rather than inside it: this is people
              from outside the team asking in, not an edit to who is already
              here, and it must keep showing while the roster itself is locked. */}
          <JoinRequestsInbox
            cohort={cohort}
            onAccepted={() => {
              onTeamChanged?.();
              router.refresh();
            }}
          />

          <SubmitProject cohort={cohort} teamTrackKey={team.trackKey} />
        </>
      )}
    </motion.div>
  );
}

/** Mailto link + copy-to-clipboard affordance for a teammate's email. */
function EmailAction({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API can be unavailable (permissions, insecure context) —
      // the mailto link next to this button still works either way.
    }
  }

  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <a
        href={`mailto:${email}`}
        className="inline-flex items-center gap-1.5 break-all text-[11px] text-ink-soft hover:text-clay transition-colors"
      >
        <Mail className="h-3 w-3" />
        {email}
      </a>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Email copied" : `Copy ${email} to clipboard`}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded p-2.5 text-ink-muted transition-colors hover:text-clay focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay/60"
      >
        {copied ? (
          <Check className="h-3 w-3 text-clay" />
        ) : (
          <Copy className="h-3 w-3" />
        )}
      </button>
    </span>
  );
}
