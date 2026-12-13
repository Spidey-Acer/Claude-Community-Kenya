import { totalOutOf } from "../judging/judging"
import {
  checkedInIsRecorded,
  sortByTrailingNumber,
  markdownToPlainText,
  type ExportTeam,
  type ResultsExport,
} from "./export-data"
import { ANALYSIS_LABEL } from "./export-analysis"
import {
  drawDotRows,
  drawHBars,
  drawHistogram,
  type DotRow,
  type HBarRow,
  type HistogramBin,
} from "./export-pdf-charts"
import {
  CALLOUT_BG,
  CLAY,
  CLAY_DEEP,
  DIM,
  FAINT,
  INK,
  MID_GRAY,
  OLIVE,
  PAPER,
  RULE,
  SANS,
  SANS_BOLD,
  SANS_ITALIC,
  SERIF,
} from "./export-theme"
import {
  type Doc,
  type RenderState,
  MARGIN,
  CONTENT_WIDTH,
  CONTENT_BOTTOM,
  WRITEUP_NOTE,
  checkedInCount,
  ensureSpace,
  kicker,
  sectionOpener,
  rule,
  callout,
  markSection,
  fmt1,
} from "./export-pdf-shared"

function scoreBins(teams: ExportTeam[], denom: number): HistogramBin[] {
  const width = denom / 10
  const bins: HistogramBin[] = Array.from({ length: 10 }, (_, i) => ({
    label: `${Math.round(i * width)}–${Math.round(i * width + width)}`,
    count: 0,
  }))
  for (const team of teams) {
    if (team.average === null) continue
    const index = Math.min(9, Math.floor(team.average / width))
    bins[index].count += 1
  }
  return bins
}

export function renderMethodology(doc: Doc, data: ResultsExport, state: RenderState): void {
  sectionOpener(
    doc,
    "Methodology",
    "How this record was produced",
    "Everything in this document traces to one of three sources: the judges' scorecards, " +
      "the teams' own submissions, or the organisers' registration records. This page says " +
      "which is which."
  )
  markSection(doc, state, "How this record was produced")
  const rubric = data.rubric
  const denom = totalOutOf(rubric)

  // 1 - Scoring model. The two rubrics score in different kinds of
  // arithmetic (see judging-rubrics.ts) - this paragraph must say which one
  // actually ran, never assert the other rubric's rule as if it were general.
  kicker(doc, "The scoring model")
  doc
    .font(SANS)
    .fontSize(9)
    .fillColor(INK)
    .text(
      // Plain ASCII arithmetic: U+2212 and U+2044 fall outside pdfkit's
      // WinAnsi standard-font encoding and print as garbage.
      rubric.scoring === "normalized"
        ? `Judges scored each project on ${rubric.criteria.length} published criteria, anchored the ` +
            "same way for everyone. The lowest score on each criterion means “not shown” and earns " +
            "none of that criterion's weight; the scale is normalised so a criterion contributes " +
            `(score - min) / (max - min) of its weight, out of ${denom}. A team's number is the mean ` +
            "of its judges' totals; judges are averaged, not summed, so a team seen by two judges " +
            "is not beaten by an identical team seen by four."
        : `Judges scored each project on ${rubric.criteria.length} published criteria, each with its ` +
            "own point scale set by the panel. The raw score on each criterion IS the points it " +
            `earns; a team's total is the sum of its criteria, out of ${denom}. A team's number is ` +
            "the mean of its judges' totals; judges are averaged, not summed, so a team seen by " +
            "two judges is not beaten by an identical team seen by four.",
      MARGIN,
      doc.y,
      { width: CONTENT_WIDTH, lineGap: 2.5 }
    )
  doc.moveDown(0.8)

  // Criteria table: label, weight, guidance.
  const wCrit = 150
  const wWeight = 46
  for (const criterion of rubric.criteria) {
    const top = doc.y
    doc.font(SANS_BOLD).fontSize(8.5).fillColor(INK).text(criterion.label, MARGIN, top, {
      width: wCrit - 8,
    })
    doc
      .font(SANS_BOLD)
      .fontSize(8.5)
      .fillColor(CLAY_DEEP)
      .text(
        rubric.scoring === "points"
          ? `${criterion.min}–${criterion.max} pts`
          : `${criterion.weight} pts`,
        MARGIN + wCrit,
        top,
        { width: wWeight, lineBreak: false }
      )
    doc
      .font(SANS)
      .fontSize(8.5)
      .fillColor(DIM)
      .text(criterion.guidance, MARGIN + wCrit + wWeight, top, {
        width: CONTENT_WIDTH - wCrit - wWeight,
        lineGap: 2,
      })
    doc.x = MARGIN
    doc.moveDown(0.55)
  }
  // Points rubrics anchor their scale in each criterion's own guidance text
  // (see judging-rubrics.ts), so `scoreLabels` is null and there is nothing
  // generic to print here.
  if (rubric.scoreLabels) {
    doc
      .font(SANS)
      .fontSize(7.5)
      .fillColor(FAINT)
      .text(
        "Scale anchors: " +
          Object.entries(rubric.scoreLabels)
            .map(([n, label]) => `${n} = ${label}`)
            .join(" · "),
        MARGIN,
        doc.y,
        { width: CONTENT_WIDTH, lineGap: 2 }
      )
  }
  doc.moveDown(1.1)

  // 1.5 - Who counts as checked in. Two systems can run at once at an event
  // - the site's own self-service check-in, and an organiser's door count
  // (e.g. read off Luma) - and they do not have to agree: someone who walks
  // in and starts building without opening the site is invisible to the
  // site's own count. Whichever figure this document quotes, this is the
  // one place that says which it is.
  kicker(doc, "Who counts as checked in")
  doc
    .font(SANS)
    .fontSize(9)
    .fillColor(INK)
    .text(
      checkedInIsRecorded(data.summary)
        ? "The check-in figure quoted throughout this document is an organiser's own count taken " +
            "at the door. It may exceed the platform's own self-service check-ins, which only " +
            "capture attendees who tapped the check-in link themselves."
        : "The check-in figure quoted throughout this document is the platform's own self-service " +
            "count: attendees who tapped the check-in link themselves. It does not include anyone " +
            "who walked in and started building without opening the site.",
      MARGIN,
      doc.y,
      { width: CONTENT_WIDTH, lineGap: 2.5 }
    )
  doc.moveDown(1.1)

  // 2 - Coverage and the writeup rule.
  const scoredTeams = data.teams.filter((t) => t.judgeCount > 0)
  const coverageMin = Math.min(...scoredTeams.map((t) => t.judgeCount))
  const coverageMax = Math.max(...scoredTeams.map((t) => t.judgeCount))
  kicker(doc, "Who saw whom")
  doc
    .font(SANS)
    .fontSize(9)
    .fillColor(INK)
    .text(
      `${data.summary.judges} judges worked the floor and recorded ${data.summary.scorecards} ` +
        `scorecards across ${scoredTeams.length} teams. Judging ran overnight, and no judge could ` +
        `reach every table: coverage ranged from ${coverageMin} to ${coverageMax} judges per team, ` +
        `and each team's profile states how many judges saw it. ` +
        `${data.summary.teamsScoredFromWriteup} team${data.summary.teamsScoredFromWriteup === 1 ? " was" : "s were"} ` +
        "scored from their written submission because no judge reached their table during live " +
        "demos: that basis is marked wherever those scores appear, as a note on how the score " +
        "was produced, never on the team.",
      MARGIN,
      doc.y,
      { width: CONTENT_WIDTH, lineGap: 2.5 }
    )
  doc.moveDown(1.1)

  // 3 - How the winners were decided. This event may have announced an
  // overall podium, one winner per track, or a champion plus track winners
  // together - never more than one shape, and never assumed; see
  // `ResultsExport.announcementMode`.
  kicker(
    doc,
    data.announcementMode === "tracks"
      ? "How the track winners were decided"
      : data.announcementMode === "champion"
        ? "How the champion and track winners were decided"
        : "How the winners were decided"
  )
  doc
    .font(SANS)
    .fontSize(9)
    .fillColor(INK)
    .text(
      data.announcementMode === "tracks"
        ? "There was no overall podium at this event. The judging panel deliberated, after " +
            "watching the demos, and named one winner per track: that decision is not " +
            "reproduced by the raw score order, which ranks every other team. Both appear in " +
            "this document, each labelled as what it is: “announced” track winners are the " +
            "panel's decision; “score order” is the arithmetic. Neither is silently dressed as " +
            "the other."
        : data.announcementMode === "champion"
          ? "The judging panel announced a champion and a winner for each track, after watching " +
              "the demos and deliberating: neither is reproduced by the raw score order, which " +
              "ranks every other team. Both appear in this document, each labelled as what it " +
              "is: “announced” placings are the panel's decision; “score order” is the " +
              "arithmetic. Neither is silently dressed as the other."
          : "The podium was decided by the judging panel in deliberation, after watching the demos, " +
              "not by the raw score order, which it does not reproduce. Both orderings appear in this " +
              "document, each labelled as what it is: “announced” placings are the panel's decision; " +
              "“score order” is the arithmetic. Neither is silently dressed as the other.",
      MARGIN,
      doc.y,
      { width: CONTENT_WIDTH, lineGap: 2.5 }
    )
  doc.moveDown(1.1)

  // 4 - Written words: what the judges left, and what was written afterwards.
  const judgesWithNotes = data.judgeSummaries.filter((j) => j.feedbackCount > 0)
  const notesTotal = judgesWithNotes.reduce((sum, j) => sum + j.feedbackCount, 0)
  const teamsWithNotes = data.teams.filter((t) =>
    t.judgeScores.some((score) => score.feedback !== null)
  ).length
  kicker(doc, "Whose words are whose")
  doc
    .font(SANS)
    .fontSize(9)
    .fillColor(INK)
    .text(
      (judgesWithNotes.length === 0
        ? "No judge left written notes during scoring. "
        : judgesWithNotes.length === 1
          ? `Written notes were left by one judge, ${judgesWithNotes[0].judgeName}, on ` +
            `${notesTotal} scorecard${notesTotal === 1 ? "" : "s"} covering ${teamsWithNotes} ` +
            `project${teamsWithNotes === 1 ? "" : "s"}, brief working notes, printed verbatim and ` +
            "attributed on the team profiles. "
          : `Written notes were left by ${judgesWithNotes.length} judges on ${notesTotal} ` +
            `scorecards covering ${teamsWithNotes} projects, printed verbatim and attributed on ` +
            "the team profiles. ") +
        "No judge's words have been extended, paraphrased, or invented anywhere in this document.",
      MARGIN,
      doc.y,
      { width: CONTENT_WIDTH, lineGap: 2.5 }
    )
  doc.moveDown(0.7)
  callout(
    doc,
    `Each team profile also carries a “${ANALYSIS_LABEL}”, a descriptive account written after ` +
      "the event, drawn solely from that team's own submission. The analyses describe what each " +
      "team built, who it serves, what was working versus mocked, and how AI was used, in " +
      "the team's own terms, with nothing inferred beyond what they wrote. They are labelled " +
      "wherever they appear and are not judge commentary."
  )

  // 5 - Privacy.
  kicker(doc, "What is deliberately left out")
  doc
    .font(SANS)
    .fontSize(9)
    .fillColor(INK)
    .text(
      "This document names builders and their roles: that is the record. Personal contact " +
        "details (email addresses) are deliberately omitted for every participant and judge. The " +
        "companion Excel workbook, held by the organisers, is the operational record.",
      MARGIN,
      doc.y,
      { width: CONTENT_WIDTH, lineGap: 2.5 }
    )
}

export function renderEventInNumbers(doc: Doc, data: ResultsExport, state: RenderState): void {
  const denom = totalOutOf(data.rubric)
  sectionOpener(
    doc,
    "The field",
    "The event in numbers",
    "How the scores fell across the whole field, read alongside the methodology on the " +
      `previous page. Score charts show weighted averages out of ${denom}; ` +
      (data.announcementMode === "tracks"
        ? "the track winners were decided by the panel, not by these charts."
        : data.announcementMode === "champion"
          ? "the champion and track winners were decided by the panel, not by these charts."
          : "the podium was decided by the panel, not by these charts.")
  )
  markSection(doc, state, "The event in numbers")

  // The funnel: how many of the people who registered were actually in the
  // room. The cover states the checked-in figure as the headline; this line
  // is where the full drop-off - including the registrants who never
  // checked in at all - is on the record.
  const s = data.summary
  // Mirrors the cover tile's wording rule: an organiser's recorded count
  // reads as plain "checked in", but the site's own self-service count
  // - partial by construction, see `checkedInIsRecorded` - says so.
  const checkedInPhrase = checkedInIsRecorded(data.summary) ? "checked in" : "checked in on the site"
  doc
    .font(SANS)
    .fontSize(9)
    .fillColor(DIM)
    .text(
      `${s.participantsRegistered} registered  →  ${checkedInCount(data)} ${checkedInPhrase}  →  ` +
        `${s.teamsFormed} teams formed  →  ${s.teamsSubmitted} projects submitted.`,
      MARGIN,
      doc.y,
      { width: CONTENT_WIDTH }
    )
  doc.moveDown(0.9)

  // Score distribution.
  kicker(doc, "Score distribution", DIM)
  doc
    .font(SANS)
    .fontSize(8)
    .fillColor(FAINT)
    .text(`Teams by weighted average (/${denom})`, MARGIN, doc.y, { width: CONTENT_WIDTH })
  doc.moveDown(0.5)
  doc.y += drawHistogram(
    doc,
    MARGIN + 16,
    doc.y,
    CONTENT_WIDTH - 16,
    90,
    scoreBins(data.teams, denom)
  )
  doc.moveDown(1.2)

  // Tracks: mean score, with participation in the sublabel.
  kicker(doc, "The tracks", DIM)
  const trackRows: HBarRow[] = data.trackSummaries
    .filter((t) => t.track !== "Unassigned" || t.teamsFormed > 0)
    .map((t) => ({
      label: t.track,
      sublabel: `${t.teamsFormed} teams · ${t.teamsSubmitted} submitted · ${t.teamsScored} scored`,
      value: t.meanAverage ?? 0,
      valueLabel: t.meanAverage !== null ? fmt1(t.meanAverage) : "-",
    }))
  doc.y += drawHBars(doc, MARGIN, doc.y, CONTENT_WIDTH, trackRows, {
    max: denom,
    labelWidth: 168,
    scaleNote: `Mean of scored teams' weighted averages, 0–${denom}. Track sizes differ, see sublabels.`,
  })
  doc.moveDown(1.2)

  // Coverage.
  ensureSpace(doc, 120)
  kicker(doc, "Judging coverage", DIM)
  const coverageRows: HBarRow[] = data.coverage.map((bucket) => ({
    label: `Seen by ${bucket.judgeCount} judge${bucket.judgeCount === 1 ? "" : "s"}`,
    value: bucket.teams,
    valueLabel: String(bucket.teams),
  }))
  const maxCoverage = Math.max(1, ...data.coverage.map((b) => b.teams))
  doc.y += drawHBars(doc, MARGIN, doc.y, CONTENT_WIDTH, coverageRows, {
    max: maxCoverage,
    labelWidth: 168,
    rowHeight: 16,
    scaleNote: "Number of scored teams.",
  })
  doc.moveDown(1.2)

  // The judge panel gets the facing page: a half-page of dots and a finding,
  // not squeezed under the coverage bars.
  doc.addPage()
  doc.y = MARGIN + 8
  kicker(doc, "The judge panel", DIM)
  doc
    .font(SANS)
    .fontSize(8)
    .fillColor(FAINT)
    .text(
      `Each judge's mean weighted total across their own scorecards (/${denom}). Judges saw ` +
        "different, overlapping sets of teams, so these are calibration profiles, not rankings " +
        "of the judges and not comparable head-to-head.",
      MARGIN,
      doc.y,
      { width: CONTENT_WIDTH, lineGap: 2 }
    )
  doc.moveDown(0.6)
  const judgeRows: DotRow[] = data.judgeSummaries.map((j) => ({
    label: j.judgeName,
    sublabel:
      `${j.sheets} sheet${j.sheets === 1 ? "" : "s"}` +
      (j.writeupSheets > 0 ? ` · ${j.writeupSheets} from writeups` : "") +
      (j.feedbackCount > 0 ? ` · ${j.feedbackCount} written notes` : ""),
    dots: [j.meanWeightedTotal],
  }))
  doc.y += drawDotRows(doc, MARGIN, doc.y, CONTENT_WIDTH, judgeRows, {
    max: denom,
    labelWidth: 168,
    rowHeight: 28,
  })
  doc.moveDown(0.6)

  // The spread finding - computed, not asserted.
  const judgeMeans = data.judgeSummaries.map((j) => j.meanWeightedTotal)
  const widest = data.teams
    .filter((t) => t.judgeCount >= 2 && t.scoreLow !== null && t.scoreHigh !== null)
    .reduce<ExportTeam | null>(
      (top, t) =>
        top === null ||
        (t.scoreHigh ?? 0) - (t.scoreLow ?? 0) > (top.scoreHigh ?? 0) - (top.scoreLow ?? 0)
          ? t
          : top,
      null
    )
  if (judgeMeans.length >= 2 && widest?.submission) {
    callout(
      doc,
      `The spread is part of the record. Judge means ranged from ${fmt1(Math.min(...judgeMeans))} ` +
        `to ${fmt1(Math.max(...judgeMeans))}: the panel used the scale differently, which is why ` +
        `teams are averaged across their judges rather than summed. The widest disagreement on a ` +
        `single project was ${widest.projectDisplayName}, where ${widest.judgeCount} judges ` +
        `scored from ${fmt1(widest.scoreLow ?? 0)} to ${fmt1(widest.scoreHigh ?? 0)}. Honest ` +
        "disagreement between judges who saw different moments of a live demo is what a real " +
        "panel looks like; each profile shows its own spread."
    )
  }
}

// ─── Winners ─────────────────────────────────────────────────────────────────

/**
 * Podium cards and the track winners table in "podium" mode; in "tracks"
 * mode `data.announced` is empty (see `ResultsExport.announcementMode`), so
 * the podium cards render nothing and the track winners table is the whole
 * result. One composition, one place.
 */
export function renderWinners(doc: Doc, data: ResultsExport, state: RenderState): void {
  sectionOpener(
    doc,
    "Results",
    "The winners",
    !data.published
      ? "Results have not been published; the leaders below are ordered by score alone."
      : data.announcementMode === "tracks"
        ? "One winner per track, as announced in the room by the judging panel after " +
          "deliberation. There was no overall podium at this event."
        : data.announcementMode === "champion"
          ? "The champion and each track's winner, as announced in the room by the judging " +
            "panel after deliberation."
          : "As announced in the room by the judging panel after deliberation."
  )
  markSection(doc, state, "The winners")
  const denom = totalOutOf(data.rubric)

  const medals = ["Champion", "First runner-up", "Second runner-up"]
  const teamByName = new Map(data.teams.map((t) => [t.teamName, t]))
  for (const winner of data.announced) {
    ensureSpace(doc, 74)
    const top = doc.y
    const team = teamByName.get(winner.teamName)
    const isChampion = winner.rank === 1
    const boxHeight = 58
    if (isChampion) {
      doc.roundedRect(MARGIN, top, CONTENT_WIDTH, boxHeight, 3).fillColor(PAPER).fill()
      doc.roundedRect(MARGIN, top, CONTENT_WIDTH, boxHeight, 3).lineWidth(1).strokeColor(CLAY).stroke()
    }
    doc.rect(MARGIN, top, 3, boxHeight).fillColor(isChampion ? CLAY : MID_GRAY).fill()
    doc
      .font(SANS_BOLD)
      .fontSize(7.5)
      .fillColor(isChampion ? CLAY_DEEP : DIM)
      .text((medals[winner.rank - 1] ?? `#${winner.rank}`).toUpperCase(), MARGIN + 16, top + 9, {
        characterSpacing: 1.4,
      })
    doc
      .font(SERIF)
      .fontSize(18)
      .fillColor(INK)
      .text(winner.projectName, MARGIN + 16, top + 20, { width: CONTENT_WIDTH - 32, lineBreak: false })
    doc
      .font(SANS)
      .fontSize(8.5)
      .fillColor(DIM)
      // The team name already carries table and track - nothing to append.
      .text(
        winner.teamName +
          (team?.average !== null && team?.average !== undefined
            ? `  ·  panel average ${fmt1(team.average)}/${denom}`
            : ""),
        MARGIN + 16,
        top + 41,
        { width: CONTENT_WIDTH - 32, lineBreak: false }
      )
    doc.y = top + boxHeight + 12
  }

  doc.moveDown(0.8)
  kicker(doc, data.announcementMode === "tracks" ? "The winners, by track" : "Track winners")
  doc.moveDown(0.2)
  for (const w of data.trackWinners) {
    ensureSpace(doc, 26)
    const top = doc.y
    // The Track column to the left already states the track; a team named
    // "Table 30 · Breakthrough" would otherwise repeat it here. `tableLabel`
    // is the deduplicated form (see `teamPlaceLabel`); fall back to the raw
    // name only for the edge case where this team isn't in `data.teams` at
    // all (a hand-authored `organiser` override naming a stale id).
    const teamLabel = teamByName.get(w.teamName)?.tableLabel ?? w.teamName
    const middle = `${w.projectName} · ${teamLabel}`
    const middleWidth = CONTENT_WIDTH - 184 - 70
    // Rows advance by measured height so a wrapping name never overstrikes
    // the next row.
    doc.font(SANS).fontSize(9)
    const rowHeight = Math.max(14, doc.heightOfString(middle, { width: middleWidth }) + 2)
    doc.font(SANS_BOLD).fontSize(9).fillColor(INK).text(w.track, MARGIN, top, {
      width: 176,
      lineBreak: false,
    })
    doc.font(SANS).fontSize(9).fillColor(INK).text(middle, MARGIN + 184, top, {
      width: middleWidth,
    })
    doc
      .font(SANS_ITALIC)
      .fontSize(7.5)
      .fillColor(FAINT)
      .text(
        w.basis === "announced"
          ? "announced"
          : w.basis === "organiser"
            ? "organiser decision"
            : "by score",
        MARGIN + CONTENT_WIDTH - 62,
        top + 1,
        { width: 62, align: "right", lineBreak: false }
      )
    doc.x = MARGIN
    doc.y = top + rowHeight + 4
    doc
      .moveTo(MARGIN, doc.y - 3)
      .lineTo(MARGIN + CONTENT_WIDTH, doc.y - 3)
      .lineWidth(0.4)
      .strokeColor(RULE)
      .stroke()
  }
  doc.moveDown(0.6)
  doc
    .font(SANS)
    .fontSize(7.5)
    .fillColor(FAINT)
    .text(
      (data.announcementMode === "tracks"
        ? "“Announced” track winners are the panel's declared winner for that track; "
        : data.announcementMode === "champion"
          ? "“Announced” track winners are the panel's declared winner for that track, the " +
            "champion's own track winner is the champion; "
          : "“Announced” track winners follow from the podium (the champion leads its own track); ") +
        "“by score” winners top their track on weighted average. An “organiser decision” means the " +
        "organisers assigned the award rather than taking score order: teams were matched into a " +
        "track before building and judged at that track's tables, so a team that built outside its " +
        "track can top the group with a project that does not belong to it. Every team's score and " +
        "placing is unaffected; only which track the award is filed under.",
      MARGIN,
      doc.y,
      { width: CONTENT_WIDTH, lineGap: 2 }
    )
}

function rankCols(denom: number, championMode: boolean) {
  // Champion mode prints a word ("Champion", "Winner") in the first column,
  // not a number, so it needs the width the project column gives up.
  return [
    { label: championMode ? "Placing" : "#", width: championMode ? 48 : 24 },
    { label: "Project", width: championMode ? 108 : 132 },
    { label: "Table", width: 48 },
    { label: "Track", width: 100 },
    { label: `Avg /${denom}`, width: 42 },
    { label: "Range", width: 60 },
    { label: "Judges", width: 38 },
    { label: "Basis", width: 39 },
  ] as const
}

function rankingHeader(doc: Doc, cols: ReturnType<typeof rankCols>): void {
  if (doc.y < MARGIN + 8) doc.y = MARGIN + 8
  let x = MARGIN
  doc.font(SANS_BOLD).fontSize(7).fillColor(DIM)
  const top = doc.y
  for (const col of cols) {
    doc.text(col.label.toUpperCase(), x, top, { width: col.width - 6, characterSpacing: 0.5 })
    x += col.width
  }
  doc.x = MARGIN
  doc.y = top + 12
  rule(doc, INK, 0.9)
}

export function renderRanking(doc: Doc, data: ResultsExport, state: RenderState): void {
  const tracksMode = data.announcementMode === "tracks"
  const championMode = data.announcementMode === "champion"
  // Keyed by track, not team name - same reasoning as export-excel.ts's own
  // `trackWinnerByTrack`: a track has exactly one winner. Used below so a
  // champion-mode track winner that is not the champion itself (its own
  // ranking row is score order, not "announced" - see `results.ts`'s
  // `buildRanking`) still reads "panel" here rather than "score".
  const trackWinnerByTrack = new Map(data.trackWinners.map((w) => [w.track, w]))
  sectionOpener(
    doc,
    "Results",
    "Every team, and how its placing was decided",
    tracksMode
      ? "The ranking below is raw score order throughout; there was no overall podium at this " +
        "event. The panel announced one winner per track separately; see “The winners”. The " +
        "averages are the archival record; they order this list, nothing here was announced."
      : championMode
        ? "The champion was announced by the panel; every other scored team, including each " +
          "track's own announced winner, follows in raw score order. The averages are the " +
          "archival record; they order this list, they did not decide the champion."
        : "Placings 1–3 were announced by the panel; every other scored team follows in raw score " +
          "order. The averages are the archival record; they order this list, they did not decide " +
          "the podium."
  )
  markSection(doc, state, "Full ranking")
  const cols = rankCols(totalOutOf(data.rubric), championMode)
  rankingHeader(doc, cols)

  const ranked = data.teams.filter((t) => t.average !== null)
  let anyScoredFromWriteup = false
  for (const team of ranked) {
    if (team.scoredFromWriteup) anyScoredFromWriteup = true
    const isAnnouncedTrackWinner =
      team.isTrackWinner && trackWinnerByTrack.get(team.track)?.basis === "announced"
    const cells = [
      championMode
        ? team.isChampion
          ? "Champion"
          : team.isTrackWinner
            ? "Winner"
            : ""
        : team.finalRank !== null
          ? String(team.finalRank)
          : `(${team.scoreRank})`,
      team.projectDisplayName,
      team.tableLabel,
      team.track,
      team.average !== null ? fmt1(team.average) : "-",
      team.scoreLow !== null && team.scoreHigh !== null && team.judgeCount > 1
        ? `${fmt1(team.scoreLow)}–${fmt1(team.scoreHigh)}`
        : "-",
      String(team.judgeCount),
      team.finalRankBasis === "announced" || isAnnouncedTrackWinner
        ? "panel"
        : team.scoredFromWriteup
          ? "score †"
          : "score",
    ]
    doc.font(SANS).fontSize(8)
    const cellsHeight =
      Math.max(...cells.map((text, i) => doc.heightOfString(text, { width: cols[i].width - 6 }))) +
      7
    // A one-line commendation under the row, flattened to a single line -
    // "a short line", not a second free-text block competing with the table.
    const commendationText = team.commendation
      ? markdownToPlainText(team.commendation).replace(/\s*\n+\s*/g, " ")
      : null
    doc.font(SANS_ITALIC).fontSize(7.5)
    const commendationHeight = commendationText
      ? doc.heightOfString(commendationText, { width: CONTENT_WIDTH - 12, lineGap: 1.5 }) + 5
      : 0
    const rowHeight = cellsHeight + commendationHeight
    if (doc.y + rowHeight > CONTENT_BOTTOM) {
      doc.addPage()
      doc.y = MARGIN + 8
      rankingHeader(doc, cols)
    }
    const top = doc.y
    // In "tracks" mode no row is an announced overall placing - there is no
    // podium - so tinting on `finalRankBasis === "announced"` would tint
    // nothing here even though the honesty rule (a real result, marked) still
    // applies. "champion" mode has both: the champion's own row IS an
    // announced overall placing (clay, same as podium mode), but a track
    // winner who is not the champion is score order on this row (see
    // `results.ts`'s `buildRanking`) and needs the olive track-winner tint
    // exactly like "tracks" mode gives its own winners - so both branches
    // apply together here, not one or the other.
    if (!tracksMode && team.finalRankBasis === "announced") {
      doc.rect(MARGIN - 6, top - 3, CONTENT_WIDTH + 12, rowHeight).fillColor(CALLOUT_BG).fill()
      doc.rect(MARGIN - 6, top - 3, 2.5, rowHeight).fillColor(CLAY).fill()
    } else if ((tracksMode || championMode) && team.isTrackWinner) {
      doc.rect(MARGIN - 6, top - 3, CONTENT_WIDTH + 12, rowHeight).fillColor(CALLOUT_BG).fill()
      doc.rect(MARGIN - 6, top - 3, 2.5, rowHeight).fillColor(OLIVE).fill()
    }
    let x = MARGIN
    cells.forEach((text, i) => {
      doc
        .font(i === 1 ? SANS_BOLD : SANS)
        .fontSize(8)
        .fillColor(i === 3 || i === 5 || i === 7 ? DIM : INK)
        .text(text, x, top, { width: cols[i].width - 6 })
      x += cols[i].width
    })
    if (commendationText) {
      doc
        .font(SANS_ITALIC)
        .fontSize(7.5)
        .fillColor(CLAY_DEEP)
        .text(`Judges' commendation: ${commendationText}`, MARGIN + 6, top + cellsHeight - 5, {
          width: CONTENT_WIDTH - 12,
          lineGap: 1.5,
        })
    }
    doc.x = MARGIN
    doc.y = top + rowHeight
    doc
      .moveTo(MARGIN, doc.y - 3)
      .lineTo(MARGIN + CONTENT_WIDTH, doc.y - 3)
      .lineWidth(0.4)
      .strokeColor(RULE)
      .stroke()
  }

  doc.moveDown(0.6)
  // Only when a rendered row actually carries the basis this footnote marks
  // - page 4 has stated "0 teams were scored from their written submission"
  // under this exact footnote before, with no † anywhere on the page.
  if (anyScoredFromWriteup) {
    doc
      .font(SANS)
      .fontSize(7.5)
      .fillColor(CLAY_DEEP)
      .text("†  " + WRITEUP_NOTE, MARGIN, doc.y, { width: CONTENT_WIDTH, lineGap: 2 })
    doc.moveDown(0.4)
  }
  doc
    .font(SANS)
    .fontSize(7.5)
    .fillColor(DIM)
    .text(
      "“Judge range” is the lowest and highest weighted total among that team's judges, the " +
        "spread discussed in “The event in numbers”.",
      MARGIN,
      doc.y,
      { width: CONTENT_WIDTH, lineGap: 2 }
    )
  if (tracksMode) {
    doc.moveDown(0.4)
    doc
      .font(SANS)
      .fontSize(7.5)
      .fillColor(OLIVE)
      .text(
        "Rows tinted here are each track's announced winner; see “The winners” for the full list.",
        MARGIN,
        doc.y,
        { width: CONTENT_WIDTH, lineGap: 2 }
      )
  }

  const unscored = sortByTrailingNumber(
    data.teams.filter((t) => t.average === null),
    (t) => t.teamName
  )
  if (unscored.length > 0) {
    doc.moveDown(1)
    kicker(doc, "Teams without a score", DIM)
    doc
      .font(SANS)
      .fontSize(8)
      .fillColor(DIM)
      .text(
        unscored
          .map((t) => `${t.teamName}${t.submission ? ` · ${t.submission.projectName}` : ""}`)
          .join("  ·  "),
        MARGIN,
        doc.y,
        { width: CONTENT_WIDTH, lineGap: 2.5 }
      )
  }
}
