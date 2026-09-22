/**
 * Smoke coverage for the public report PDF: given a small, valid
 * `PublicReportInput`, `buildPublicReportPdf` must resolve with a real PDF
 * buffer. Also writes the fixture PDF to the scratchpad so it can be
 * eyeballed - see the file path in the `it` below.
 */

import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { describe, expect, it } from "vitest"
import { buildPublicReportPdf } from "../public-report-pdf"
import type { PublicReportInput } from "../public-report-data"

const FIXTURE: PublicReportInput = {
  event: {
    name: "Impact Lab: AI Mashinani",
    dates: "25-26 July 2026",
    location: "Nairobi, Kenya",
    host: "Claude Community Kenya",
    formatNote:
      "An overnight build: teams formed in the evening, built through the night, and judging ran into the morning.",
    groundRules: "Be kind. Ship something real. Respect the venue.",
  },
  tracks: [
    { label: "Kazi", description: "Work and jobs." },
    { label: "Elimu", description: "Learning and schools." },
  ],
  winners: {
    podium: [
      {
        placingLine: "Champion",
        projectName: "Gleam",
        pitch: "A farmer-facing price tracker that texts you when maize is worth selling.",
        commendation: "Shipped a working offline mode nobody asked for.",
      },
    ],
    trackWinners: [
      {
        placingLine: "Kazi winner",
        projectName: "Gleam",
        pitch: "A farmer-facing price tracker that texts you when maize is worth selling.",
        commendation: null,
      },
      {
        placingLine: "Elimu winner",
        projectName: "Kilimo",
        pitch: "A revision app for CBC learners built around past papers.",
        commendation: null,
      },
    ],
  },
  projects: [
    {
      displayName: "Gleam",
      track: "Kazi",
      honour: "Champion",
      members: ["Wanjiru K.", "Otieno M."],
      pitch: "A farmer-facing price tracker that texts you when maize is worth selling.",
      description: "Gleam pulls market prices and pushes a daily SMS to smallholder farmers.",
      review: {
        text: "A genuinely useful build with a clear path to real users.",
        byline: "Claude Community Kenya",
        provenance: "Written by the Claude Community Kenya team after reading the submission.",
      },
      links: [
        { label: "Repository", url: "https://github.com/example/gleam" },
        { label: "Demo", url: "https://gleam.example.com" },
      ],
    },
    {
      displayName: "Kilimo",
      track: "Elimu",
      honour: "Elimu winner",
      members: ["Njeri W."],
      pitch: "A revision app for CBC learners built around past papers.",
      description: "Kilimo generates practice questions from the CBC syllabus and tracks weak topics.",
      review: null,
      links: [{ label: "Repository", url: "https://github.com/example/kilimo" }],
    },
  ],
  closing: {
    siteUrl: "https://www.claudekenya.org",
    lumaUrl: "https://luma.com/claudecommunity",
  },
}

describe("buildPublicReportPdf", () => {
  it("resolves with a real PDF buffer for a two-project fixture", async () => {
    const buffer = await buildPublicReportPdf(FIXTURE)
    expect(Buffer.isBuffer(buffer)).toBe(true)
    expect(buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-")
    expect(buffer.length).toBeGreaterThan(1000)

    const out = join(
      "C:/Users/cetem/AppData/Local/Temp/claude/C--Projects/f38f1653-233b-484b-bd4d-4343644e26d8/scratchpad",
      "report",
      "fixture-report.pdf"
    )
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, buffer)
  })
})
