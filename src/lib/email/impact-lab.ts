/**
 * Impact Lab email templates — account notification and results email.
 */

import type { JudgingRubric } from "@/lib/impact-lab/judging/judging"
import type { AnnouncedWinner, ResultsTrackWinner } from "@/lib/impact-lab/results/results"
import {
  REVIEW_PROVENANCE,
  REVIEW_SIGNATURE,
  type TeamJudgeNote,
} from "@/lib/impact-lab/judging/reviews"
import {
  CARD_BRONZE,
  CARD_GOLD,
  CARD_SILVER,
  CARD_POSTER,
  cardHeadline,
  cardHonours,
  cardPlacingLine,
  placementTitle,
  PODIUM_DEPTH,
  teamPlaceLabel,
  titleCaseName,
  type Placement,
} from "@/lib/impact-lab/results/result-card"

import { esc, APP_URL, type BatchEmailItem } from "./transport"

/**
 * Impact Lab: how to reach your team. Optional backup for the Luma
 * announcement — teams are published to the dashboard, never emailed. The
 * recipient's own address is spelled out because signing up with a DIFFERENT
 * email is the one mistake that hides their team from them. Sign-up needs no
 * confirmation mail, so the steps are only two.
 */
export function impactLabAccountEmail(data: {
  to: string
  firstName: string
}): BatchEmailItem {
  const html = `
    <div style="font-family:monospace;background:#0a0a0a;color:#e0e0e0;padding:24px;border-radius:8px;border:1px solid #00ff41;">
      <h2 style="color:#00ff41;">Impact Lab: meet your team</h2>
      <p>Hi ${esc(data.firstName)},</p>
      <p>Teams for <strong>Impact Lab: AI Mashinani</strong> are matched. Here's how to see yours:</p>
      <ol style="line-height:1.8;">
        <li><a href="${APP_URL}/signup" style="color:#00ff41;">Create your account</a> using <strong>this exact email address</strong> (${esc(data.to)}) — it's how we find your registration. A different one won't match.</li>
        <li>Open <a href="${APP_URL}/dashboard/impact-lab" style="color:#00ff41;">your Impact Lab dashboard</a>.</li>
      </ol>
      <p>You'll find your teammates and how to reach them, what each person brings, why your team was put together this way, and a suggested direction for your build.</p>
      <p style="margin:24px 0;">
        <a href="${APP_URL}/dashboard/impact-lab" style="display:inline-block;background:#00ff41;color:#0a0a0a;padding:12px 24px;text-decoration:none;border-radius:4px;font-weight:bold;">See my team →</a>
      </p>
      <p style="color:#8a8a8a;font-size:12px;">Already have an account? Just open the dashboard link.</p>
      <p style="color:#8a8a8a;font-size:12px;">Claude Community Kenya · ${APP_URL}</p>
    </div>
  `
  return { to: data.to, subject: "Impact Lab: meet your team", html }
}

/**
 * Matches the ordinal shown on the dashboard's results page (ResultsView.tsx)
 * exactly. Exported so preview-email/route.ts's publish-time headline (the
 * one an organiser reads before confirming) can never phrase a placing
 * differently from the email itself.
 */
const RESULTS_ORDINALS: Record<number, string> = { 1: "1st", 2: "2nd", 3: "3rd" }
export function resultsOrdinal(rank: number): string {
  return RESULTS_ORDINALS[rank] ?? `${rank}th`
}

/**
 * Dark premium palette for the Impact Lab results email. Email clients can't
 * read CSS variables, so every value is a literal hex/rgba repeated wherever
 * it's needed — there is no shared stylesheet to point back to.
 */
const DARK = {
  /** Page background, outside the card. */
  bg: "#0B0A09",
  /** The card itself, and most content panels (header, body, scores, judge note, review). */
  card: "#16140F",
  /** Hairline borders and rules. */
  hairline: "#2A261E",
  /** Primary text on dark surfaces. */
  text: "#F4EEE3",
  /** Secondary text (criterion labels). */
  muted: "#B8AE9C",
  /** Tertiary text (range line, footer). */
  dim: "#7C7365",
  /** Claude orange — rules, pills, the primary button, small-caps labels. */
  orange: "#D97757",
  orangeHover: "#E58A6B",
  /** Text on the orange share button. */
  ink: "#16140F",
  /** Community review card's border — a gold hairline, mixed to a solid hex rather than an alpha colour so Outlook renders it too. */
  goldHairline: "#5A4A1E",
} as const

/** Fraunces where installed (Apple Mail, iOS), Georgia everywhere else. */
const DISPLAY_FONT = "Fraunces, Georgia, 'Times New Roman', serif"
const BODY_FONT = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"

/**
 * Impact Lab: the results email. Nine of the 93 recipients never created a
 * dashboard account, so this has to stand alone — the winners and the
 * recipient's own scorecard are written out in full in the body, not just
 * linked. Everything passed in here must come from the stored results
 * snapshot (see `resultsSnapshot` on ImpactLabMatchRun), never recomputed
 * from live scores or submissions, because live data moves after publication
 * and what 93 people are told must not move with it.
 *
 * Dark premium theme, three variants from one template, decided by
 * `placement` (see `placementFor` in @/lib/impact-lab/result-card):
 *
 * - Track winner — a gold gradient hero: "Winner", the track, the project.
 * - Runner-up — the same hero on a metallic silver gradient.
 * - Third place — the same hero on a metallic copper gradient.
 * - Everyone else — an elevated dark panel with an orange left rule that
 *   reads as achievement: "You built <project> at <event>". No placing is
 *   printed in the hero; the team's own position within its track sits on
 *   its private scores block instead.
 *
 * Below the hero every variant carries the same blocks in the same order:
 * the team's scores (rubric-driven labels, the low/high range across
 * judges), judge notes quoted under the judge's name, the approved
 * community review with its provenance line, the winners, and the calls to
 * action — share the public card, open the dashboard.
 *
 * Table-based layout with inline styles throughout — email clients ignore
 * `<style>` blocks and Tailwind entirely, and this is read on phones and in
 * Outlook as often as in a browser. No web fonts, no external images. Every
 * text element sets its own `color`, and every box that a client's dark-mode
 * remapping could independently repaint (the wrapper tables, the hero cell,
 * the content cell) sets its own `background-color` (and `bgcolor`, for
 * Outlook) rather than relying on inheritance — some clients decide
 * light/dark per node from its own inline style, not from the resolved or
 * inherited value. `color-scheme`/`supported-color-schemes` meta tags are
 * prepended to the returned HTML (not wrapped in a `<head>` — this fragment
 * has none, and is sent as-is) as the conventional way to tell clients that
 * do read them not to invert an already-dark template. Gradients are given
 * a solid `background-color` fallback before `background-image`, since
 * Gmail strips the latter and Outlook (VML aside) supports neither.
 *
 * No judge counts and no deadline language anywhere in this template — those
 * are the two things Impact Lab copy must never say. No other team's score
 * appears anywhere: the winners are listed by name and placing only.
 */
export function impactLabResultsEmail(data: {
  fullName: string
  projectName: string
  /** The team's internal name ("Kilimo 3"), shown beside its table. */
  teamName: string
  /**
   * The team's id in the snapshot, so the winners strip can say "That is
   * you." when the reader's team is on it. Optional: the test send's sample
   * team has no id and gets no note.
   */
  teamId?: string
  /** The venue table the team built at, or null on runs saved before tables existed. */
  table: number | null
  /** The event's display name, e.g. "Impact Lab: AI Mashinani 02". */
  eventName: string
  /** The event's own `dates` string, printed under the event name on the hero. Empty hides the line. */
  eventDates?: string
  /**
   * True for the announced overall champion of a `"champion"`-mode run (see
   * `isChampion` in result-card.ts). The hero then reads "CHAMPION" rather
   * than "<TRACK> WINNER", exactly as the team's share card does. Defaults
   * to false: the claim must be earned.
   */
  champion?: boolean
  /**
   * Where the team finished within its track — drives the hero variant and
   * the subject line. `null` is tolerated (renders the "built" variant) so a
   * legacy caller cannot crash a send, but every real caller has one.
   */
  placement: Placement | null
  /** Overall rank across all tracks — the snapshot's own `rank`. */
  rank: number
  /**
   * How many teams the snapshot ranks (`snapshot.ranking.length`), so the
   * scores block can say "2nd of 19 overall". Optional for a legacy caller,
   * which then reads "2nd overall".
   */
  rankedCount?: number
  /**
   * `"podium"` (an overall podium was announced), `"tracks"` (one winner per
   * track, no overall podium), or `"champion"` (one overall champion AND a
   * winner for one or more tracks, announced together). Drives the "how
   * placings were decided" note and whether this team's own scores block may
   * claim an overall rank — see `note` and `placingLine` below. Defaults to
   * `"podium"` for legacy callers, matching every mode field's own default
   * elsewhere in Impact Lab.
   */
  announcementMode?: "podium" | "tracks" | "champion"
  /**
   * True when the panel's announced placings override the score order (see
   * `placingsFollowScores`). Decides whether the explanatory note says the
   * placings were decided after discussion or simply follow the scores.
   * Defaults to false: the claim of a deliberation is the one that must be
   * earned. Not consulted in `"champion"` mode — see `note` below.
   */
  panelOverrodeScores?: boolean
  criterionAverages: Record<string, number>
  low: number | null
  high: number | null
  basis: "demo" | "submission"
  overall: AnnouncedWinner[]
  trackWinners: ResultsTrackWinner[]
  dashboardUrl: string
  /**
   * The team's public result card. Omitted when no signing secret is
   * configured (see `resultCardSecret`) and for the fabricated test send —
   * a dead share link is worse than none, so the block disappears entirely.
   */
  shareUrl?: string | null
  /**
   * Notes a judge actually wrote on this team's scoresheet, quoted under that
   * judge's name (already corrected via presentableJudgeNote — never pass raw
   * DB text here). Optional: most teams received none.
   */
  judgeNotes?: TeamJudgeNote[]
  /**
   * The approved community review for this team (already gated through
   * publishableReview — an unapproved draft must never reach this function).
   * Rendered under the community's own signature, with the provenance line,
   * so generated words can never read as a judge's.
   */
  communityReview?: string | null
  /**
   * The rubric this team was actually scored against. Every criterion label,
   * denominator, and the "same N criteria" language below is read off it —
   * never off the Impact Lab constant — because a second event does not
   * share Impact Lab's five criteria or its 1-5 scale.
   */
  rubric: JudgingRubric
}): { subject: string; html: string } {
  const mode = data.announcementMode ?? "podium"
  const ranked = data.placement?.kind === "ranked" ? data.placement : null
  const track = data.placement?.track ?? null
  const honourInput = {
    title: placementTitle(data.placement),
    champion: data.champion === true,
    track: track ?? "",
    eventName: data.eventName,
    overallRank: ranked?.overallRank ?? null,
  }
  const honours = cardHonours(honourInput)

  // ── Subject ──────────────────────────────────────────────────────────────
  let subject: string
  if (data.champion === true) subject = `You are the champion of ${data.eventName}`
  else if (ranked && ranked.position === 1) subject = `You won the ${ranked.track} track at ${data.eventName}`
  else if (ranked && ranked.position === 2) subject = `Runner-up in ${ranked.track} at ${data.eventName}`
  else if (ranked && ranked.position === 3) subject = `Third place in ${ranked.track} at ${data.eventName}`
  else subject = `Your ${data.eventName} results: ${data.projectName}`

  // ── Hero ─────────────────────────────────────────────────────────────────
  const tableLine = esc(teamPlaceLabel(data.table, data.teamName, track, { hideDefaultName: true })).replace(/ · /g, " &middot; ")
  const metaLine = [tableLine || null, track ? `${esc(track)} track` : null]
    .filter((s): s is string => Boolean(s))
    .join(" &middot; ")

  const surface =
    ranked && ranked.position === 1
      ? {
          fallback: CARD_GOLD.mid,
          gradient: `linear-gradient(165deg, ${CARD_GOLD.from} 0%, ${CARD_GOLD.mid} 55%, ${CARD_GOLD.to} 100%)`,
          serif: CARD_POSTER.ink,
          sans: CARD_POSTER.ink,
          mark: "ink",
        }
      : ranked && ranked.position === 2
        ? {
            fallback: CARD_SILVER.mid,
            gradient: `linear-gradient(165deg, ${CARD_SILVER.from} 0%, ${CARD_SILVER.mid} 55%, ${CARD_SILVER.to} 100%)`,
            serif: CARD_SILVER.ink,
            sans: CARD_SILVER.ink,
            mark: "ink",
          }
        : ranked && ranked.position === 3
          ? {
              fallback: CARD_BRONZE.mid,
              gradient: `linear-gradient(165deg, ${CARD_BRONZE.from} 0%, ${CARD_BRONZE.mid} 55%, ${CARD_BRONZE.to} 100%)`,
              serif: CARD_BRONZE.ink,
              sans: CARD_BRONZE.ink,
              mark: "ink",
            }
          : {
              fallback: CARD_POSTER.clay,
              gradient: "none",
              serif: CARD_POSTER.ink,
              sans: CARD_POSTER.paper,
              mark: "poster",
            }
  const heroPlacing = cardPlacingLine({
    title: placementTitle(data.placement),
    champion: data.champion === true,
    track: track ?? "",
    eventName: data.eventName,
  })
  const announcedOverall = Boolean(ranked && ranked.announced && data.overall.length > 0)
  const pillRank =
    mode === "champion" ? null : announcedOverall && ranked ? ranked.overallRank : data.rank === 2 || data.rank === 3 ? data.rank : null
  const overallPill =
    ranked && pillRank !== null && heroPlacing !== "CHAMPION"
      ? `<p style="margin:12px 0 0;text-align:center;"><span style="display:inline-block;padding:4px 12px;border:1px solid ${surface.sans};border-radius:999px;font-family:${BODY_FONT};font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${surface.sans};">${esc(resultsOrdinal(pillRank))} overall</span></p>`
      : ""
  const hero = `
        <tr>
          <td bgcolor="${surface.fallback}" style="background-color:${surface.fallback};background-image:${surface.gradient};padding:32px 24px 28px;border-radius:14px 14px 0 0;text-align:center;">
            <img src="${APP_URL}/images/buildday/mark-${surface.mark}.png" width="200" alt="" style="display:block;margin:0 auto 18px;width:200px;height:auto;border:0;" />
            <p style="margin:0 0 10px;font-family:${DISPLAY_FONT};font-size:40px;line-height:1.05;font-weight:400;letter-spacing:-0.01em;color:${surface.serif};text-align:center;">${esc(data.projectName)}</p>
            <p style="margin:0;font-family:${BODY_FONT};font-size:13px;line-height:1.4;font-weight:600;letter-spacing:2px;text-transform:uppercase;white-space:nowrap;color:${surface.sans};text-align:center;">${esc(heroPlacing)}</p>
            ${overallPill}
            <p style="margin:20px 0 0;font-family:${BODY_FONT};font-size:14px;line-height:1.4;font-weight:600;color:${surface.sans};text-align:center;">${esc(data.eventName)}</p>
            ${data.eventDates ? `<p style="margin:2px 0 0;font-family:${BODY_FONT};font-size:12px;line-height:1.4;font-weight:600;color:${surface.sans};text-align:center;">${esc(data.eventDates)}</p>` : ""}
            ${metaLine ? `<p style="margin:12px 0 0;font-family:${BODY_FONT};font-size:12px;line-height:1.5;color:${surface.sans};text-align:center;">${metaLine}</p>` : ""}
          </td>
        </tr>`

  // ── Lead sentence ────────────────────────────────────────────────────────
  const hasJudgeNotes = (data.judgeNotes ?? []).length > 0
  const hasWinners = data.overall.length > 0 || data.trackWinners.length > 0
  const contents = [
    "how your work was scored",
    hasJudgeNotes ? "what the judges wrote" : null,
    hasWinners ? "the winners" : null,
    data.shareUrl ? "a card you can share" : null,
  ].filter((s): s is string => s !== null)
  const contentsPhrase =
    contents.length === 1
      ? contents[0]
      : `${contents.slice(0, -1).join(", ")} and ${contents[contents.length - 1]}`

  const trackPhrase = ranked
    ? ranked.position === null
      ? null
      : ranked.position === 1
        ? `first in the ${esc(ranked.track)} track`
        : `${esc(resultsOrdinal(ranked.position))} of ${ranked.of} in the ${esc(ranked.track)} track`
    : null
  let opening: string
  if (data.champion === true && mode === "champion") {
    opening =
      ranked && ranked.position === 1
        ? `${esc(data.projectName)} is the champion of ${esc(data.eventName)} and also won the ${esc(ranked.track)} track.`
        : `${esc(data.projectName)} is the champion of ${esc(data.eventName)}.`
  } else if (mode === "champion" && ranked && ranked.position === 1) {
    opening = `${esc(data.projectName)} won the ${esc(ranked.track)} track.`
  } else if (ranked && trackPhrase && mode !== "champion" && (data.rank === 2 || data.rank === 3)) {
    opening = `${esc(data.projectName)} finished ${esc(resultsOrdinal(data.rank))} overall and ${trackPhrase}.`
  } else if (ranked && trackPhrase && ranked.position !== null && ranked.position <= PODIUM_DEPTH) {
    opening = `${esc(data.projectName)} finished ${trackPhrase}.`
  } else {
    opening = `You took ${esc(data.projectName)} from an idea to something the judges could assess in a single day.`
  }
  const lead = `${opening} Below is ${contentsPhrase}.`

  // ── Winners ──────────────────────────────────────────────────────────────
  type WinnerCell = { teamId: string; placing: string; projectName: string; position: 1 | 2 | 3 | 4 }
  const podiumCells: WinnerCell[] =
    mode === "champion"
      ? [
          ...data.overall.slice(0, 1).map((w) => ({ teamId: w.teamId, placing: "CHAMPION", projectName: w.projectName, position: 1 as const })),
        ]
      : data.overall.map((w) => ({
          teamId: w.teamId,
          placing:
            w.rank === 1 ? "WINNER" : w.rank === 2 ? "RUNNER-UP" : w.rank === 3 ? "THIRD PLACE" : `${resultsOrdinal(w.rank).toUpperCase()} OVERALL`,
          projectName: w.projectName,
          position: w.rank === 1 ? 1 : w.rank === 2 ? 2 : w.rank === 3 ? 3 : 4,
        }))
  const trackCells: WinnerCell[] = [...data.trackWinners]
    .sort((a, b) => a.track.localeCompare(b.track))
    .map((w) => ({ teamId: w.teamId, placing: `${w.track.toUpperCase()} WINNER`, projectName: w.projectName, position: 1 as const }))
  const cells = [...podiumCells, ...trackCells]
  const CELLS_PER_ROW = 3
  const chunk = (list: WinnerCell[]): WinnerCell[][] => {
    const rows: WinnerCell[][] = []
    for (let i = 0; i < list.length; i += CELLS_PER_ROW) rows.push(list.slice(i, i + CELLS_PER_ROW))
    return rows
  }
  const cellRows = [...chunk(podiumCells), ...chunk(trackCells)]
  const cellSurface = (position: WinnerCell["position"]) =>
    position === 1
      ? { fallback: CARD_GOLD.mid, gradient: `linear-gradient(165deg, ${CARD_GOLD.from} 0%, ${CARD_GOLD.mid} 55%, ${CARD_GOLD.to} 100%)`, text: CARD_POSTER.ink }
      : position === 2
        ? { fallback: CARD_SILVER.mid, gradient: `linear-gradient(165deg, ${CARD_SILVER.from} 0%, ${CARD_SILVER.mid} 55%, ${CARD_SILVER.to} 100%)`, text: CARD_SILVER.ink }
        : position === 3
          ? { fallback: CARD_BRONZE.mid, gradient: `linear-gradient(165deg, ${CARD_BRONZE.from} 0%, ${CARD_BRONZE.mid} 55%, ${CARD_BRONZE.to} 100%)`, text: CARD_BRONZE.ink }
          : { fallback: DARK.card, gradient: "none", text: DARK.text }
  const hasPlacing = data.champion === true || placementTitle(data.placement) !== "Built"
  const readerIsAWinner = data.teamId !== undefined && cells.some((c) => c.teamId === data.teamId)
  const winnersSection =
    cells.length > 0
      ? `${
        hasPlacing || readerIsAWinner
          ? ""
          : `
            <p style="margin:0 0 14px;font-family:${BODY_FONT};font-size:14px;line-height:1.6;color:${DARK.text};">Thank you for building at ${esc(data.eventName)}. Here is who the panel named as winners.</p>`
      }
            <p style="margin:0 0 10px;font-family:${BODY_FONT};font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${DARK.orange};">The winners</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 ${readerIsAWinner ? 8 : 28}px;">
              ${cellRows
                .map((row) => {
                  const fillers = Array.from({ length: CELLS_PER_ROW - row.length }, () => `<td width="33%" style="width:33%;padding:0 3px 6px;"></td>`).join("")
                  return `<tr>
                ${row
                  .map((c) => {
                    const surface = cellSurface(c.position)
                    return `<td width="33%" valign="top" style="width:33%;padding:0 3px 6px;vertical-align:top;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td bgcolor="${surface.fallback}" style="background-color:${surface.fallback};background-image:${surface.gradient};border-radius:8px;padding:14px 10px 16px;text-align:center;vertical-align:top;">
                        <p style="margin:0 0 6px;min-height:24px;font-family:${BODY_FONT};font-size:9px;line-height:1.3;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:${surface.text};text-align:center;">${esc(c.placing)}</p>
                        <p style="margin:0;font-family:${DISPLAY_FONT};font-size:18px;line-height:1.2;color:${surface.text};text-align:center;">${esc(c.projectName)}</p>
                      </td>
                    </tr>
                  </table>
                </td>`
                  })
                  .join("")}${fillers}
              </tr>`
                })
                .join("")}
            </table>${
              readerIsAWinner
                ? `
            <p style="margin:0 0 28px;font-family:${BODY_FONT};font-size:12px;line-height:1.5;color:${DARK.orange};text-align:center;">That is you.</p>`
                : ""
            }`
      : ""
  const CRITERIA_COUNT_WORDS: Record<number, string> = {
    1: "one", 2: "two", 3: "three", 4: "four", 5: "five",
    6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten",
  }
  const criterionCount = data.rubric.criteria.length
  const criteriaPhrase = `the same ${CRITERIA_COUNT_WORDS[criterionCount] ?? criterionCount} criteria`

  const entitled = `Your scores are shown here in full because you&#x27;re entitled to see how your own work was assessed.`
  let note: string
  if (mode === "champion") {
    note = `The champion and each track&#x27;s winner were announced by the judging panel. Every team&#x27;s work was assessed across ${criteriaPhrase} your team was judged on. ${entitled}`
  } else if (data.overall.length === 0) {
    note = `Every project was ranked by score across ${criteriaPhrase} your team was judged on. ${entitled}`
  } else if (data.panelOverrodeScores) {
    note = `The top three placings were decided by the judging panel after they had seen the demos and discussed the projects together. That conversation is what those placings reflect. Everyone else is ranked by score across ${criteriaPhrase} your team was judged on. ${entitled}`
  } else {
    note = `Placings and track winners follow the judging panel&#x27;s scores across ${criteriaPhrase} every team was judged on. ${entitled}`
  }

  // ── Scores ───────────────────────────────────────────────────────────────
  const criterionRows = data.rubric.criteria.map((criterion) => {
    const value = data.criterionAverages[criterion.key]
    const shown = typeof value === "number" ? `${value.toFixed(1)} / ${criterion.max}` : "&mdash;"
    return `
        <tr>
          <td style="padding:7px 0;border-bottom:1px solid ${DARK.hairline};font-family:${BODY_FONT};font-size:13px;color:${DARK.muted};">${esc(criterion.label)}</td>
          <td style="padding:7px 0;border-bottom:1px solid ${DARK.hairline};font-family:${DISPLAY_FONT};font-size:15px;color:${DARK.text};text-align:right;white-space:nowrap;">${shown}</td>
        </tr>`
  }).join("")

  const rangeRow =
    data.low !== null && data.high !== null
      ? `<p style="margin:12px 0 0;font-family:${BODY_FONT};font-size:12px;line-height:1.5;color:${DARK.dim};">Score range across judges: ${data.low.toFixed(1)}&ndash;${data.high.toFixed(1)} / ${data.rubric.totalOutOf}</p>`
      : ""

  const overallPart =
    mode !== "champion" && data.rank > 0
      ? data.rankedCount
        ? `${esc(resultsOrdinal(data.rank))} of ${data.rankedCount} overall`
        : `${esc(resultsOrdinal(data.rank))} overall`
      : null
  const placingLine = [
    overallPart,
    ranked && ranked.position !== null && mode !== "champion" ? `${esc(resultsOrdinal(ranked.position))} of ${ranked.of} in ${esc(ranked.track)}` : null,
  ]
    .filter((s): s is string => Boolean(s))
    .join(" &middot; ")

  const demoCriterionPhrase = data.rubric.criteria.some((c) => c.key === "demo")
    ? "the demo criterion"
    : "the relevant criteria"

  const submissionNote =
    data.basis === "submission"
      ? `<p style="margin:0 0 14px;padding:10px 12px;border:1px solid ${DARK.hairline};border-radius:8px;font-family:${BODY_FONT};font-size:12px;line-height:1.6;color:${DARK.muted};">Your project was reviewed from your written submission against ${criteriaPhrase}. A live demo was not part of that review, which is reflected in ${demoCriterionPhrase} below.</p>`
      : ""

  const scoresSection = `
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border:1px solid ${DARK.hairline};border-radius:10px;">
              <tr>
                <td bgcolor="${DARK.card}" style="background-color:${DARK.card};padding:18px 20px;border-radius:10px;">
                  <p style="margin:0 0 4px;font-family:${BODY_FONT};font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${DARK.orange};">Your scores</p>
                  ${placingLine ? `<p style="margin:0 0 12px;font-family:${DISPLAY_FONT};font-size:15px;line-height:1.4;color:${DARK.text};">${placingLine}</p>` : ""}
                  ${submissionNote}
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    ${criterionRows}
                  </table>
                  ${rangeRow}
                </td>
              </tr>
            </table>`

  // ── Judge notes, community review ────────────────────────────────────────
  const judgeNotesSection = (data.judgeNotes ?? [])
    .map(
      (judgeNote) => `
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px;">
              <tr>
                <td bgcolor="${DARK.orange}" style="width:3px;background-color:${DARK.orange};font-size:0;line-height:0;">&nbsp;</td>
                <td bgcolor="${DARK.card}" style="background-color:${DARK.card};padding:4px 0 4px 16px;">
                  <p style="margin:0 0 6px;font-family:${BODY_FONT};font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${DARK.orange};">Judge&#x27;s note &mdash; ${esc(judgeNote.judgeName)}</p>
                  <p style="margin:0;font-family:${DISPLAY_FONT};font-size:16px;font-style:italic;line-height:1.55;color:${DARK.text};">&ldquo;${esc(judgeNote.text).replace(/\n/g, "<br>")}&rdquo;</p>
                </td>
              </tr>
            </table>`
    )
    .join("")

  const reviewSection = data.communityReview
    ? `
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 20px;border:1px solid ${DARK.goldHairline};border-radius:10px;">
              <tr>
                <td bgcolor="${DARK.card}" style="background-color:${DARK.card};padding:18px 20px;border-radius:10px;">
                  <p style="margin:0 0 10px;font-family:${BODY_FONT};font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${DARK.orange};">Community review</p>
                  ${data.communityReview
                    .split(/\n\n+/)
                    .map(
                      (paragraph) =>
                        `<p style="margin:0 0 10px;font-family:${BODY_FONT};font-size:14px;line-height:1.7;color:${DARK.text};">${esc(paragraph).replace(/\n/g, "<br>")}</p>`
                    )
                    .join("")}
                  <p style="margin:8px 0 0;font-family:${DISPLAY_FONT};font-size:14px;color:${DARK.text};">&mdash; ${esc(REVIEW_SIGNATURE)}</p>
                  <p style="margin:4px 0 0;font-family:${BODY_FONT};font-size:11px;line-height:1.6;color:${DARK.muted};">${esc(REVIEW_PROVENANCE)}</p>
                </td>
              </tr>
            </table>`
    : ""

  // ── Calls to action ──────────────────────────────────────────────────────
  const CTA_WIDTH = 240
  const shareButton = data.shareUrl
    ? `
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px;">
              <tr>
                <td bgcolor="${DARK.orange}" width="${CTA_WIDTH}" style="width:${CTA_WIDTH}px;border-radius:8px;border:1px solid ${DARK.orange};background-color:${DARK.orange};text-align:center;">
                  <a href="${esc(data.shareUrl)}" style="display:block;padding:12px 16px;font-family:${BODY_FONT};font-size:14px;font-weight:600;color:${DARK.ink};text-decoration:none;text-align:center;">Share your result</a>
                </td>
              </tr>
            </table>`
    : ""

  const dashboardButton = `
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px;">
              <tr>
                <td bgcolor="${DARK.card}" width="${CTA_WIDTH}" style="width:${CTA_WIDTH}px;border-radius:8px;border:1px solid ${DARK.text};background-color:${DARK.card};text-align:center;">
                  <a href="${esc(data.dashboardUrl)}" style="display:block;padding:12px 16px;font-family:${BODY_FONT};font-size:14px;font-weight:600;color:${DARK.text};text-decoration:none;text-align:center;">Open my dashboard</a>
                </td>
              </tr>
            </table>`

  const breakable = (url: string) => `<span style="word-break:break-all;">${esc(url)}</span>`
  const shareUrl = data.shareUrl
  const shareCard = shareUrl
    ? honours
        .map((honour, index) => {
          const src = index === 0 ? `${shareUrl}/card/square` : `${shareUrl}/card/square?honour=${index}`
          const alt = cardHeadline({ ...honourInput, projectName: data.projectName }, honour)
          return `
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:14px 0 18px;">
              <tr>
                <td align="center" style="text-align:center;">
                  <a href="${esc(shareUrl)}" style="display:inline-block;text-decoration:none;">
                    <img src="${esc(src)}" width="480" alt="${esc(alt)}" style="display:block;width:100%;max-width:480px;height:auto;border:0;border-radius:12px;" />
                  </a>
                </td>
              </tr>
            </table>`
        })
        .join("")
    : ""
  const shareLine = data.shareUrl
    ? `<p style="margin:0 0 6px;font-family:${BODY_FONT};font-size:12px;line-height:1.6;color:${DARK.dim};">Your public card shows ${hasPlacing ? "the placing, the project" : "your project"} and your first names with a last initial, never your scores. Post it anywhere: ${breakable(data.shareUrl)}</p>
            ${shareCard}`
    : ""

  const html = `
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${DARK.bg}" style="width:100%;table-layout:fixed;background-color:${DARK.bg};">
  <tr>
    <td align="center" style="padding:28px 12px;">
      <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${DARK.card}" style="width:100%;max-width:600px;table-layout:fixed;background-color:${DARK.card};border:1px solid ${DARK.hairline};border-radius:14px;">
        <tr>
          <td bgcolor="${DARK.card}" style="background-color:${DARK.card};padding:18px 32px 14px;border-radius:14px 14px 0 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="font-family:${DISPLAY_FONT};font-size:15px;font-weight:600;color:${DARK.text};">Claude Community Kenya</td>
                <td style="font-family:${BODY_FONT};font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${DARK.dim};text-align:right;">${esc(data.eventName)}</td>
              </tr>
            </table>
          </td>
        </tr>
        ${hero}
        <tr>
          <td bgcolor="${DARK.card}" style="background-color:${DARK.card};padding:28px 32px 32px;border-radius:0 0 14px 14px;">
            <p style="margin:0 0 12px;font-family:${BODY_FONT};font-size:15px;line-height:1.6;color:${DARK.text};">Hi ${esc(titleCaseName(data.fullName))},</p>
            <p style="margin:0 0 24px;font-family:${BODY_FONT};font-size:15px;line-height:1.65;color:${DARK.text};">${lead}</p>

            ${scoresSection}
            ${judgeNotesSection}
            ${reviewSection}
            <p style="margin:0 0 28px;font-family:${BODY_FONT};font-size:12px;line-height:1.7;color:${DARK.muted};">${note}</p>

            ${winnersSection}

            ${shareButton}
            ${dashboardButton}
            ${shareLine}
            <p style="margin:0 0 28px;font-family:${BODY_FONT};font-size:12px;line-height:1.6;color:${DARK.dim};">If a button doesn&#x27;t work, paste this URL into your browser: ${breakable(data.dashboardUrl)}</p>

            <p style="margin:0;padding-top:16px;border-top:1px solid ${DARK.hairline};font-family:${BODY_FONT};font-size:11px;color:${DARK.dim};">${esc(data.eventName)} &middot; Claude Community Kenya &middot; ${APP_URL}</p>
          </td>
        </tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td>
  </tr>
</table>`

  return { subject, html }
}
