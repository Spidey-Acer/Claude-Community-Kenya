"use client";

import { ExternalLink } from "lucide-react";
import {
  submissionLinks,
  type JudgeTeamRow,
} from "@/lib/impact-lab/judge-team";
import {
  isComplete,
  scoreTotal,
  type JudgingRubric,
  type ScoreSheet,
} from "@/lib/impact-lab/judging";
import { SEASON_FINALE_COHORT, type EventFormat } from "@/lib/impact-lab/event-format";
import { judgeWords } from "./judge-words";
import { trackTone } from "@/components/member/track-tone";
import { CriterionRadioGroup } from "./CriterionRadioGroup";
import { saveState, type SaveTone } from "./save-state";
import {
  BODY,
  CARD,
  CARD_PAD,
  EYEBROW,
  FOCUS_RING,
  ON_STAGE_PILL,
  PRIMARY_BUTTON,
  TAP,
} from "./judge-ui";

/**
 * Everything a judge needs about one team, on one surface: what the team
 * wrote, who is standing in front of them, the criteria, and Save.
 *
 * Rendered exactly once — inline under its row on a phone, in the right-hand
 * pane on a laptop. The action bar carrying the live total and Save is pinned
 * above the pitch timer on a phone (`bottom-12` clears the timer's collapsed
 * `h-12`) and sticks to the bottom of the detail pane on a laptop.
 */

/**
 * The three written answers, in the order a judge reads them at a table: who
 * it is for, what is actually real, and where the AI sits. Declared once
 * rather than repeated inline so the labels cannot drift from the fields.
 */
const WRITTEN_ANSWERS: {
  key: "problemTackled" | "worksVsMocked" | "claudeUsage";
  heading: string;
}[] = [
  { key: "problemTackled", heading: "Who it helps" },
  { key: "worksVsMocked", heading: "What works vs mocked" },
  { key: "claudeUsage", heading: "Where Claude sits" },
];

/** The same answers under the event's own headings, when it asks its own questions. */
function answersFor(format: EventFormat): { key: "pitch" | (typeof WRITTEN_ANSWERS)[number]["key"]; heading: string }[] {
  return format.shortEntry?.questions.map((q) => ({ key: q.field, heading: q.heading })) ?? WRITTEN_ANSWERS;
}

const STATE_TONE: Record<SaveTone, string> = {
  failed: "text-error",
  saving: "text-ink-soft",
  unsaved: "text-clay",
  saved: "text-success",
  none: "text-ink-muted",
};

/** Claude's optional read of a submission. Observations and questions, never a score. */
export interface AssistResult {
  readsAs: string;
  observations: { criterion: string; note: string }[];
  questionsToAsk: string[];
  watchFor: string;
}

export function TeamDetail({
  team,
  rubric,
  format,
  isOnStage,
  sheet,
  feedback,
  savedAtLabel,
  dirty,
  saving,
  error,
  assistError,
  assist,
  assisting,
  onScore,
  onFeedback,
  onSave,
  onAskClaude,
}: {
  team: JudgeTeamRow;
  rubric: JudgingRubric;
  /** How this event runs: its question headings, and whether entries are private. */
  format: EventFormat;
  /** True for the one team the desk has put on stage. */
  isOnStage: boolean;
  sheet: ScoreSheet;
  feedback: string;
  /** Clock time of the last successful save, or null if never saved. */
  savedAtLabel: string | null;
  /** Whether this sheet has been edited since that save. */
  dirty: boolean;
  saving: boolean;
  error: string | null;
  assistError: string | null;
  assist: AssistResult | undefined;
  assisting: boolean;
  onScore: (criterionKey: string, value: number) => void;
  onFeedback: (text: string) => void;
  onSave: () => void;
  onAskClaude: () => void;
}) {
  const words = judgeWords(format.shortEntry ? SEASON_FINALE_COHORT : "");
  const total = scoreTotal(sheet, rubric);
  const scoredCount = rubric.criteria.filter(
    (criterion) => typeof sheet[criterion.key] === "number"
  ).length;
  // Some but not all criteria scored — a legitimate mid-demo state, but one
  // that silently deflates the displayed total if it gets saved and never
  // finished. The state line already shows "N/5"; this calls it out.
  const partial = scoredCount > 0 && !isComplete(sheet, rubric);
  const links = submissionLinks(team.submission);

  return (
    <div className="pb-4">
      <TeamIdentity team={team} isOnStage={isOnStage} />

      {team.submission ? (
        <div className="mt-4 space-y-4">
          <div>
            <h3 className="font-display text-title font-medium tracking-tight text-ink break-words">
              {team.submission.projectName}
            </h3>
            {/* A short-entry night has its own heading for this answer, below. */}
            {!format.shortEntry && <p className={`${BODY} mt-1.5`}>{team.submission.pitch}</p>}
          </div>

          {answersFor(format).map((answer) => {
            const text = team.submission?.[answer.key]?.trim();
            if (!text) return null;
            return (
              <div key={answer.key} className={`${CARD} ${CARD_PAD}`}>
                <p className={EYEBROW}>{answer.heading}</p>
                <p className={`${BODY} mt-1.5 whitespace-pre-line`}>{text}</p>
              </div>
            );
          })}

          {links.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${TAP} ${FOCUS_RING} inline-flex items-center gap-1.5 rounded-card border border-sand bg-paper-card px-3 py-2 font-inter text-caption text-ink-soft transition-colors hover:border-clay hover:text-clay`}
                >
                  {link.label}
                  <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                </a>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className={`mt-4 ${CARD} ${CARD_PAD}`}>
          <p className={EYEBROW}>No written submission</p>
          <p className={`${BODY} mt-1.5`}>
            {words.noSubmission}
          </p>
        </div>
      )}

      {/* A solo entry is already headed by the one person behind it. */}
      {!format.shortEntry && <MemberList team={team} />}

      {/* Builders on a private night were told that people read their entry. */}
      {!format.privateEntries && (
        <div className="mt-5">
          <ClaudeAssist
            assist={assist}
            assisting={assisting}
            hasSubmission={team.submission !== null}
            onAsk={onAskClaude}
          />
          {assistError && (
            <p role="alert" className="mt-2 font-inter text-small text-error">
              {assistError}
            </p>
          )}
        </div>
      )}

      <div className="mt-6 space-y-6">
        {rubric.criteria.map((criterion) => (
          <CriterionRadioGroup
            key={criterion.key}
            criterion={criterion}
            value={sheet[criterion.key]}
            scoreLabels={rubric.scoreLabels}
            onChange={(value) => onScore(criterion.key, value)}
          />
        ))}
      </div>

      <div className="mt-6">
        <label htmlFor={`fb-${team.teamId}`} className={EYEBROW}>
          {format.shortEntry ? "What should this builder hear? (optional)" : "What should this team hear? (optional)"}
        </label>
        <textarea
          id={`fb-${team.teamId}`}
          rows={3}
          value={feedback}
          onChange={(event) => onFeedback(event.target.value)}
          className={`mt-2 w-full rounded-card border border-sand bg-paper px-3 py-2 text-body text-ink ${FOCUS_RING} focus:border-clay`}
        />
      </div>

      <SaveBar
        total={total}
        totalOutOf={rubric.totalOutOf}
        scoredCount={scoredCount}
        criteriaCount={rubric.criteria.length}
        partial={partial}
        savedAtLabel={savedAtLabel}
        dirty={dirty}
        saving={saving}
        error={error}
        onSave={onSave}
      />
    </div>
  );
}

/** Table, team name and track — the detail pane's own heading on a laptop. */
function TeamIdentity({
  team,
  isOnStage,
}: {
  team: JudgeTeamRow;
  isOnStage: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {isOnStage && <span className={ON_STAGE_PILL}>On stage</span>}
      {team.table !== null && (
        <span className="font-inter text-body font-semibold text-ink">
          Table {team.table}
        </span>
      )}
      <span className="font-inter text-caption text-ink-muted">
        {team.teamName}
      </span>
      <span className={`rounded-full border px-2 py-0.5 font-inter text-caption ${trackTone(team.trackKey).pill}`}>
        {team.trackLabel}
      </span>
    </div>
  );
}

/**
 * Who is presenting. Roles are shown because they tell a judge who to put a
 * technical question to, and the leader is marked because that is the person
 * who should answer for the team.
 */
function MemberList({ team }: { team: JudgeTeamRow }) {
  if (team.members.length === 0) {
    return (
      <div className="mt-5">
        <p className={EYEBROW}>The team</p>
        <p className={`${BODY} mt-1.5`}>
          {team.memberCount} member{team.memberCount === 1 ? "" : "s"}. Their
          profiles are not on this run.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-5">
      <p className={EYEBROW}>
        The team · {team.memberCount} member{team.memberCount === 1 ? "" : "s"}
      </p>
      <ul className="mt-2 space-y-1.5">
        {team.members.map((member) => (
          <li key={member.id} className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-body text-ink">{member.fullName}</span>
            <span className="font-inter text-caption text-ink-muted">
              {member.primaryRole}
            </span>
            {member.isLeader && (
              <span className="font-inter text-caption text-clay">
                Leader
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Optional reading help. Returns observations and questions, never scores — a
 * suggested number would anchor the judge before they had formed a view.
 */
function ClaudeAssist({
  assist,
  assisting,
  hasSubmission,
  onAsk,
}: {
  assist: AssistResult | undefined;
  assisting: boolean;
  hasSubmission: boolean;
  onAsk: () => void;
}) {
  if (!assist) {
    return (
      <button
        type="button"
        onClick={onAsk}
        disabled={assisting || !hasSubmission}
        className={`w-full ${TAP} ${FOCUS_RING} rounded-card border border-sand-2 bg-paper-card px-3 py-2.5 font-inter text-caption text-ink-soft transition-colors hover:bg-paper-card disabled:opacity-40`}
      >
        {assisting
          ? "Reading the submission…"
          : hasSubmission
            ? "Ask Claude to read this submission"
            : "Nothing submitted to read"}
      </button>
    );
  }

  return (
    <div className="rounded-card border border-sand-2 bg-paper-card p-4">
      <p className="font-inter text-caption text-ink-soft">
        Reading help · not a score
      </p>
      <p className="mt-2 text-body leading-relaxed text-ink">
        {assist.readsAs}
      </p>
      <ul className="mt-3 space-y-2">
        {assist.observations.map((observation) => (
          <li key={observation.criterion} className="text-small leading-relaxed">
            <span className="text-ink-muted">{observation.criterion}: </span>
            <span className="text-ink-soft">{observation.note}</span>
          </li>
        ))}
      </ul>
      <p className={`${EYEBROW} mt-3`}>Ask them</p>
      <ul className="mt-1 list-disc space-y-1 pl-4">
        {assist.questionsToAsk.map((question) => (
          <li key={question} className="text-small text-ink-soft">
            {question}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-small text-clay">Watch for: {assist.watchFor}</p>
      <p className="mt-3 text-caption text-ink-muted">
        Claude read only what this team wrote. The score is yours.
      </p>
    </div>
  );
}

/**
 * The live total and Save, always reachable.
 *
 * Pinned above the pitch timer on a phone because the criteria are taller than
 * a phone screen and a Save button at the bottom of that scroll is a Save
 * button that gets missed between demos.
 */
function SaveBar({
  total,
  totalOutOf,
  scoredCount,
  criteriaCount,
  partial,
  savedAtLabel,
  dirty,
  saving,
  error,
  onSave,
}: {
  total: number;
  totalOutOf: number;
  scoredCount: number;
  criteriaCount: number;
  /** Some but not all criteria are scored — save is still allowed. */
  partial: boolean;
  savedAtLabel: string | null;
  dirty: boolean;
  saving: boolean;
  error: string | null;
  onSave: () => void;
}) {
  const state = saveState({ saving, failed: error !== null, dirty, savedAtLabel });

  return (
    <div className="fixed inset-x-0 bottom-12 z-20 border-t border-sand bg-paper/95 px-4 py-3 backdrop-blur lg:sticky lg:bottom-0 lg:px-0">
      <div className="mx-auto flex max-w-3xl flex-col gap-2 lg:max-w-none">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-inter text-xl font-semibold tabular-nums text-ink">
            {total} / {totalOutOf}
          </span>
          <span
            aria-live="polite"
            className={`font-inter text-small font-semibold ${STATE_TONE[state.tone]}`}
          >
            {state.label} · {scoredCount}/{criteriaCount}
          </span>
        </div>
        {partial && (
          <p className="font-inter text-caption text-clay">
            {scoredCount} of {criteriaCount} criteria scored
          </p>
        )}
        <button type="button" onClick={onSave} disabled={saving} className={PRIMARY_BUTTON}>
          {saving ? "Saving…" : "Save score"}
        </button>
        {error && (
          <p role="alert" className="text-small text-error">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
