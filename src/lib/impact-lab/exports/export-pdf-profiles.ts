import { totalOutOf } from "../judging/judging"
import {
  formatDisplayName,
  markdownToPlainText,
  sortByTrailingNumber,
  type ExportTeam,
  type ResultsExport,
} from "./export-data"
import { REPORT_PRODUCER, type EventBranding } from "../events/event-branding"
import { REVIEW_PROVENANCE, REVIEW_SIGNATURE } from "../judging/reviews"
import {
  ANALYSIS_LABEL,
  ANALYSIS_PROVENANCE,
  type TeamAnalysis,
} from "./export-analysis"
import { drawDotRows, drawHBars, type DotRow, type HBarRow } from "./export-pdf-charts"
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
  SERIF_ITALIC,
  ZEBRA,
} from "./export-theme"
import {
  type Doc,
  type RenderState,
  MARGIN,
  CONTENT_WIDTH,
  CONTENT_BOTTOM,
  WRITEUP_NOTE,
  ensureSpace,
  kicker,
  sectionOpener,
  rule,
  drawProseBody,
  paragraph,
  callout,
  placingKicker,
  fmt1,
  markSection,
} from "./export-pdf-shared"

// ─── Team profiles ───────────────────────────────────────────────────────────

/**
 * Roster column geometry. Name is fixed and generous enough for a full Kenyan
 * name on one line; role takes the most width because it is free text a
 * participant typed and is routinely the longest field.
 */
const ROSTER_NAME_W = 134
const ROSTER_ROLE_W = 190
const ROSTER_INST_W = CONTENT_WIDTH - ROSTER_NAME_W - ROSTER_ROLE_W
const ROSTER_PAD = 7
/** Free-text cells are clipped after three lines - see renderMembers. */
const ROSTER_MAX_CELL_LINES = 3
const ROSTER_LINE = 10.6

function rosterHeader(doc: Doc): void {
  const y = doc.y
  const labels: [string, number, number][] = [
    ["Name", MARGIN, ROSTER_NAME_W],
    ["Role", MARGIN + ROSTER_NAME_W, ROSTER_ROLE_W],
    ["Institution", MARGIN + ROSTER_NAME_W + ROSTER_ROLE_W, ROSTER_INST_W],
  ]
  for (const [label, x, w] of labels) {
    doc
      .font(SANS_BOLD)
      .fontSize(6.6)
      .fillColor(FAINT)
      .text(label.toUpperCase(), x + ROSTER_PAD, y, {
        width: w - ROSTER_PAD * 2,
        characterSpacing: 1.1,
      })
  }
  const ruleY = y + 11
  doc
    .save()
    .moveTo(MARGIN, ruleY)
    .lineTo(MARGIN + CONTENT_WIDTH, ruleY)
    .lineWidth(0.7)
    .strokeColor(MID_GRAY)
    .stroke()
    .restore()
  doc.y = ruleY + 4
}

/**
 * The roster, as a table.
 *
 * It was previously two columns of single lines with `lineBreak: false`, which
 * assumed `primaryRole` was a job title. It is free text: several participants
 * typed a sentence or two, so entries overran their column, collided with the
 * row beneath, and in the worst cases ran past the footer. A table with rows
 * sized from their own content cannot do that.
 *
 * Role and institution are clipped after three lines. The roster exists to say
 * who was on the team, not to reproduce a paragraph someone pasted into a
 * one-line field; the full text stays in the Excel workbook.
 */
function renderMembers(doc: Doc, team: ExportTeam): void {
  kicker(doc, "The team", DIM)
  if (team.members.length === 0) {
    doc
      .font(SANS)
      .fontSize(8.5)
      .fillColor(DIM)
      .text("No roster was frozen for this team.", MARGIN, doc.y, { width: CONTENT_WIDTH })
    doc.moveDown(0.8)
    return
  }

  ensureSpace(doc, 46)
  rosterHeader(doc)

  const cellCap = ROSTER_MAX_CELL_LINES * ROSTER_LINE + 2
  team.members.forEach((m, i) => {
    const name = `${formatDisplayName(m.fullName)}${m.isLeader ? " (lead)" : ""}`
    const role = m.primaryRole || "-"
    const institution = m.institution || "-"

    doc.font(m.isLeader ? SANS_BOLD : SANS).fontSize(8.5)
    const nameH = doc.heightOfString(name, { width: ROSTER_NAME_W - ROSTER_PAD * 2, lineGap: 1.4 })
    doc.font(SANS).fontSize(8.5)
    const roleH = Math.min(
      doc.heightOfString(role, { width: ROSTER_ROLE_W - ROSTER_PAD * 2, lineGap: 1.4 }),
      cellCap
    )
    const instH = Math.min(
      doc.heightOfString(institution, { width: ROSTER_INST_W - ROSTER_PAD * 2, lineGap: 1.4 }),
      cellCap
    )
    const rowH = Math.max(nameH, roleH, instH) + 9

    if (doc.y + rowH > CONTENT_BOTTOM) {
      doc.addPage()
      rosterHeader(doc)
    }

    const top = doc.y
    if (i % 2 === 0) {
      doc.save().rect(MARGIN, top - 2, CONTENT_WIDTH, rowH).fillColor(ZEBRA).fill().restore()
    }

    doc
      .font(m.isLeader ? SANS_BOLD : SANS)
      .fontSize(8.5)
      .fillColor(INK)
      .text(name, MARGIN + ROSTER_PAD, top + 2, {
        width: ROSTER_NAME_W - ROSTER_PAD * 2,
        lineGap: 1.4,
      })
    doc
      .font(SANS)
      .fontSize(8.5)
      .fillColor(DIM)
      .text(role, MARGIN + ROSTER_NAME_W + ROSTER_PAD, top + 2, {
        width: ROSTER_ROLE_W - ROSTER_PAD * 2,
        height: cellCap,
        lineGap: 1.4,
        ellipsis: true,
      })
    doc
      .font(SANS)
      .fontSize(8.5)
      .fillColor(DIM)
      .text(institution, MARGIN + ROSTER_NAME_W + ROSTER_ROLE_W + ROSTER_PAD, top + 2, {
        width: ROSTER_INST_W - ROSTER_PAD * 2,
        height: cellCap,
        lineGap: 1.4,
        ellipsis: true,
      })

    doc.x = MARGIN
    doc.y = top + rowH
  })

  doc
    .save()
    .moveTo(MARGIN, doc.y - 2)
    .lineTo(MARGIN + CONTENT_WIDTH, doc.y - 2)
    .lineWidth(0.7)
    .strokeColor(MID_GRAY)
    .stroke()
    .restore()
  doc.x = MARGIN
  doc.y += 10
}

/** The generated analysis, boxed and labelled so it can never be misread. */
function renderAnalysis(doc: Doc, analysis: TeamAnalysis): void {
  const parts: [string, string][] = [
    ["What they built", analysis.whatTheyBuilt],
    ["Who it serves", analysis.whoItServes],
    ["Working vs mocked", analysis.workingVsMocked],
    ["How AI was used", analysis.claudeUse],
  ]
  const innerWidth = CONTENT_WIDTH - 28
  doc.font(SANS).fontSize(8.5)
  const bodyHeight = parts.reduce(
    (sum, [, text]) => sum + 11 + doc.heightOfString(text, { width: innerWidth, lineGap: 2.2 }) + 7,
    0
  )
  const boxHeight = bodyHeight + 40
  ensureSpace(doc, Math.min(boxHeight + 8, CONTENT_BOTTOM - MARGIN))
  const top = doc.y
  doc.roundedRect(MARGIN, top, CONTENT_WIDTH, boxHeight, 3).fillColor(CALLOUT_BG).fill()
  doc.rect(MARGIN, top, 2.5, boxHeight).fillColor(OLIVE).fill()

  doc
    .font(SANS_BOLD)
    .fontSize(7.5)
    .fillColor(INK)
    .text(ANALYSIS_LABEL.toUpperCase(), MARGIN + 14, top + 10, { characterSpacing: 1.4 })
  doc
    .font(SANS_ITALIC)
    .fontSize(7.5)
    .fillColor(DIM)
    .text(ANALYSIS_PROVENANCE, MARGIN + 14, doc.y + 1, { width: innerWidth })

  let y = doc.y + 8
  for (const [label, text] of parts) {
    doc
      .font(SANS_BOLD)
      .fontSize(7)
      .fillColor(FAINT)
      .text(label.toUpperCase(), MARGIN + 14, y, { characterSpacing: 0.8 })
    y += 10
    doc.font(SANS).fontSize(8.5).fillColor(INK).text(text, MARGIN + 14, y, {
      width: innerWidth,
      lineGap: 2.2,
    })
    y = doc.y + 7
  }
  doc.x = MARGIN
  doc.y = top + boxHeight + 12
}

function renderSubmission(doc: Doc, team: ExportTeam): void {
  if (!team.submission) {
    paragraph(doc, "Submission", "This team did not submit a project.")
    return
  }
  const s = team.submission
  ensureSpace(doc, 60)
  kicker(doc, "The submission, in the team's own words", DIM)
  doc
    .font(SERIF_ITALIC)
    .fontSize(11)
    .fillColor(INK)
    .text(`“${markdownToPlainText(s.pitch)}”`, MARGIN, doc.y, { width: CONTENT_WIDTH * 0.92, lineGap: 3 })
  doc.moveDown(0.8)
  paragraph(doc, "Problem tackled", s.problemTackled)
  paragraph(doc, "What it does", s.description)
  paragraph(doc, "What works vs what is mocked", s.worksVsMocked)
  paragraph(doc, "How the team used AI", s.claudeUsage)

  const links = [
    ["Repository", s.repoUrl],
    ["Demo", s.demoUrl],
    ["Video", s.videoUrl],
    ["Slides", s.slidesUrl],
  ].filter((pair): pair is [string, string] => Boolean(pair[1]))
  if (links.length > 0) {
    ensureSpace(doc, 18 + links.length * 12)
    doc
      .font(SANS_BOLD)
      .fontSize(7)
      .fillColor(FAINT)
      .text("LINKS", MARGIN, doc.y, { characterSpacing: 1.1 })
    doc.moveDown(0.3)
    for (const [label, url] of links) {
      doc.font(SANS_BOLD).fontSize(8.5).fillColor(INK).text(`${label}  `, MARGIN, doc.y, {
        continued: true,
      })
      doc.font(SANS).fillColor(CLAY_DEEP).text(url, { link: url, underline: false })
    }
    doc.moveDown(0.8)
  }
}

/**
 * The judging block: criterion profile, per-judge table, spread strip, and
 * verbatim judge notes. Longer than 50 lines because the pieces share
 * geometry and pagination decisions that must be made together.
 */
function renderJudging(doc: Doc, team: ExportTeam, rubric: ResultsExport["rubric"]): void {
  if (team.judgeScores.length === 0) return
  const denom = totalOutOf(rubric)
  ensureSpace(doc, 200)
  // No divider when the block landed at the top of a fresh page - it would
  // double the running header's rule.
  if (doc.y > MARGIN + 24) {
    rule(doc)
    doc.moveDown(0.2)
  }
  kicker(doc, "Judging", DIM)

  // Criterion profile: every published criterion, averaged across judges.
  // Criteria can carry different maxima (the Afretec rubric does), so the
  // bars share the largest one and each row states its own out of its label
  // - one shared `max` would draw a 4-of-4 and a 4-of-10 identically.
  if (team.average !== null) {
    const criteriaMax = Math.max(...rubric.criteria.map((c) => c.max))
    // Numbered - this is the legend for the "C1".."Cn" columns in the
    // per-judge table below, so a reader can match a bar to its column.
    const rows: HBarRow[] = rubric.criteria.map((criterion, i) => ({
      label:
        rubric.scoring === "points"
          ? `${i + 1}. ${criterion.label} (/${criterion.max})`
          : `${i + 1}. ${criterion.label}`,
      value: team.criterionAverages[criterion.key] ?? 0,
      valueLabel: fmt1(team.criterionAverages[criterion.key] ?? 0),
    }))
    doc.y += drawHBars(doc, MARGIN, doc.y, CONTENT_WIDTH * 0.72, rows, {
      max: criteriaMax,
      labelWidth: 150,
      rowHeight: 15,
      scaleNote:
        rubric.scoring === "points"
          ? "Mean of judges' raw scores per criterion, against that criterion's own maximum."
          : `Mean of judges' raw ${rubric.criteria[0]?.min ?? 1}–${rubric.criteria[0]?.max ?? 5} scores per criterion. Lowest = not shown.`,
    })
    doc.moveDown(0.8)
  }

  // Per-judge table. Column width shrinks to fit however many criteria the
  // rubric has - 42pt fits five (July) exactly; eight (Afretec) needs
  // narrower columns to leave room for the name, basis and total columns.
  const nameWidth = 104
  const basisWidth = 62
  const critWidth = Math.min(
    42,
    (CONTENT_WIDTH - nameWidth - basisWidth - 46) / rubric.criteria.length
  )
  const totalWidth = CONTENT_WIDTH - nameWidth - basisWidth - critWidth * rubric.criteria.length
  ensureSpace(doc, 30 + team.judgeScores.length * 15)
  let x = MARGIN
  const headTop = doc.y
  doc.font(SANS_BOLD).fontSize(6.5).fillColor(DIM)
  doc.text("JUDGE", x, headTop, { width: nameWidth - 6 })
  x += nameWidth
  doc.text("BASIS", x, headTop, { width: basisWidth - 6 })
  x += basisWidth
  // Compact numbered keys, not the criterion names - with up to eight
  // criteria the full labels wrapped and overlapped each other and the
  // first data row. "C1".."Cn" match the numbered bars above, in rubric
  // order, and always fit on one fixed-height line.
  rubric.criteria.forEach((_, i) => {
    doc.text(`C${i + 1}`, x, headTop, { width: critWidth - 4, lineBreak: false })
    x += critWidth
  })
  doc.text(`TOTAL /${denom}`, x, headTop, { width: totalWidth })
  doc.x = MARGIN
  doc.y = headTop + 11
  rule(doc, INK, 0.8)

  for (const score of team.judgeScores) {
    const top = doc.y
    let cx = MARGIN
    doc.font(SANS).fontSize(8).fillColor(INK).text(score.judgeName, cx, top, {
      width: nameWidth - 6,
      lineBreak: false,
      ellipsis: true,
    })
    cx += nameWidth
    doc
      .font(SANS)
      .fontSize(7.5)
      .fillColor(score.writeupOnly ? CLAY_DEEP : DIM)
      .text(score.writeupOnly ? "Writeup" : "Live demo", cx, top, { width: basisWidth - 6 })
    cx += basisWidth
    for (const criterion of rubric.criteria) {
      const value = score.criteria[criterion.key]
      doc
        .font(SANS)
        .fontSize(8)
        .fillColor(INK)
        .text(value === null ? "-" : String(value), cx, top, {
          width: critWidth - 4,
          lineBreak: false,
        })
      cx += critWidth
    }
    doc.font(SANS_BOLD).fontSize(8).fillColor(INK).text(fmt1(score.weightedTotal), cx, top, {
      width: totalWidth,
    })
    doc.x = MARGIN
    doc.y = top + 14
  }
  rule(doc)

  // Spread strip when more than one judge scored: the range, drawn honestly.
  if (team.judgeCount > 1 && team.scoreLow !== null && team.scoreHigh !== null) {
    ensureSpace(doc, 56)
    doc.moveDown(0.3)
    const spreadRows: DotRow[] = [
      {
        label: "Judge totals",
        sublabel: `spread ${fmt1(team.scoreHigh - team.scoreLow)}`,
        dots: team.judgeScores.map((s) => s.weightedTotal),
      },
    ]
    doc.y += drawDotRows(doc, MARGIN, doc.y, CONTENT_WIDTH * 0.72, spreadRows, {
      max: denom,
      labelWidth: 92,
    })
    doc.moveDown(0.4)
  }

  // Verbatim notes - the only judge words in the document.
  const withFeedback = team.judgeScores.filter((s) => s.feedback !== null)
  if (withFeedback.length > 0) {
    doc.moveDown(0.3)
    doc
      .font(SANS_BOLD)
      .fontSize(7)
      .fillColor(FAINT)
      .text("JUDGE NOTES · RECORDED DURING JUDGING, VERBATIM", MARGIN, doc.y, {
        characterSpacing: 1,
      })
    doc.moveDown(0.4)
    for (const score of withFeedback) {
      // Markdown-flattened, not restructured into bullets - these render as
      // one quoted line, and a judge's handwritten note is not a place to
      // grow a bulleted list.
      const body = markdownToPlainText(score.feedback ?? "")
      doc.font(SERIF_ITALIC).fontSize(9.5)
      ensureSpace(doc, 16 + doc.heightOfString(body, { width: CONTENT_WIDTH - 16, lineGap: 2 }))
      doc
        .font(SERIF_ITALIC)
        .fontSize(9.5)
        .fillColor(INK)
        .text(`“${body}”`, MARGIN, doc.y, { width: CONTENT_WIDTH - 16, lineGap: 2 })
      doc
        .font(SANS)
        .fontSize(7.5)
        .fillColor(DIM)
        .text(
          `· ${score.judgeName}` + (score.writeupOnly ? ", from the written submission" : ""),
          MARGIN,
          doc.y + 1
        )
      doc.moveDown(0.6)
    }
  }
}

/**
 * The approved community review, printed under the community's own name.
 * Distinct label and an explicit provenance line, so these words can never
 * be read as judge commentary - judge words render only in renderFeedback,
 * under the judge who wrote them.
 */
function renderCommunityReview(doc: Doc, team: ExportTeam): void {
  if (team.communityReview === null) return
  ensureSpace(doc, 34)
  // `kicker` is the redesign's section-label primitive; the reviews branch was
  // written against `sectionLabel`, which that rebuild replaced.
  kicker(doc, `Impact Lab review · ${REVIEW_SIGNATURE}`)
  drawProseBody(doc, team.communityReview, CONTENT_WIDTH)
  doc.moveDown(0.3)
  doc
    .font(SANS_ITALIC)
    .fontSize(7.5)
    .fillColor(FAINT)
    .text(REVIEW_PROVENANCE, MARGIN, doc.y + 4, { width: CONTENT_WIDTH, lineGap: 2 })
  doc.moveDown(0.8)
}

/**
 * An organiser-written commendation, labelled and set apart from the panel's
 * own scores and notes - it is an organiser's addition to the record, not a
 * judge's word, so it earns its own short label right under the placing it
 * follows.
 */
function renderCommendation(doc: Doc, team: ExportTeam): void {
  if (team.commendation === null) return
  doc.moveDown(0.3)
  ensureSpace(doc, 24)
  doc
    .font(SANS_BOLD)
    .fontSize(7)
    .fillColor(CLAY_DEEP)
    .text("JUDGES' COMMENDATION", MARGIN, doc.y, { characterSpacing: 1.1, width: CONTENT_WIDTH })
  doc.moveDown(0.2)
  drawProseBody(doc, team.commendation, CONTENT_WIDTH)
}

/**
 * One profile per team, each starting on a fresh page: identity, roster, the
 * written feedback, the submission verbatim, then judging.
 */
export function renderTeamProfile(
  doc: Doc,
  team: ExportTeam,
  analysis: TeamAnalysis | undefined,
  state: RenderState,
  rubric: ResultsExport["rubric"],
  mode: ResultsExport["announcementMode"]
): void {
  doc.addPage()
  doc.y = MARGIN + 8
  markSection(doc, state, team.projectDisplayName, 1)

  // Header: placing kicker left, honours chip right.
  const kickerTop = doc.y
  kicker(doc, placingKicker(team, mode))
  if (team.isChampion || team.isTrackWinner) {
    const afterKicker = doc.y
    const chip = team.isChampion ? "CHAMPION" : "TRACK WINNER"
    // widthOfString ignores characterSpacing - add it per character.
    const chipWidth =
      doc.font(SANS_BOLD).fontSize(7).widthOfString(chip) + chip.length * 0.8 + 16
    doc
      .roundedRect(MARGIN + CONTENT_WIDTH - chipWidth, kickerTop - 3, chipWidth, 14, 7)
      .fillColor(team.isChampion ? CLAY : OLIVE)
      .fill()
    doc
      .font(SANS_BOLD)
      .fontSize(7)
      .fillColor(PAPER)
      .text(chip, MARGIN + CONTENT_WIDTH - chipWidth + 8, kickerTop, {
        characterSpacing: 0.8,
        lineBreak: false,
      })
    // The chip is an overlay; put the flow back where the kicker left it.
    doc.x = MARGIN
    doc.y = afterKicker
  }

  doc
    .font(SERIF)
    .fontSize(21)
    .fillColor(INK)
    .text(team.projectDisplayName, MARGIN, doc.y, { width: CONTENT_WIDTH })
  doc
    .font(SANS)
    .fontSize(9)
    .fillColor(DIM)
    .text(team.teamName, MARGIN, doc.y + 2, { width: CONTENT_WIDTH })
  if (team.average !== null) {
    doc
      .font(SANS)
      .fontSize(8.5)
      .fillColor(DIM)
      .text(
        `Panel average ${fmt1(team.average)}/${totalOutOf(rubric)} across ${team.judgeCount} scorecard` +
          `${team.judgeCount === 1 ? "" : "s"}` +
          (team.judgeCount > 1 && team.scoreLow !== null && team.scoreHigh !== null
            ? ` (judges ranged ${fmt1(team.scoreLow)}–${fmt1(team.scoreHigh)})`
            : "") +
          ` · score rank #${team.scoreRank}`,
        MARGIN,
        doc.y + 2,
        { width: CONTENT_WIDTH }
      )
  }
  renderCommendation(doc, team)
  doc.moveDown(0.6)
  rule(doc, INK, 0.9)
  doc.moveDown(0.4)

  if (team.scoredFromWriteup) callout(doc, WRITEUP_NOTE)

  renderMembers(doc, team)
  // The community's approved review is the canonical written feedback, so it
  // wins wherever one exists; the generated analysis is the fallback for a
  // team not yet reviewed. Printing both would hand one team two different
  // write-ups of the same project, under two different signatures.
  if (team.communityReview !== null) renderCommunityReview(doc, team)
  else if (analysis) renderAnalysis(doc, analysis)
  renderSubmission(doc, team)
  renderJudging(doc, team, rubric)
}


// ─── Appendix ────────────────────────────────────────────────────────────────

export function renderAppendix(
  doc: Doc,
  data: ResultsExport,
  state: RenderState,
  branding: EventBranding
): void {
  sectionOpener(
    doc,
    "Appendix",
    "The rest of the room",
    "A complete record includes the teams that formed but did not submit, and the builders " +
      "who registered without landing on a frozen team."
  )
  markSection(doc, state, "Appendix: the rest of the room")

  const noSubmission = sortByTrailingNumber(
    data.teams.filter((t) => t.submission === null),
    (t) => t.teamName
  )
  if (noSubmission.length > 0) {
    kicker(doc, `Teams that formed but did not submit (${noSubmission.length})`, DIM)
    doc
      .font(SANS)
      .fontSize(8.5)
      .fillColor(DIM)
      .text(noSubmission.map((t) => t.teamName).join("  ·  "), MARGIN, doc.y, {
        width: CONTENT_WIDTH,
        lineGap: 2.5,
      })
    doc.moveDown(1)
  }

  // Most of a registration list never sets foot in the room - printing every
  // name here once claimed all of them "were part of the night too." Only
  // the people who actually checked in are named; everyone else is a count.
  const uncheckedInUnassigned = data.unassignedParticipants.filter((m) => m.checkedIn)
  const notCheckedInUnassigned = data.unassignedParticipants.filter((m) => !m.checkedIn)

  if (uncheckedInUnassigned.length > 0) {
    ensureSpace(doc, 60)
    kicker(doc, `Checked in but not on a frozen team (${uncheckedInUnassigned.length})`, DIM)
    doc
      .font(SANS)
      .fontSize(8.5)
      .fillColor(DIM)
      .text(
        uncheckedInUnassigned
          .map((m) => `${formatDisplayName(m.fullName)} · ${m.primaryRole}`)
          .join("  ·  "),
        MARGIN,
        doc.y,
        { width: CONTENT_WIDTH, lineGap: 2.5 }
      )
    doc.moveDown(0.4)
    doc
      .font(SANS_ITALIC)
      .fontSize(8)
      .fillColor(FAINT)
      .text("They were part of the night too.", MARGIN, doc.y, { width: CONTENT_WIDTH })
    doc.moveDown(1)
  }

  if (notCheckedInUnassigned.length > 0) {
    ensureSpace(doc, 24)
    doc
      .font(SANS)
      .fontSize(8.5)
      .fillColor(DIM)
      .text(
        `A further ${notCheckedInUnassigned.length} builder${notCheckedInUnassigned.length === 1 ? "" : "s"} ` +
          "registered but did not check in.",
        MARGIN,
        doc.y,
        { width: CONTENT_WIDTH, lineGap: 2.5 }
      )
    doc.moveDown(1)
  }

  ensureSpace(doc, 50)
  kicker(doc, "About this document", DIM)
  doc
    .font(SANS)
    .fontSize(8.5)
    .fillColor(DIM)
    .text(
      // Producer and host are the same for our own events and deliberately
      // different for someone else's - see REPORT_PRODUCER.
      `Produced by ${REPORT_PRODUCER} from the operational records of ` +
        (branding.host === REPORT_PRODUCER
          ? "the event."
          : `${branding.title}, hosted by ${branding.host}.`) +
        " Scores, submissions and judge notes are reproduced exactly as recorded; provenance " +
        "for every element is stated in “How this record was produced”. Contact details are " +
        "deliberately omitted.",
      MARGIN,
      doc.y,
      { width: CONTENT_WIDTH, lineGap: 2.5 }
    )
}
