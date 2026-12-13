import { type EventBranding } from "../events/event-branding"
import { FAINT, RULE, SANS } from "./export-theme"
import {
  type Doc,
  type RenderState,
  MARGIN,
  CONTENT_WIDTH,
  HEADER_Y,
  FOOTER_Y,
} from "./export-pdf-shared"

export function renderFurniture(doc: Doc, state: RenderState, branding: EventBranding): void {
  const range = doc.bufferedPageRange()
  const sections = state.toc.filter((e) => e.level === 0)
  for (let i = range.start + 1; i < range.start + range.count; i++) {
    doc.switchToPage(i)
    const printed = i + 1
    doc.page.margins.bottom = 0
    doc.page.margins.top = 0

    const section = [...sections].reverse().find((e) => e.page <= printed)
    const isContents = i === state.tocPageIndex
    doc
      .font(SANS)
      .fontSize(6.5)
      .fillColor(FAINT)
      .text(
        (isContents ? "Contents" : (section?.title ?? "")).toUpperCase(),
        MARGIN,
        HEADER_Y,
        { characterSpacing: 1, width: CONTENT_WIDTH / 2, lineBreak: false }
      )
    doc.text(`${branding.title} · ${branding.dates}`.toUpperCase(), MARGIN + CONTENT_WIDTH / 2, HEADER_Y, {
      characterSpacing: 1,
      width: CONTENT_WIDTH / 2,
      align: "right",
      lineBreak: false,
    })
    doc
      .moveTo(MARGIN, HEADER_Y + 11)
      .lineTo(MARGIN + CONTENT_WIDTH, HEADER_Y + 11)
      .lineWidth(0.4)
      .strokeColor(RULE)
      .stroke()

    doc
      .font(SANS)
      .fontSize(7.5)
      .fillColor(FAINT)
      .text(`${branding.host} · hackathon results`, MARGIN, FOOTER_Y, {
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
