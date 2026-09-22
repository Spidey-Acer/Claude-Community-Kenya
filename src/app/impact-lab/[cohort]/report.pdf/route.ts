import { NextRequest, NextResponse } from "next/server"
import { rateLimit, RateLimits } from "@/lib/rate-limit"
import { loadPublicReport } from "@/lib/impact-lab/public-report-data"
import { buildPublicReportPdf } from "@/lib/impact-lab/public-report-pdf"

/**
 * GET /impact-lab/[cohort]/report.pdf - the public event report.
 *
 * A downloadable, redacted sibling of the organiser results PDF
 * (`/api/admin/impact-lab/results/export?format=pdf`), for anyone following a
 * shared event link. No auth: `loadPublicReport` is the allowlist gate, the
 * same posture as the judges panel (`/api/impact-lab/judges`) and the public
 * recap page - everything it can return is safe for a stranger to read.
 *
 * 404s for a cohort with no final run, no published results, or no linked
 * Event row, rather than a partial or empty document.
 */
export const dynamic = "force-dynamic"
export const runtime = "nodejs"
export const maxDuration = 60

export async function GET(request: NextRequest, { params }: { params: Promise<{ cohort: string }> }) {
  const rl = await rateLimit(request, RateLimits.READ)
  if (!rl.success) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Wait a moment and try again." },
      { status: 429, headers: rl.headers }
    )
  }

  const { cohort } = await params
  const report = await loadPublicReport(cohort)
  if (!report) {
    return new NextResponse("Not found", { status: 404, headers: rl.headers })
  }

  const buffer = await buildPublicReportPdf(report)
  const headers = new Headers(rl.headers)
  headers.set("Content-Type", "application/pdf")
  headers.set("Content-Disposition", `inline; filename="${cohort}-event-report.pdf"`)
  headers.set("Cache-Control", "public, max-age=300, stale-while-revalidate=600")

  return new NextResponse(new Uint8Array(buffer), { headers })
}
