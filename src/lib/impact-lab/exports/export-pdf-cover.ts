import {
  checkedInIsRecorded,
  type ResultsExport,
} from "./export-data"
import { type EventBranding } from "../events/event-branding"
import { drawStatTiles } from "./export-pdf-charts"
import {
  CLAY,
  CLAY_DEEP,
  DIM,
  FAINT,
  INK,
  PAPER,
  SANS,
  SANS_BOLD,
  SERIF,
  SERIF_ITALIC,
} from "./export-theme"
import {
  type Doc,
  type RenderState,
  MARGIN,
  PAGE_WIDTH,
  PAGE_HEIGHT,
  CONTENT_WIDTH,
  CONTENT_BOTTOM,
  FOOTER_Y,
  checkedInCount,
  kicker,
  rule,
} from "./export-pdf-shared"

export function renderCover(doc: Doc, data: ResultsExport, branding: EventBranding): void {
  doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT).fillColor(PAPER).fill()
  doc.rect(0, 0, PAGE_WIDTH, 10).fillColor(CLAY).fill()

  doc
    .font(SANS_BOLD)
    .fontSize(8.5)
    .fillColor(INK)
    .text(branding.host.toUpperCase(), MARGIN, 64, { characterSpacing: 2.2, width: CONTENT_WIDTH })
  doc
    .font(SANS)
    .fontSize(8.5)
    .fillColor(FAINT)
    .text(data.cohort, MARGIN, 64, { width: CONTENT_WIDTH, align: "right" })

  doc.y = 168
  kicker(doc, "Hackathon results: the complete record", CLAY_DEEP)
  doc.font(SERIF).fontSize(44).fillColor(INK).text(branding.titleLead, MARGIN, doc.y, {
    width: CONTENT_WIDTH,
  })
  doc.font(SERIF).fontSize(44).fillColor(CLAY).text(branding.titleAccent, MARGIN, doc.y - 6, {
    width: CONTENT_WIDTH,
  })
  doc.moveDown(0.5)
  doc
    .font(SANS)
    .fontSize(11)
    .fillColor(DIM)
    .text(`${branding.dates} · ${branding.location}`, MARGIN, doc.y, { width: CONTENT_WIDTH })
  doc.moveDown(0.3)
  doc
    .font(SERIF_ITALIC)
    .fontSize(10.5)
    .fillColor(DIM)
    .text(branding.formatNote, MARGIN, doc.y, { width: CONTENT_WIDTH * 0.8, lineGap: 2.5 })

  doc.y += 30
  rule(doc, INK, 1)
  doc.y += 12

  const s = data.summary
  const plural = (n: number, word: string): string => `${word}${n === 1 ? "" : "s"}`
  const checkedIn = checkedInCount(data)
  const checkedInRecorded = checkedInIsRecorded(data.summary)
  drawStatTiles(
    doc,
    MARGIN,
    doc.y,
    CONTENT_WIDTH,
    [
      {
        value: String(checkedIn),
        label: checkedInRecorded
          ? checkedIn === 1
            ? "Builder checked in"
            : "Builders checked in"
          : "Checked in on site",
      },
      { value: String(s.teamsFormed), label: `${plural(s.teamsFormed, "Team")} formed` },
      { value: String(s.teamsSubmitted), label: `${plural(s.teamsSubmitted, "Project")} submitted` },
      { value: String(s.judges), label: plural(s.judges, "Judge") },
      { value: String(s.scorecards), label: plural(s.scorecards, "Scorecard") },
      { value: String(s.tracks), label: plural(s.tracks, "Track") },
    ],
    3
  )
  doc.y += 2 * 58 + 12
  rule(doc, INK, 1)

  if (data.announcementMode === "tracks") {
    const trackWinners = data.trackWinners.filter((w) => w.basis === "announced")
    if (trackWinners.length > 0) {
      doc.y += 14
      kicker(doc, "Track winners, as announced", CLAY_DEEP)
      for (const w of trackWinners) {
        doc
          .font(SERIF)
          .fontSize(13)
          .fillColor(INK)
          .text(`${w.projectName} · ${w.teamName}`, MARGIN, doc.y, { width: CONTENT_WIDTH })
      }
    }
  } else {
    const champion = data.announced.find((w) => w.rank === 1)
    if (champion) {
      doc.y += 14
      kicker(doc, "Champion, as announced", CLAY_DEEP)
      doc
        .font(SERIF)
        .fontSize(17)
        .fillColor(INK)
        .text(`${champion.projectName} · ${champion.teamName}`, MARGIN, doc.y, {
          width: CONTENT_WIDTH,
        })
    }
  }

  doc.page.margins.bottom = 0
  doc
    .font(SANS)
    .fontSize(7.5)
    .fillColor(FAINT)
    .text(
      `Generated ${data.generatedAt.toISOString().slice(0, 10)}` +
        (data.published && data.publishedAt
          ? ` · Results published ${data.publishedAt.slice(0, 10)}`
          : " · Results not yet published") +
        ` · Hosted by ${branding.host}`,
      MARGIN,
      FOOTER_Y - 14,
      { width: CONTENT_WIDTH, lineBreak: false }
    )
  doc.page.margins.bottom = 60
}

export function reserveContentsPage(doc: Doc, state: RenderState): void {
  doc.addPage()
  state.tocPageIndex = doc.bufferedPageRange().count - 1
}

export function renderContents(doc: Doc, state: RenderState): void {
  doc.switchToPage(state.tocPageIndex)
  doc.y = MARGIN + 8
  kicker(doc, "Contents")
  doc.font(SERIF).fontSize(24).fillColor(INK).text("What is in this record", MARGIN, doc.y, {
    width: CONTENT_WIDTH,
  })
  doc.moveDown(0.7)
  rule(doc, INK, 1)
  doc.moveDown(0.6)

  const sections = state.toc.filter((e) => e.level === 0)
  const teams = state.toc.filter((e) => e.level === 1)

  let y = doc.y
  for (const entry of sections) {
    doc.font(SANS_BOLD).fontSize(9.5).fillColor(INK).text(entry.title, MARGIN, y, {
      width: CONTENT_WIDTH - 40,
      lineBreak: false,
    })
    doc
      .font(SANS)
      .fontSize(9.5)
      .fillColor(DIM)
      .text(String(entry.page), MARGIN, y, { width: CONTENT_WIDTH, align: "right", lineBreak: false })
    y += 17
  }

  if (teams.length > 0) {
    y += 8
    doc
      .font(SANS_BOLD)
      .fontSize(7)
      .fillColor(FAINT)
      .text("TEAM PROFILES", MARGIN, y, { characterSpacing: 1.2 })
    y += 14

    const colWidth = (CONTENT_WIDTH - 24) / 2
    const perColumn = Math.ceil(teams.length / 2)
    teams.forEach((entry, i) => {
      const col = Math.floor(i / perColumn)
      const x = MARGIN + col * (colWidth + 24)
      const ey = y + (i % perColumn) * 13.5
      if (ey > CONTENT_BOTTOM - 10) return
      doc.font(SANS).fontSize(8).fillColor(INK).text(entry.title, x, ey, {
        width: colWidth - 26,
        lineBreak: false,
        ellipsis: true,
      })
      doc
        .font(SANS)
        .fontSize(8)
        .fillColor(FAINT)
        .text(String(entry.page), x, ey, { width: colWidth, align: "right", lineBreak: false })
    })
  }
}
