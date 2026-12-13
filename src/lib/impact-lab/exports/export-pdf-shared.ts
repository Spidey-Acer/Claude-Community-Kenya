/**
 * Shared constants, types and helpers for the PDF renderer.
 *
 * Every sub-file (cover, sections, profiles, furniture) imports from here
 * rather than from export-pdf.ts, breaking the circular dependency that
 * would otherwise form when export-pdf.ts imports the sub-files back.
 */

import {
  parseProseLines,
  type ExportTeam,
  type ProseLine,
  type ResultsExport,
} from "./export-data"
import {
  CALLOUT_BG,
  CLAY,
  CLAY_DEEP,
  DIM,
  FAINT,
  INK,
  RULE,
  SANS,
  SANS_BOLD,
  SERIF,
} from "./export-theme"

// ─── Geometry ────────────────────────────────────────────────────────────────

export const MARGIN = 56
export const PAGE_WIDTH = 595.28
export const PAGE_HEIGHT = 841.89
export const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
export const FOOTER_Y = PAGE_HEIGHT - 40
export const CONTENT_BOTTOM = FOOTER_Y - 18
export const HEADER_Y = 26

export const WRITEUP_NOTE =
  "Scored from the written submission: no judge reached this table during live demos. " +
  "The team submitted on time; this is a note on how the score was produced, not on the team."

export type Doc = PDFKit.PDFDocument

// ─── Document state (contents + running headers) ─────────────────────────────

export interface TocEntry {
  title: string
  /** Printed page number (1-based). */
  page: number
  /** 0 = section, 1 = team profile within the profiles section. */
  level: number
}

export interface RenderState {
  toc: TocEntry[]
  /** Page the contents will be written onto, reserved early. */
  tocPageIndex: number
}

/** Printed number of the page currently being written. */
function currentPage(doc: Doc): number {
  return doc.bufferedPageRange().count
}

export function markSection(doc: Doc, state: RenderState, title: string, level = 0): void {
  state.toc.push({ title, page: currentPage(doc), level })
}

// ─── Small helpers ───────────────────────────────────────────────────────────

/** Start a new page when fewer than `needed` points remain above the footer. */
export function ensureSpace(doc: Doc, needed: number): void {
  if (doc.y + needed > CONTENT_BOTTOM) doc.addPage()
}

/** Small-caps kicker in clay - the label above every heading. */
export function kicker(doc: Doc, text: string, color = CLAY_DEEP): void {
  doc
    .font(SANS_BOLD)
    .fontSize(7.5)
    .fillColor(color)
    .text(text.toUpperCase(), MARGIN, doc.y, { characterSpacing: 1.4, width: CONTENT_WIDTH })
  doc.moveDown(0.4)
}

/** A section opener: fresh page, kicker, serif display heading, lede. */
export function sectionOpener(doc: Doc, label: string, heading: string, lede?: string): void {
  doc.addPage()
  doc.y = MARGIN + 8
  kicker(doc, label)
  doc.font(SERIF).fontSize(24).fillColor(INK).text(heading, { width: CONTENT_WIDTH })
  if (lede) {
    doc.moveDown(0.4)
    doc.font(SANS).fontSize(9.5).fillColor(DIM).text(lede, { width: CONTENT_WIDTH * 0.86, lineGap: 3 })
  }
  doc.moveDown(0.7)
  rule(doc, INK, 1)
  doc.moveDown(0.9)
}

export function rule(doc: Doc, color = RULE, width = 0.6): void {
  doc
    .moveTo(MARGIN, doc.y)
    .lineTo(MARGIN + CONTENT_WIDTH, doc.y)
    .lineWidth(width)
    .strokeColor(color)
    .stroke()
  doc.moveDown(0.5)
}

/** A run of consecutive `ProseLine`s of the same kind, ready to draw. */
interface ProseGroup {
  type: "paragraph" | "bullet"
  /** A paragraph group's lines joined by "\n" (preserving blank-line breaks); a bullet group holds one item. */
  text: string
}

function groupProseLines(lines: ProseLine[]): ProseGroup[] {
  const groups: ProseGroup[] = []
  for (const line of lines) {
    if (line.type === "bullet") {
      groups.push({ type: "bullet", text: line.text })
      continue
    }
    const last = groups[groups.length - 1]
    if (last && last.type === "paragraph") last.text += `\n${line.text}`
    else groups.push({ type: "paragraph", text: line.text })
  }
  return groups
}

const BULLET_INDENT = 14

export function drawProseBody(doc: Doc, text: string, width: number = CONTENT_WIDTH): void {
  for (const group of groupProseLines(parseProseLines(text))) {
    doc.font(SANS).fontSize(9)
    if (group.type === "bullet") {
      const bulletWidth = width - BULLET_INDENT
      ensureSpace(doc, doc.heightOfString(group.text, { width: bulletWidth, lineGap: 2.5 }) + 4)
      const top = doc.y
      doc.font(SANS_BOLD).fillColor(INK).text("•", MARGIN, top, {
        width: BULLET_INDENT,
        lineBreak: false,
      })
      doc.font(SANS).fillColor(INK).text(group.text, MARGIN + BULLET_INDENT, top, {
        width: bulletWidth,
        lineGap: 2.5,
      })
      doc.x = MARGIN
      doc.moveDown(0.15)
    } else {
      ensureSpace(doc, doc.heightOfString(group.text, { width, lineGap: 2.5 }))
      doc.fillColor(INK).text(group.text, MARGIN, doc.y, { width, lineGap: 2.5 })
    }
  }
}

export function paragraph(doc: Doc, label: string, text: string): void {
  const body = text.trim() || "not provided"
  ensureSpace(doc, 24)
  doc
    .font(SANS_BOLD)
    .fontSize(7)
    .fillColor(FAINT)
    .text(label.toUpperCase(), MARGIN, doc.y, { characterSpacing: 1.1, width: CONTENT_WIDTH })
  doc.moveDown(0.25)
  drawProseBody(doc, body, CONTENT_WIDTH)
  doc.moveDown(0.85)
}

/** A filled callout box. Returns nothing; advances doc.y past the box. */
export function callout(doc: Doc, body: string, options: { fill?: string; ink?: string } = {}): void {
  const width = CONTENT_WIDTH - 28
  doc.font(SANS).fontSize(8.5)
  const h = doc.heightOfString(body, { width, lineGap: 2.5 }) + 18
  ensureSpace(doc, h + 6)
  const top = doc.y
  doc.roundedRect(MARGIN, top, CONTENT_WIDTH, h, 3).fillColor(options.fill ?? CALLOUT_BG).fill()
  doc.rect(MARGIN, top, 2.5, h).fillColor(CLAY).fill()
  doc
    .font(SANS)
    .fontSize(8.5)
    .fillColor(options.ink ?? DIM)
    .text(body, MARGIN + 14, top + 9, { width, lineGap: 2.5 })
  doc.x = MARGIN
  doc.y = top + h + 12
}

export function placingKicker(team: ExportTeam, mode: ResultsExport["announcementMode"]): string {
  if (mode === "champion") {
    if (team.isChampion) return "Champion · announced by the judging panel"
    if (team.isTrackWinner) return "Track winner · announced by the judging panel"
    return team.average !== null ? `Score rank #${team.scoreRank}` : "Not scored"
  }
  if (team.finalRank !== null) {
    const basis =
      team.finalRankBasis === "announced"
        ? "announced by the judging panel"
        : team.finalRankBasis === "submission"
          ? "score order · writeup-scored"
          : "score order"
    return `Final placing #${team.finalRank} · ${basis}`
  }
  return team.average !== null ? `Score rank #${team.scoreRank} · unpublished` : "Not scored"
}

export const fmt1 = (value: number): string => value.toFixed(1)

/**
 * The check-in figure to print: an organiser's recorded count (e.g. from
 * Luma) when one disagrees with the system's own, else the system's count.
 * Shared by the cover tile and the event-in-numbers funnel line so the two
 * never print different numbers for the same fact.
 *
 * Exported so `export-pdf.test.ts` can hold the "159 BUILDERS" regression
 * shut directly: the cover printed everyone who ever registered to a room
 * where only a fraction checked in, because the tile once read
 * `participantsRegistered` instead of this. `renderCover` must keep calling
 * this function for its first tile rather than reading a summary field
 * directly, or that bug is back.
 */
export function checkedInCount(data: ResultsExport): number {
  return data.summary.participantsCheckedInRecorded ?? data.summary.participantsCheckedIn
}

/**
 * Reports how far through *this* render pass the document is: a fraction
 * from 0 to 1, never a global percentage.
 */
export type PdfRenderProgress = (label: string, fraction: number) => void
