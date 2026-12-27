import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { rejectUnlessCron } from "@/lib/cron-auth"
import { runRecorded } from "@/lib/ops/job-run"
import { PHOTO_REMOVAL_SUBJECT, photoRequestRetentionCutoff } from "@/lib/photo-removal"

/**
 * Daily purge behind the promise on /photos/remove: a photo removal request is
 * deleted 90 days after it was handled. "Handled" means an organiser marked it
 * REPLIED or ARCHIVED; updatedAt is when that last happened. Unread and read
 * requests are never purged, and no other contact message is touched: the
 * subject must match exactly.
 *
 * Fails closed through rejectUnlessCron. Returns a count only, never names or
 * emails.
 */
export async function GET(request: NextRequest) {
  const rejected = rejectUnlessCron(request)
  if (rejected) return rejected

  return runRecorded("purge-photo-requests", async (run) => {
    const cutoff = photoRequestRetentionCutoff(new Date())
    const { count } = await prisma.contactMessage.deleteMany({
      where: {
        subject: PHOTO_REMOVAL_SUBJECT,
        status: { in: ["REPLIED", "ARCHIVED"] },
        updatedAt: { lt: cutoff },
      },
    })
    run.counts({ deleted: count })
    return NextResponse.json({ success: true, deleted: count })
  })
}
