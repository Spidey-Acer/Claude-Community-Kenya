import { createElement as h } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import type { JobHealth, SiteHealth } from "@/lib/ops/site-health"
import { SiteHealthPanel } from "../SiteHealthPanel"

const job = (name: string): JobHealth => ({ job: name, schedule: "0 3 * * *", state: "not run yet", late: false, lastRun: null, lastSuccess: null })
const html = (jobs: JobHealth[]) => {
  const health: SiteHealth = { status: "well", reasons: [], version: { commit: null }, database: { reachable: true, latencyMs: 5 }, migrations: { waitingCount: 0, failedCount: 0 }, jobs }
  return renderToStaticMarkup(h(SiteHealthPanel, { health }))
}

describe("SiteHealthPanel", () => {
  it.each([0, 1, 3])("renders with %i jobs", (n) => {
    const out = html(Array.from({ length: n }, (_, i) => job(`job-${i}`)))
    expect(out.match(/job-\d/g)?.length ?? 0).toBe(n)
    expect(out.includes("No run recorded yet")).toBe(n > 0)
    expect(out.includes("The job history cannot be read.")).toBe(n === 0)
  })
})
