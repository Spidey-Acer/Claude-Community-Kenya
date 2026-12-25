/**
 * The publish screen's recipient count and the queue come from one list.
 * These tests pin that list's rules, and guard the two places that must keep
 * using it: the publish route (dry-run count and queued rows) and the
 * ResultsTab screen (which may show only the server's number).
 */

import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { buildRecipientList } from "../results-recipients"

const repoFile = (relative: string) => readFileSync(path.join(process.cwd(), relative), "utf8")
/** Source without comments, so a number mentioned in prose is not mistaken for one rendered. */
const stripComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1")

describe("buildRecipientList", () => {
  it("counts a duplicate address once, whatever its case or padding", () => {
    const list = buildRecipientList([
      { id: "p1", email: "amina@example.com" },
      { id: "p2", email: "  Amina@Example.com " },
      { id: "p3", email: "juma@example.com" },
    ])
    expect(list).toEqual([
      { participantId: "p1", email: "amina@example.com" },
      { participantId: "p3", email: "juma@example.com" },
    ])
  })

  it("files a shared address under the lowest participant id, whatever the input order", () => {
    const list = buildRecipientList([
      { id: "p9", email: "shared@example.com" },
      { id: "p2", email: "shared@example.com" },
    ])
    expect(list).toEqual([{ participantId: "p2", email: "shared@example.com" }])
  })

  it("does not count a blank, whitespace-only or missing address", () => {
    const list = buildRecipientList([
      { id: "p1", email: "" },
      { id: "p2", email: "   " },
      { id: "p3", email: null },
      { id: "p4", email: undefined },
      { id: "p5", email: "ok@example.com" },
    ])
    expect(list.map((r) => r.participantId)).toEqual(["p5"])
  })

  it("returns the 77 distinct addresses out of 93 participants with duplicates and blanks", () => {
    const participants = [
      ...Array.from({ length: 77 }, (_, i) => ({ id: `p${String(i).padStart(3, "0")}`, email: `user${i}@example.com` })),
      ...Array.from({ length: 12 }, (_, i) => ({ id: `q${String(i).padStart(3, "0")}`, email: ` USER${i}@example.com` })),
      ...Array.from({ length: 4 }, (_, i) => ({ id: `r${i}`, email: "  " })),
    ]
    expect(participants).toHaveLength(93)
    expect(buildRecipientList(participants)).toHaveLength(77)
  })
})

describe("publish route and publish screen use the one list", () => {
  const route = stripComments(repoFile("src/app/api/admin/impact-lab/results/publish/route.ts"))

  it("the route builds the list once and uses it for the dry-run count and the queued rows", () => {
    expect(route.match(/buildRecipientList\(/g)).toHaveLength(1)
    expect(route).toContain("recipients: recipientRows.length")
    expect(route).toContain("recipientRows.map(")
    // The old derivations: a count by participant id and a second, separate list.
    expect(route).not.toContain("impactLabParticipant.count")
    expect(route).not.toContain("participants.length")
  })

  it("the dry-run count equals the rows queued: both are the length of the same list", () => {
    const queued = buildRecipientList([
      { id: "p1", email: "a@example.com" },
      { id: "p2", email: "A@example.com" },
      { id: "p3", email: " " },
    ])
    expect(queued.length).toBe(1)
  })

  it("ResultsTab renders only the server's recipient number, never a numeric literal", () => {
    const tab = stripComments(
      // The tab and the panels it was split into: the number may be shown by any of them.
      ["ResultsTab.tsx", "results/PublishPanel.tsx", "results/ReadinessPanel.tsx", "results/NotifyPanel.tsx", "results/CorrectionPanel.tsx"]
        .map((file) => repoFile(`src/components/admin/impact-lab/${file}`))
        .join("\n")
    )
    expect(tab).toContain("{readiness.recipients}")
    expect(tab).toContain("{publishStatus.recipients}")
    // No literal 93, 77 or "N recipients" typed beside the word.
    expect(tab).not.toMatch(/\b\d+\s+recipients?\b/i)
    expect(tab).not.toMatch(/recipients?\s*[:=]\s*\d+/i)
    expect(tab).not.toMatch(/\b(93|77)\b/)
  })
})
