"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { SerializedRubric } from "@/lib/impact-lab/judging/judging";
import type {
  AnnouncedWinner,
  MemberRankedTeam,
  ResultsTrackWinner,
  MemberTeamCard,
  TeamReviewPayload,
  UnrankedTeam,
} from "@/lib/impact-lab/results/results";
import type { WinnerCardCell, WinnerCards, YourTeamCards } from "@/lib/impact-lab/results/results-cards";
import { REVIEW_PROVENANCE } from "@/lib/impact-lab/judging/reviews";
import type { TeamJudgeNote } from "@/lib/impact-lab/judging/reviews";
import { CopyLinkButton } from "@/app/impact-lab/results/[slug]/CopyLinkButton";
import { ShowcaseToggle } from "./ShowcaseToggle";
import { decidedByNote, didNotSubmitLine, yourTeamStandingLine } from "./resultsViewCopy";

export interface ResultsViewProps {
  results: {
    publishedAt: string;
    /**
     * `"podium"` (an overall podium was announced), `"tracks"` (one winner
     * per track, no overall podium), or `"champion"` (one overall champion
     * AND a winner for one or more tracks, announced together). Always
     * present — `buildMemberPayload` already defaults a missing snapshot
     * value to `"podium"` before this prop is built.
     */
    announcementMode: "podium" | "tracks" | "champion";
    overall: AnnouncedWinner[];
    trackWinners: ResultsTrackWinner[];
    ranking: MemberRankedTeam[];
    /**
     * Teams that took part and were never scored. Absent on snapshots
     * published before the finals ran in heats, so always read through `?? []`.
     */
    unranked?: UnrankedTeam[];
    /**
     * The winners as Build Day cards, attached by the route when a card URL
     * can be derived. Absent (or with `imageUrl: null` cells) on a server
     * without the signing secret: the rows then show captions alone.
     */
    cards?: WinnerCards;
    /** The judges' commendations, teamId to text, when any were written. */
    commendations?: Record<string, string>;
  };
  /** True when the viewer was on a team in the run, ranked or not. */
  viewerHadTeam?: boolean;
  /**
   * The cohort slug, so the showcase toggle's own write
   * (`POST /api/impact-lab/showcase`) targets the same event this page is
   * showing rather than whichever cohort the member happens to be
   * registered in by default. Absent only for a caller with no resolvable
   * event at all, which also means no `yourTeam` — the toggle never renders
   * in that case anyway.
   */
  cohort?: string;
  yourTeam?: {
    teamId: string;
    projectName: string;
    /**
     * Absent exactly when this team is in `results.unranked`: it took part,
     * no judge scored it, and there is no rank or criterion average to show.
     * The section says that in words rather than rendering zeros, which would
     * read as a result the team earned.
     */
    card?: MemberTeamCard;
    /** True when this team took part but was not scored in the finals. */
    unranked?: true;
    judgeNotes?: TeamJudgeNote[];
    review?: TeamReviewPayload;
    /** The team's own public cards, one per honour — see `buildYourTeamCards`. */
    cards?: YourTeamCards;
    /**
     * The team's own consent to show its full write-up on the public
     * Projects tab — see `ShowcaseToggle`. Absent only on a stale response
     * shape (a client bundle ahead of its API), in which case the toggle
     * simply does not render rather than guessing a state.
     */
    showcase?: { on: boolean; by: "team" | "organiser" | null };
  };
  /**
   * This event's own rubric — criteria, scales, and the denominator to quote
   * totals against. Never the Impact Lab constant: a second event does not
   * share Impact Lab's five criteria or its 1-5 scale, and every number
   * rendered below (the criterion bars, the "/ N" denominators, the score
   * range) is only meaningful read against the rubric it was scored on.
   */
  rubric: SerializedRubric;
}

const ORDINALS: Record<number, string> = { 1: "1st", 2: "2nd", 3: "3rd" };
function ordinal(rank: number): string {
  return ORDINALS[rank] ?? `${rank}th`;
}

// Spelled out, matching the original Impact Lab copy's "same five criteria"
// rather than switching to a numeral once a second rubric exists.
const CRITERIA_COUNT_WORDS: Record<number, string> = {
  1: "one", 2: "two", 3: "three", 4: "four", 5: "five",
  6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten",
};

const SECTION_LABEL = "text-xs uppercase tracking-wider text-ink-muted";
const EYEBROW = "text-[11px] uppercase tracking-[0.12em] text-clay";
const BUTTON =
  "inline-flex w-full items-center justify-center whitespace-nowrap rounded border px-3 py-2.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay motion-reduce:transition-none";
const BUTTON_SECONDARY = `${BUTTON} border-[var(--dash-line)] text-ink-soft hover:border-clay/40 hover:text-clay`;
const BUTTON_PRIMARY = `${BUTTON} border-clay/40 bg-clay/10 text-clay hover:bg-clay/20`;

/** The square PNG of one of the team's cards, and the download paths beside it. */
function cardSources(url: string, index: number) {
  const query = index === 0 ? "" : `?honour=${index}`;
  return {
    square: `${url}/card/square${query}`,
    portrait: `${url}/card/portrait${query}`,
    story: `${url}/card/story${query}`,
  };
}

/**
 * The viewer's own cards, one block per honour, exactly as the public page
 * lays them out: the square image, then the downloads; share and copy link
 * on the first block only, since they act on the page, not one card.
 */
function YourTeamCardBlocks({ cards, projectName }: { cards: YourTeamCards; projectName: string }) {
  const linkedIn = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(cards.url)}`;
  return (
    <div className="space-y-10">
      {cards.honours.map((honour, index) => {
        const src = cardSources(cards.url, index);
        return (
          <div key={honour.slug}>
            {index > 0 && (
              <p className="mb-4 text-center text-sm text-ink">Also: {honour.label}</p>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered per request by the card route, never through the optimiser's cache */}
            <img
              src={src.square}
              width={1080}
              height={1080}
              alt={`${honour.placingLine}: ${projectName}`}
              className="mx-auto block aspect-square w-full max-w-[480px] rounded-xl border border-[var(--dash-line)]"
            />
            <div className={`mt-4 grid grid-cols-1 gap-2 ${index === 0 ? "md:grid-cols-5" : "md:grid-cols-3"}`}>
              <a href={src.square} download className={BUTTON_SECONDARY}>
                Download square
              </a>
              <a href={src.portrait} download className={BUTTON_SECONDARY}>
                Download portrait
              </a>
              <a href={src.story} download className={BUTTON_SECONDARY}>
                Download story
              </a>
              {index === 0 && (
                <>
                  <a href={linkedIn} target="_blank" rel="noopener noreferrer" className={BUTTON_PRIMARY}>
                    Share on LinkedIn
                  </a>
                  <CopyLinkButton url={cards.url} className={BUTTON_SECONDARY} />
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** One winner's card with its caption; a caption alone when no image URL could be derived. */
function WinnerCard({ cell }: { cell: WinnerCardCell }) {
  return (
    <figure className="min-w-0">
      {cell.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- rendered per request by the card route, never through the optimiser's cache
        <img
          src={cell.imageUrl}
          width={1080}
          height={1080}
          loading="lazy"
          alt={`${cell.caption}: ${cell.projectName}`}
          className="block aspect-square w-full rounded-lg border border-[var(--dash-line)]"
        />
      ) : (
        <div className="flex aspect-square w-full items-center justify-center rounded-lg border border-[var(--dash-line)] bg-[var(--dash-surface)] p-4">
          <span className="text-center text-sm font-semibold text-ink">{cell.projectName}</span>
        </div>
      )}
      <figcaption className="mt-2 truncate text-[11px] uppercase tracking-wider text-ink-muted">
        {cell.caption} <span className="text-ink-soft">&middot; {cell.projectName}</span>
      </figcaption>
    </figure>
  );
}

/** A row of winner cards: three across, a column at phone width. */
function WinnerRow({ label, cells }: { label: string; cells: WinnerCardCell[] }) {
  if (cells.length === 0) return null;
  return (
    <div>
      <p className="mb-2 text-[10px] uppercase tracking-wider text-ink-muted">{label}</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {cells.map((cell, i) => (
          <WinnerCard key={`${cell.teamId}-${i}`} cell={cell} />
        ))}
      </div>
    </div>
  );
}

/**
 * Results view — the payoff page. In order: the viewer's own team (its
 * Build Day cards, its placing, then the scores, the judges' notes and the
 * community review in the results email's order), the winners as cards
 * (the overall podium row, then the track winners), the full ranking
 * (position, project, track, track position — never a score), and the
 * note explaining how the announced placings and the scored ranking relate.
 *
 * The API has already stripped every other team's card and every `average`
 * from the ranking before this component ever sees it (see the route's own
 * doc comment) — nothing here re-derives or re-fetches a score.
 */
export function ResultsView({ results, viewerHadTeam = false, cohort, yourTeam, rubric }: ResultsViewProps) {
  const prefersReducedMotion = useReducedMotion();

  const container = {
    hidden: {},
    show: { transition: { staggerChildren: prefersReducedMotion ? 0 : 0.08 } },
  };
  const item = prefersReducedMotion
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" as const } },
      };

  const ranked = yourTeam?.card ? yourTeam : undefined;
  const yourRow = ranked ? results.ranking.find((r) => r.teamId === ranked.teamId) : undefined;
  const commendations = results.commendations ?? {};
  const yourCommendation = ranked ? commendations[ranked.teamId] : undefined;
  const standingLine = ranked
    ? yourTeamStandingLine({
        mode: results.announcementMode,
        hasCard: true,
        rank: ranked.card?.rank ?? 0,
        ofRanked: results.ranking.length,
        trackRow: yourRow,
      })
    : null;
  // Champion mode announces no placing but the champion and the track
  // winners, so the full ranking (positions, "2nd of 6") is not shown.
  const showFullRanking = results.announcementMode !== "champion";
  const hasAnnouncedOverall = results.overall.length > 0;
  const hasAnnouncedTrackWinner = results.trackWinners.some((w) => w.basis === "announced");
  const notSubmitted = ranked ? null : didNotSubmitLine(viewerHadTeam || yourTeam !== undefined);

  // Winners: the podium row and the track row as cards when the route
  // attached them; otherwise the same two rows from the announced names.
  const cards: WinnerCards = results.cards ?? {
    podium:
      results.announcementMode === "tracks"
        ? []
        : results.overall.map((w) => ({
            teamId: w.teamId,
            projectName: w.projectName,
            caption: results.announcementMode === "champion" ? "Champion" : `${w.rank === 1 ? "1st" : w.rank === 2 ? "2nd" : w.rank === 3 ? "3rd" : `${w.rank}th`} place`,
            imageUrl: null,
          })),
    tracks: results.trackWinners.map((w) => ({ teamId: w.teamId, projectName: w.projectName, caption: `${w.track} winner`, imageUrl: null })),
  };

  const criteriaPhrase = `the same ${CRITERIA_COUNT_WORDS[rubric.criteria.length] ?? rubric.criteria.length} criteria`;
  // "the demo criterion" only when this rubric actually has one keyed
  // "demo" (Impact Lab's does) — naming a criterion that does not exist
  // under a different rubric would be a plain factual error.
  const demoCriterionPhrase = rubric.criteria.some((c) => c.key === "demo")
    ? "the demo criterion"
    : "the relevant criteria";

  return (
    <motion.div className="space-y-10" variants={container} initial="hidden" animate="show">
      {/* ── 1. Your team ───────────────────────────────────────────────── */}
      {ranked && (
        <motion.section variants={item} aria-label="Your team's results" className="space-y-6">
          <h2 className={`${SECTION_LABEL} text-clay`}>Your team</h2>

          {ranked.cards ? (
            <YourTeamCardBlocks cards={ranked.cards} projectName={ranked.projectName} />
          ) : (
            <p className="text-xl font-bold text-ink sm:text-2xl">{ranked.projectName}</p>
          )}

          {standingLine !== null && <p className="text-center text-sm text-ink-soft">{standingLine}</p>}
          {yourCommendation && (
            <p className="text-center text-[11px] text-ink-muted">
              <span className="uppercase tracking-wider text-clay">Judges&apos; commendation:</span>{" "}
              <span className="text-ink-soft">{yourCommendation}</span>
            </p>
          )}

          {/* Scores, as the results email lays them out: eyebrow, a row per
              criterion, the range. The placing line sits above, under the cards. */}
          {ranked.card && (
            <div className="rounded-lg border border-[var(--dash-line)] bg-[var(--dash-surface)] p-5">
              <p className={EYEBROW}>Your scores</p>

              {ranked.card.basis === "submission" && (
                <p className="mt-3 rounded border border-[var(--dash-line)] bg-[var(--dash-surface)] p-3 text-xs leading-relaxed text-ink-soft">
                  Your project was reviewed from your written submission against{" "}
                  {criteriaPhrase}. A live demo was not part of that review, which
                  is noted against {demoCriterionPhrase} below.
                </p>
              )}

              <div className="mt-4 divide-y divide-[var(--dash-line)]">
                {rubric.criteria.map((criterion) => {
                  const value = ranked.card?.criterionAverages[criterion.key] ?? 0;
                  const span = criterion.max - criterion.min;
                  const pct =
                    span === 0
                      ? 100
                      : Math.max(0, Math.min(100, ((value - criterion.min) / span) * 100));
                  return (
                    <div key={criterion.key} className="py-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs text-ink-soft">{criterion.label}</span>
                        <span className="text-sm text-ink">
                          {value.toFixed(1)} <span className="text-ink-muted">/ {criterion.max}</span>
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={criterion.label}
                        aria-valuemin={criterion.min}
                        aria-valuemax={criterion.max}
                        aria-valuenow={value}
                        className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--dash-surface)]"
                      >
                        <div className="h-full rounded-full bg-clay" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {ranked.card.low !== null && ranked.card.high !== null && (
                <p className="mt-3 text-[11px] text-ink-muted">
                  Score range across judges: {ranked.card.low.toFixed(1)}–{ranked.card.high.toFixed(1)} / {rubric.totalOutOf}
                </p>
              )}
            </div>
          )}

          <Feedback judgeNotes={ranked.judgeNotes} review={ranked.review} />

          {ranked.showcase && (
            <ShowcaseToggle cohort={cohort} initialOn={ranked.showcase.on} initialBy={ranked.showcase.by} />
          )}
        </motion.section>
      )}

      {notSubmitted && (
        <motion.section variants={item} aria-label="Your team">
          <p className="rounded-lg border border-[var(--dash-line)] bg-[var(--dash-surface)] p-4 text-sm text-ink-soft">
            {notSubmitted}
          </p>
          {/* An unscored team can still have been written to: a judge may
              have left a note without completing a sheet, and the review is
              written after publish. Those words are not withheld. */}
          {yourTeam && <div className="mt-6"><Feedback judgeNotes={yourTeam.judgeNotes} review={yourTeam.review} /></div>}
          {yourTeam?.showcase && (
            <div className="mt-6">
              <ShowcaseToggle cohort={cohort} initialOn={yourTeam.showcase.on} initialBy={yourTeam.showcase.by} />
            </div>
          )}
        </motion.section>
      )}

      {/* ── 2. Winners ─────────────────────────────────────────────────── */}
      {(cards.podium.length > 0 || cards.tracks.length > 0) && (
        <motion.section variants={item} aria-label="Winners" className="space-y-5">
          <h2 className={SECTION_LABEL}>Winners</h2>
          <WinnerRow label={results.announcementMode === "champion" ? "Overall" : "Podium"} cells={cards.podium} />
          <WinnerRow label="Track winners" cells={cards.tracks} />
        </motion.section>
      )}

      {/* ── 3. Full ranking ────────────────────────────────────────────── */}
      {showFullRanking && (
      <motion.section variants={item} aria-label="Full ranking">
        <h2 className={`mb-3 ${SECTION_LABEL}`}>Full ranking</h2>
        {/* Four columns from sm up. At phone width the track and the track
            position fold into the project cell as a second line, so the
            table needs no sideways scroll and nothing is hidden. */}
        <div className="overflow-x-auto rounded-lg border border-[var(--dash-line)]">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[var(--dash-line)] bg-[var(--dash-surface)]">
                {[
                  ["Position", ""],
                  ["Project", ""],
                  ["Track", "hidden sm:table-cell"],
                  ["Track position", "hidden sm:table-cell"],
                ].map(([h, extra]) => (
                  <th
                    key={h}
                    scope="col"
                    className={`whitespace-nowrap px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-wider text-ink-muted ${extra}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--dash-line)]">
              {results.ranking.map((row) => {
                const isSelf = row.teamId === yourTeam?.teamId;
                const trackPosition = `${ordinal(row.trackPosition)} of ${row.trackOf}`;
                return (
                  <tr key={row.teamId} className={isSelf ? "bg-clay/10" : undefined}>
                    <td className="whitespace-nowrap px-4 py-2.5 align-top text-xs text-ink-muted">{row.rank}</td>
                    <td className="px-4 py-2.5 text-xs text-ink">
                      <span className="inline-flex flex-wrap items-center gap-2">
                        {row.projectName}
                        {isSelf && (
                          <span className="rounded border border-clay/40 bg-clay/10 px-1.5 py-0.5 text-[11px] uppercase tracking-wider text-clay">
                            you
                          </span>
                        )}
                        {row.basis === "submission" && (
                          <span className="rounded border border-[var(--dash-line)] bg-[var(--dash-surface)] px-1.5 py-0.5 text-[11px] uppercase tracking-wider text-ink-muted">
                            Reviewed from submission
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-[11px] text-ink-muted sm:hidden">
                        {row.track} &middot; {trackPosition}
                      </span>
                      {commendations[row.teamId] && (
                        <span className="mt-1 block text-[11px] text-ink-muted">
                          <span className="uppercase tracking-wider text-clay">Judges&apos; commendation:</span>{" "}
                          <span className="text-ink-soft">{commendations[row.teamId]}</span>
                        </span>
                      )}
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-2.5 text-xs text-ink-soft sm:table-cell">{row.track}</td>
                    <td className="hidden whitespace-nowrap px-4 py-2.5 text-xs text-ink-soft sm:table-cell">{trackPosition}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </motion.section>
      )}

      {/* ── 4. The note ────────────────────────────────────────────────── */}
      <motion.section variants={item} aria-label="How these results were decided">
        <h2 className={`mb-3 ${SECTION_LABEL}`}>How these results were decided</h2>
        <div className="space-y-3 rounded-lg border border-[var(--dash-line)] bg-[var(--dash-surface)] p-5 text-sm leading-relaxed text-ink-soft">
          <p className="text-sm font-semibold text-ink">How these results were decided</p>
          <p>
            Every project that was submitted has been reviewed against{" "}
            {criteriaPhrase}{results.announcementMode === "champion" ? "" : " and ranked"}. Where the panel saw a live demo, their
            scores are the ones shown. Where a team submitted but the panel did
            not see it presented, the project was reviewed from the written
            submission instead.
          </p>
          <p>{decidedByNote(hasAnnouncedOverall, hasAnnouncedTrackWinner, results.announcementMode)}</p>
          <p>Scores are shown in full because you are entitled to see how your own work was assessed.</p>
        </div>
      </motion.section>
    </motion.div>
  );
}

/**
 * Written feedback, in the email's order: a judge's own note quoted under
 * that judge's name, then the community review signed by the community.
 * Two provenances, kept visibly apart; nothing here presents generated
 * words as a judge's.
 */
function Feedback({ judgeNotes, review }: { judgeNotes?: TeamJudgeNote[]; review?: TeamReviewPayload }) {
  if ((!judgeNotes || judgeNotes.length === 0) && !review) return null;
  return (
    <div className="space-y-4">
      {judgeNotes?.map((note) => (
        <figure key={`${note.judgeName}-${note.text.slice(0, 24)}`} className="border-l-2 border-clay bg-[var(--dash-surface)] py-3 pl-4 pr-4">
          <figcaption className={EYEBROW}>Judge&apos;s note &middot; {note.judgeName}</figcaption>
          <blockquote className="mt-2 whitespace-pre-line font-serif text-base italic leading-relaxed text-ink">
            &ldquo;{note.text}&rdquo;
          </blockquote>
        </figure>
      ))}
      {review && (
        <div className="rounded-lg border border-clay/40 bg-[var(--dash-surface)] p-5">
          <p className={EYEBROW}>Community review</p>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink-soft">
            {review.text.split(/\n\n+/).map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
          <p className="mt-4 text-xs text-ink">&mdash; {review.signedBy}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{REVIEW_PROVENANCE}</p>
        </div>
      )}
    </div>
  );
}
