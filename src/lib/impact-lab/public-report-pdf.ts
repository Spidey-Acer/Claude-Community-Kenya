/**
 * Public event report - the PDF.
 *
 * A redacted sibling of the organiser results record (`export-pdf.ts`), built
 * for anyone who follows a shared event link: the night, the winners, every
 * project, and nothing an organiser record keeps private. Same A4 geometry,
 * palette and built-in pdfkit fonts as the organiser PDF (`export-theme.ts`;
 * neither document loads an external font file or an image mark). Every field
 * this file reads comes off `PublicReportInput`, the explicit allowlist built
 * in `public-report-data.ts` - this module never touches Prisma and never
 * decides what is safe to print, only how to lay it out.
 */

import PDFDocument from "pdfkit"
import type {
  PublicReportHighlight,
  PublicReportInput,
  PublicReportProject,
} from "./public-report-data"
import {
  CLAY,
  CLAY_DEEP,
  DIM,
  FAINT,
  INK,
  PAPER,
  RULE,
  SANS,
  SANS_BOLD,
  SANS_ITALIC,
  SERIF,
  SERIF_ITALIC,
} from "./export-theme"

type Doc = PDFKit.PDFDocument

// ─── Geometry - matches export-pdf.ts's A4 page ──────────────────────────────

const MARGIN = 56
const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const FOOTER_Y = PAGE_HEIGHT - 40
const CONTENT_BOTTOM = FOOTER_Y - 18
const OPEN_QUOTE = "“"
const CLOSE_QUOTE = "”"

// ─── Small helpers, the same shapes export-pdf.ts uses ───────────────────────

/** Start a new page when fewer than `needed` points remain above the footer. */
function ensureSpace(doc: Doc, needed: number): void {
  if (doc.y + needed > CONTENT_BOTTOM) doc.addPage()
}

/** Small-caps kicker in clay - the label above every heading or block. */
function kicker(doc: Doc, text: string, color = CLAY_DEEP): void {
  doc
    .font(SANS_BOLD)
    .fontSize(7.5)
    .fillColor(color)
    .text(text.toUpperCase(), MARGIN, doc.y, { characterSpacing: 1.4, width: CONTENT_WIDTH })
  doc.moveDown(0.4)
}

function rule(doc: Doc, color = RULE, width = 0.6): void {
  doc
    .moveTo(MARGIN, doc.y)
    .lineTo(MARGIN + CONTENT_WIDTH, doc.y)
    .lineWidth(width)
    .strokeColor(color)
    .stroke()
  doc.moveDown(0.5)
}

/** A section opener: fresh page, kicker, serif display heading, lede. */
function sectionOpener(doc: Doc, label: string, heading: string, lede?: string): void {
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

/** A plain wrapped paragraph - the project descriptions and event copy are
 * already flattened to plain text (see `markdownToPlainText` in
 * `public-report-data.ts`), so nothing here re-parses markdown or bullets. */
function bodyText(doc: Doc, text: string, options: { fontSize?: number; color?: string; width?: number } = {}): void {
  const width = options.width ?? CONTENT_WIDTH
  doc.font(SANS).fontSize(options.fontSize ?? 9)
  ensureSpace(doc, doc.heightOfString(text, { width, lineGap: 2.5 }))
  doc.fillColor(options.color ?? INK).text(text, MARGIN, doc.y, { width, lineGap: 2.5 })
}

// ─── Cover ───────────────────────────────────────────────────────────────────

function renderCover(doc: Doc, input: PublicReportInput): void {
  doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT).fillColor(PAPER).fill()
  doc.rect(0, 0, PAGE_WIDTH, 10).fillColor(CLAY).fill()

  doc
    .font(SANS_BOLD)
    .fontSize(8.5)
    .fillColor(INK)
    .text(input.event.host.toUpperCase(), MARGIN, 64, { characterSpacing: 2.2, width: CONTENT_WIDTH })

  doc.y = 190
  kicker(doc, "Event report", CLAY_DEEP)
  doc.font(SERIF).fontSize(36).fillColor(INK).text(input.event.name, MARGIN, doc.y, {
    width: CONTENT_WIDTH,
  })
  doc.moveDown(0.5)
  doc
    .font(SANS)
    .fontSize(11)
    .fillColor(DIM)
    .text(`${input.event.dates} · ${input.event.location}`, MARGIN, doc.y, { width: CONTENT_WIDTH })

  doc.y += 30
  rule(doc, INK, 1)
  doc.y += 12
  doc
    .font(SANS_BOLD)
    .fontSize(10)
    .fillColor(INK)
    .text(input.event.host, MARGIN, doc.y, { width: CONTENT_WIDTH })

  doc.page.margins.bottom = 0
  doc
    .font(SANS)
    .fontSize(7.5)
    .fillColor(FAINT)
    .text(`Published by ${input.event.host}`, MARGIN, FOOTER_Y - 14, {
      width: CONTENT_WIDTH,
      lineBreak: false,
    })
  doc.page.margins.bottom = 60
}

// ─── The night ────────────────────────────────────────────────────────────────

function renderTheNight(doc: Doc, input: PublicReportInput): void {
  sectionOpener(doc, "The night", "How the night ran")

  const paragraphs = [input.event.formatNote, input.event.groundRules].filter(
    (t): t is string => Boolean(t && t.trim() !== "")
  )
  for (const p of paragraphs) {
    bodyText(doc, p, { fontSize: 9.5 })
    doc.moveDown(0.9)
  }

  if (input.tracks.length > 0) {
    ensureSpace(doc, 30)
    kicker(doc, "The tracks", DIM)
    doc.moveDown(0.2)
    for (const t of input.tracks) {
      ensureSpace(doc, 30)
      doc.font(SANS_BOLD).fontSize(10).fillColor(INK).text(t.label, MARGIN, doc.y, {
        width: CONTENT_WIDTH,
      })
      if (t.description) {
        doc.moveDown(0.15)
        doc.font(SANS).fontSize(9).fillColor(DIM).text(t.description, MARGIN, doc.y, {
          width: CONTENT_WIDTH,
          lineGap: 2,
        })
      }
      doc.moveDown(0.6)
    }
  }
}

// ─── The winners ─────────────────────────────────────────────────────────────

function renderHighlight(doc: Doc, highlight: PublicReportHighlight): void {
  ensureSpace(doc, 60)
  doc
    .font(SANS_BOLD)
    .fontSize(7.5)
    .fillColor(CLAY_DEEP)
    .text(highlight.placingLine.toUpperCase(), MARGIN, doc.y, { characterSpacing: 1.2 })
  doc.font(SERIF).fontSize(15).fillColor(INK).text(highlight.projectName, MARGIN, doc.y, {
    width: CONTENT_WIDTH,
  })
  doc.moveDown(0.25)
  if (highlight.pitch) {
    doc
      .font(SERIF_ITALIC)
      .fontSize(10)
      .fillColor(DIM)
      .text(`${OPEN_QUOTE}${highlight.pitch}${CLOSE_QUOTE}`, MARGIN, doc.y, {
        width: CONTENT_WIDTH * 0.9,
        lineGap: 2.5,
      })
    doc.moveDown(0.3)
  }
  if (highlight.commendation) {
    doc
      .font(SANS_ITALIC)
      .fontSize(8.5)
      .fillColor(CLAY_DEEP)
      .text(`Judges' commendation: ${highlight.commendation}`, MARGIN, doc.y, {
        width: CONTENT_WIDTH,
        lineGap: 2,
      })
    doc.moveDown(0.3)
  }
  doc.moveDown(0.3)
  rule(doc)
}

function renderWinners(doc: Doc, input: PublicReportInput): void {
  sectionOpener(doc, "Results", "The winners")

  if (input.winners.podium.length > 0) {
    kicker(doc, "Overall")
    doc.moveDown(0.1)
    for (const w of input.winners.podium) renderHighlight(doc, w)
    doc.moveDown(0.4)
  }
  if (input.winners.trackWinners.length > 0) {
    kicker(doc, "Track winners")
    doc.moveDown(0.1)
    for (const w of input.winners.trackWinners) renderHighlight(doc, w)
  }
}

// ─── Every project ─────────────────────────────────────────────────────────

function renderProjectEntry(doc: Doc, project: PublicReportProject): void {
  ensureSpace(doc, 100)
  const kickerTop = doc.y
  kicker(doc, project.track, DIM)

  if (project.honour) {
    const afterKicker = doc.y
    const chip = project.honour.toUpperCase()
    const chipWidth = doc.font(SANS_BOLD).fontSize(7).widthOfString(chip) + chip.length * 0.8 + 16
    doc
      .roundedRect(MARGIN + CONTENT_WIDTH - chipWidth, kickerTop - 3, chipWidth, 14, 7)
      .fillColor(CLAY)
      .fill()
    doc
      .font(SANS_BOLD)
      .fontSize(7)
      .fillColor(PAPER)
      .text(chip, MARGIN + CONTENT_WIDTH - chipWidth + 8, kickerTop, {
        characterSpacing: 0.8,
        lineBreak: false,
      })
    doc.x = MARGIN
    doc.y = afterKicker
  }

  doc.font(SERIF).fontSize(16).fillColor(INK).text(project.displayName, MARGIN, doc.y, {
    width: CONTENT_WIDTH,
  })
  if (project.members.length > 0) {
    doc.moveDown(0.1)
    doc
      .font(SANS)
      .fontSize(8.5)
      .fillColor(DIM)
      .text(project.members.join(" · "), MARGIN, doc.y, { width: CONTENT_WIDTH })
  }
  doc.moveDown(0.4)

  if (project.pitch) {
    ensureSpace(doc, 30)
    doc
      .font(SERIF_ITALIC)
      .fontSize(10)
      .fillColor(INK)
      .text(`${OPEN_QUOTE}${project.pitch}${CLOSE_QUOTE}`, MARGIN, doc.y, {
        width: CONTENT_WIDTH * 0.92,
        lineGap: 2.5,
      })
    doc.moveDown(0.5)
  }

  if (project.description) {
    bodyText(doc, project.description, { fontSize: 9 })
    doc.moveDown(0.6)
  }

  if (project.review) {
    ensureSpace(doc, 40)
    kicker(doc, `Impact Lab review · ${project.review.byline}`)
    bodyText(doc, project.review.text, { fontSize: 9 })
    doc.moveDown(0.25)
    doc
      .font(SANS_ITALIC)
      .fontSize(7.5)
      .fillColor(FAINT)
      .text(project.review.provenance, MARGIN, doc.y, { width: CONTENT_WIDTH, lineGap: 2 })
    doc.moveDown(0.5)
  }

  if (project.links.length > 0) {
    ensureSpace(doc, 18 + project.links.length * 12)
    doc.font(SANS_BOLD).fontSize(7).fillColor(FAINT).text("LINKS", MARGIN, doc.y, {
      characterSpacing: 1.1,
    })
    doc.moveDown(0.3)
    for (const link of project.links) {
      doc.font(SANS_BOLD).fontSize(8.5).fillColor(INK).text(`${link.label}  `, MARGIN, doc.y, {
        continued: true,
      })
      doc.font(SANS).fillColor(CLAY_DEEP).text(link.url, { link: link.url, underline: false })
    }
    doc.moveDown(0.4)
  }

  doc.moveDown(0.4)
  rule(doc)
  doc.moveDown(0.3)
}

function renderProjects(doc: Doc, input: PublicReportInput): void {
  sectionOpener(
    doc,
    "Every project",
    "Every project from the night",
    "In the order they were announced, then alphabetically."
  )
  for (const project of input.projects) renderProjectEntry(doc, project)
}

// ─── Closing ─────────────────────────────────────────────────────────────────

function renderClosing(doc: Doc, input: PublicReportInput): void {
  doc.addPage()
  doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT).fillColor(PAPER).fill()
  doc.rect(0, 0, PAGE_WIDTH, 10).fillColor(CLAY).fill()

  doc.y = PAGE_HEIGHT / 2 - 60
  doc.font(SERIF).fontSize(28).fillColor(INK).text("Claude Community Kenya", MARGIN, doc.y, {
    width: CONTENT_WIDTH,
    align: "center",
  })
  doc.moveDown(0.6)
  doc
    .font(SANS)
    .fontSize(10)
    .fillColor(CLAY_DEEP)
    .text(input.closing.siteUrl, MARGIN, doc.y, {
      width: CONTENT_WIDTH,
      align: "center",
      link: input.closing.siteUrl,
      underline: false,
    })
  if (input.closing.lumaUrl) {
    doc.moveDown(0.5)
    doc
      .font(SANS)
      .fontSize(9)
      .fillColor(DIM)
      .text(`Upcoming events: ${input.closing.lumaUrl}`, MARGIN, doc.y, {
        width: CONTENT_WIDTH,
        align: "center",
        link: input.closing.lumaUrl,
        underline: false,
      })
  }
}

// ─── Page furniture (footer only - no contents page, no TOC) ─────────────────

function renderFurniture(doc: Doc, input: PublicReportInput): void {
  const range = doc.bufferedPageRange()
  // Page 0 is the cover, which carries its own footer line - skip it here,
  // same as export-pdf.ts's renderFurniture.
  for (let i = range.start + 1; i < range.start + range.count; i++) {
    doc.switchToPage(i)
    const printed = i + 1
    // Writing inside the margins would trigger pdfkit's automatic page add -
    // the same gotcha export-pdf.ts's renderFurniture dodges.
    doc.page.margins.bottom = 0
    doc.page.margins.top = 0

    doc.font(SANS).fontSize(7.5).fillColor(FAINT).text(input.event.name, MARGIN, FOOTER_Y, {
      width: CONTENT_WIDTH / 2,
      lineBreak: false,
    })
    doc.text(`Page ${printed} of ${range.count}`, MARGIN + CONTENT_WIDTH / 2, FOOTER_Y, {
      width: CONTENT_WIDTH / 2,
      align: "right",
      lineBreak: false,
    })

    doc.page.margins.bottom = 60
    doc.page.margins.top = MARGIN
  }
}

// ─── Entry point ─────────────────────────────────────────────────────────────

/** Build the complete public event report and resolve with a Node buffer to stream. */
export async function buildPublicReportPdf(input: PublicReportInput): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: MARGIN, bottom: 60, left: MARGIN, right: MARGIN },
      bufferPages: true,
      info: {
        Title: `${input.event.name}: event report`,
        Author: input.event.host,
        Subject: `Public event report, ${input.event.dates}, ${input.event.location}`,
      },
    })
    const chunks: Buffer[] = []
    doc.on("data", (chunk: Buffer) => chunks.push(chunk))
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)

    renderCover(doc, input)
    renderTheNight(doc, input)
    if (input.winners.podium.length > 0 || input.winners.trackWinners.length > 0) {
      renderWinners(doc, input)
    }
    if (input.projects.length > 0) renderProjects(doc, input)
    renderClosing(doc, input)
    renderFurniture(doc, input)

    doc.end()
  })
}
