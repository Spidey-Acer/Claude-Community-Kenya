import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { rejectUnlessCron } from "@/lib/cron-auth"
import { runRecorded } from "@/lib/ops/job-run"
import { partnerErrorTag, partnerPurgeWhere } from "@/lib/impact-lab/partner-application"

/**
 * Daily purge behind the consent wording on /impact-lab/partner (D2): a
 * declined partner application is deleted 90 days after the decline, and any
 * application 12 months after its status last changed (statusChangedAt).
 *
 * Fails closed through rejectUnlessCron. Returns a count only, never names or
 * emails.
 */
export async function GET(request: NextRequest) {
  const rejected = rejectUnlessCron(request)
  if (rejected) return rejected

  return runRecorded("purge-partner-applications", async (run) => {
    try {
      const { count } = await prisma.impactLabPartnerApplication.deleteMany({
        where: partnerPurgeWhere(new Date()),
      })
      run.counts({ deleted: count })
      return NextResponse.json({ success: true, deleted: count })
    } catch (error) {
      run.fail(error)
      console.error("[CRON_PURGE_PARTNERS] Purge failed:", partnerErrorTag(error))
      return NextResponse.json({ success: false, error: "Purge failed" }, { status: 500 })
    }
  })
}
