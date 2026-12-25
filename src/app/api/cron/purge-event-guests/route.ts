import { NextRequest, NextResponse } from "next/server"
import { rejectUnlessCron } from "@/lib/cron-auth"
import { runRecorded } from "@/lib/ops/job-run"
import { onFreshConnection } from "@/lib/ops/job-run-db"
import { prisma } from "@/lib/prisma"
import { guestRetentionCutoff } from "@/lib/attending/retention"

/**
 * Daily purge of the attending-card guest list: deletes every guest row whose
 * event was dated more than 2 days ago. The retention clock follows
 * Event.date, so an edited date moves the deadline with it. That also means a
 * multi-day event's list is purged two days after its START date, not its end.
 *
 * Fails closed like the other crons: no CRON_SECRET configured means 500, a
 * missing or wrong Authorization header means 401, and nothing is deleted in
 * either case. Logs a count only.
 *
 * The purge checks itself: a fresh connection counts what is still past the
 * cutoff, and any row left is a failure, whatever kept it there.
 */
export async function GET(request: NextRequest) {
  const rejected = rejectUnlessCron(request)
  if (rejected) return rejected

  return runRecorded("purge-event-guests", async (run) => {
    const cutoff = guestRetentionCutoff(new Date())
    const expired = { event: { date: { lt: cutoff } } }
    const { count } = await prisma.eventGuest.deleteMany({ where: expired })
    const left = await onFreshConnection((db) => db.eventGuest.count({ where: expired }))
    run.counts({ deleted: count, left })
    if (left > 0) {
      const error = new Error("expired guest rows remain after the purge")
      run.fail(error)
      console.error(`[CRON_PURGE_GUESTS] ${error.message}: ${left}`)
      return NextResponse.json({ success: false, error: "Purge failed" }, { status: 500 })
    }
    return NextResponse.json({ success: true, deleted: count })
  })
}
