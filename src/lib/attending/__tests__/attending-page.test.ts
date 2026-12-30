// Page-level guarantees for /events/[slug]/attending that cannot run in a
// browser here (Playwright is not installed): the CSP header, analytics being
// off on the route, a source scan proving the photo composer makes no network
// calls, and a copy scan for words the page must never use.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import nextConfig from "../../../../next.config"
import { ATTENDING_HEADER_SOURCE, buildAttendingCsp, isAttendingPath, needsFullLoad } from "../attending-path"

const ROOT = join(__dirname, "..", "..", "..", "..")
const read = (relativePath: string) => readFileSync(join(ROOT, relativePath), "utf8")
const stripComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1")

/** Everything that touches the photo or the typed name. */
const COMPOSER_FILES = [
  "src/lib/attending/card-layout.ts",
  "src/lib/attending/compose-card.ts",
  "src/lib/attending/card-designs.ts",
  "src/components/karibu/attending/AttendingFlow.tsx",
  "src/components/karibu/attending/ShareButtons.tsx",
  "src/components/karibu/attending/ClothFlow.tsx",
  "src/lib/attending/compose-cloth.ts",
  "src/lib/attending/cloth-art.ts",
  "src/lib/attending/cloth-designs.ts",
  "src/lib/attending/picking-mark.ts",
  "src/components/karibu/attending/SelfieCamera.tsx",
]
const COPY_FILES = [
  ...COMPOSER_FILES,
  "src/app/dashboard/card/page.tsx",
]

describe("attending route headers", () => {
  it("the route's response carries a Content-Security-Policy with connect-src 'self'", async () => {
    const rules = await nextConfig.headers!()
    const rule = rules.find((entry) => entry.source === ATTENDING_HEADER_SOURCE)
    const csp = rule?.headers.find((header) => header.key === "Content-Security-Policy")?.value
    expect(csp).toBeDefined()
    expect(csp).toContain("connect-src 'self'")
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).not.toMatch(/https?:\/\//)
  })

  it("allows unsafe-eval in development only", () => {
    expect(buildAttendingCsp(true)).toContain("'unsafe-eval'")
    expect(buildAttendingCsp(false)).not.toContain("'unsafe-eval'")
  })

  it("the header source matches only the attending page path", () => {
    expect(isAttendingPath("/dashboard/card")).toBe(true)
    expect(isAttendingPath("/dashboard/card/")).toBe(true)
    expect(isAttendingPath("/dashboard")).toBe(false)
    expect(isAttendingPath("/dashboard/card/x")).toBe(false)
    expect(isAttendingPath(null)).toBe(false)
  })

  it("GoogleAnalytics renders nothing on that route", () => {
    const source = read("src/components/GoogleAnalytics.tsx")
    expect(source).toContain("isAnalyticsDisabled(pathname)")
    expect(source.indexOf("isAnalyticsDisabled(pathname)")).toBeLessThan(source.indexOf("<Script"))
  })
})

describe("photo stays in the browser", () => {
  it.each(COMPOSER_FILES)("%s makes no network calls", (file) => {
    const code = stripComments(read(file))
    expect(code).not.toMatch(/\b(fetch|FormData|XMLHttpRequest|sendBeacon|WebSocket|EventSource)\b/)
  })
})

describe("the report about a photo that did not arrive", () => {
  const sender = stripComments(read("src/lib/attending/send-photo-report.ts"))

  it("goes to this site's own route and is never handed the photo or the name", () => {
    expect(sender.match(/fetch\(/g)).toHaveLength(1)
    expect(sender).toContain('fetch("/api/card/photo-report"')
    expect(sender).not.toMatch(/\b(File|Blob|ImageBitmap|FormData|canvas)\b/)
    const flow = stripComments(read("src/components/karibu/attending/ClothFlow.tsx"))
    const report = flow.slice(flow.indexOf("function report("), flow.indexOf("function openPicker("))
    expect(report).not.toMatch(/\bname\b|file\.name|printed|transform/)
  })

  it("the route logs the facts and leaves out who sent them", () => {
    const route = stripComments(read("src/app/api/card/photo-report/route.ts"))
    expect(route).toContain('console.warn(JSON.stringify({ kind: "card-photo", ...report.data }))')
    expect(route).toContain("if (!userId)")
    expect(route).toContain("withCsrfProtection(request)")
  })
})

describe("copy rules", () => {
  it.each(COPY_FILES)("%s never says verified, official or counts attendees", (file) => {
    const code = stripComments(read(file))
    expect(code).not.toMatch(/verified|official|attendees\b/i)
  })

  it("the page shows the privacy notice", () => {
    expect(read("src/app/dashboard/card/page.tsx")).toContain(
      "Your photo stays on your phone and is never uploaded.",
    )
  })
})

describe("the card page is always its own document", () => {
  const card = "https://example.test/dashboard/card"

  it("the strict rules sit on the card's path", () => {
    expect(ATTENDING_HEADER_SOURCE).toBe("/dashboard/card")
  })

  it("reloads after a client navigation, and only then", () => {
    expect(needsFullLoad({ url: "https://example.test/dashboard", type: "navigate" }, false)).toBe(true)
    expect(needsFullLoad({ url: "https://example.test/dashboard", type: "reload" }, false)).toBe(true)
    expect(needsFullLoad({ url: `${card}?from=mail`, type: "navigate" }, false)).toBe(false)
    expect(needsFullLoad(undefined, false)).toBe(false)
  })

  it("reloads once when analytics is already in the document", () => {
    expect(needsFullLoad({ url: card, type: "navigate" }, true)).toBe(true)
    expect(needsFullLoad({ url: card, type: "reload" }, true)).toBe(false)
  })

  it("the flow, photo field included, waits behind the gate", () => {
    expect(read("src/app/dashboard/card/page.tsx")).toMatch(/<FullLoadGate>[\s\S]*<AttendingFlow[\s\S]*?\/>[\s\S]*<\/FullLoadGate>/)
  })

  it.each([
    "src/app/dashboard/card/page.tsx",
    "src/components/member/GuestHome.tsx",
    "src/components/member/GuestLive.tsx",
    "src/components/member/NextEventCard.tsx",
    "src/components/member/NextStepCard.tsx",
  ])("%s never links to or from the card with next/link", (file) => {
    const code = stripComments(read(file))
    expect(code).not.toMatch(/<Link[^>]*href=(\{CARD_PATH\}|"\/dashboard\/card")/)
    if (file.endsWith("card/page.tsx")) expect(code).not.toContain('from "next/link"')
  })
})

describe("the Finale's cards on the card page", () => {
  const page = () => read("src/app/dashboard/card/page.tsx")

  it("are for the Finale only, behind the full-load gate, loaded lazily", () => {
    expect(page()).toContain("SEASON_FINALE_COHORT")
    expect(page()).toMatch(/<FullLoadGate>[\s\S]*<ClothFlowLazy[\s\S]*<AttendingFlow[\s\S]*<\/FullLoadGate>/)
    expect(page()).not.toMatch(/compose-cloth|ClothFlow"/)
    expect(read("src/components/karibu/attending/ClothFlowLazy.tsx")).toMatch(/dynamic\([\s\S]*import\("\.\/ClothFlow"\)[\s\S]*ssr: false/)
  })
  it("loads the globe from this site only", () => {
    const flow = read("src/components/karibu/attending/ClothFlow.tsx")
    expect(flow).toContain('"/images/cards/community-globe.png"')
    expect(flow).not.toMatch(/https?:\/\//)
  })
  it("says Download, never Download PNG, here and on the start page", () => {
    for (const file of ["src/components/karibu/attending/ShareButtons.tsx", "src/app/events/[slug]/start/page.tsx"]) {
      expect(read(file)).not.toContain("Download PNG")
    }
  })
})
