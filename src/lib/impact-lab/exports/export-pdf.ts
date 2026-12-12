/**
 * Impact Lab results export - the PDF.
 *
 * The artefact that leaves the building: the permanent record of Kenya's
 * first Claude hackathon, built to be read by Anthropic. A4, print-first,
 * greyscale-safe. Server-only (pdfkit, streamed to a buffer - nothing
 * touches disk).
 *
 * Shared constants, types and drawing helpers live in export-pdf-shared.ts
 * and are re-exported here so the barrel (index.ts) and tests keep working.
 * Section renderers live in export-pdf-{cover,sections,profiles,furniture}.ts.
 */

import PDFDocument from "pdfkit"
import { type ResultsExport } from "./export-data"
import { brandingForCohort } from "../events/event-branding"
import type { TeamAnalysis } from "./export-analysis"

import { renderCover, reserveContentsPage, renderContents } from "./export-pdf-cover"
import { renderMethodology, renderEventInNumbers, renderWinners, renderRanking } from "./export-pdf-sections"
import { renderTeamProfile, renderAppendix } from "./export-pdf-profiles"
import { renderFurniture } from "./export-pdf-furniture"

// Re-export everything from the shared module so existing imports from
// "./export-pdf" (barrel, tests) keep working without changes.
export {
  MARGIN,
  PAGE_WIDTH,
  PAGE_HEIGHT,
  CONTENT_WIDTH,
  FOOTER_Y,
  CONTENT_BOTTOM,
  HEADER_Y,
  WRITEUP_NOTE,
  type Doc,
  type TocEntry,
  type RenderState,
  markSection,
  ensureSpace,
  kicker,
  sectionOpener,
  rule,
  drawProseBody,
  paragraph,
  callout,
  placingKicker,
  fmt1,
  checkedInCount,
  type PdfRenderProgress,
} from "./export-pdf-shared"

import { type RenderState, MARGIN } from "./export-pdf-shared"

// ─── Entry point ─────────────────────────────────────────────────────────────

/**
 * Build the complete PDF and resolve with a Node buffer to stream. Analyses
 * are optional by construction: a missing entry means that team's analysis
 * section is simply absent (see export-analysis's fail-soft rule).
 */
export async function buildResultsPdf(
  data: ResultsExport,
  analyses: ReadonlyMap<string, TeamAnalysis> = new Map(),
  onProgress?: (label: string, fraction: number) => void
): Promise<Buffer> {
  const branding = await brandingForCohort(data.cohort)
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: MARGIN, bottom: 60, left: MARGIN, right: MARGIN },
    bufferPages: true,
    info: {
      Title: `${branding.title}: Results`,
      Author: branding.host,
      Subject: `Hackathon results, ${branding.dates}, ${branding.location}`,
    },
  })
  const chunks: Buffer[] = []
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk))
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)
  })

  const tick = (): Promise<void> => new Promise((resolve) => setImmediate(resolve))

  try {
    const state: RenderState = { toc: [], tocPageIndex: 1 }

    renderCover(doc, data, branding)
    onProgress?.("Rendering the cover", 0.03)
    await tick()

    reserveContentsPage(doc, state)
    renderMethodology(doc, data, state)
    onProgress?.("Rendering how this record was produced", 0.14)
    await tick()

    renderEventInNumbers(doc, data, state)
    onProgress?.("Rendering the event in numbers", 0.28)
    await tick()

    renderWinners(doc, data, state)
    renderRanking(doc, data, state)
    onProgress?.("Rendering winners and the full ranking", 0.42)
    await tick()

    const profiled = data.teams.filter((t) => t.submission !== null)
    if (profiled.length > 0) {
      const first = profiled[0]
      renderTeamProfile(doc, first, analyses.get(first.teamId), state, data.rubric, data.announcementMode)
      state.toc.splice(state.toc.length - 1, 0, {
        title: "Team profiles",
        page: state.toc[state.toc.length - 1].page,
        level: 0,
      })
      let done = 1
      onProgress?.(`Rendering team profiles (${done}/${profiled.length})`, 0.42 + (0.5 * done) / profiled.length)
      await tick()
      for (const team of profiled.slice(1)) {
        renderTeamProfile(doc, team, analyses.get(team.teamId), state, data.rubric, data.announcementMode)
        done += 1
        onProgress?.(`Rendering team profiles (${done}/${profiled.length})`, 0.42 + (0.5 * done) / profiled.length)
        await tick()
      }
    }
    renderAppendix(doc, data, state, branding)

    renderContents(doc, state)
    renderFurniture(doc, state, branding)
    onProgress?.("Finalising the document", 0.98)

    doc.end()
  } catch (error) {
    doc.destroy()
    throw error
  }

  return finished
}
