import { NextRequest, NextResponse } from "next/server"
import { rejectUnlessCron } from "@/lib/cron-auth"
import { runRecorded } from "@/lib/ops/job-run"
import { prisma } from "@/lib/prisma"
import { buildEventBundle, isBundleStale } from "@/lib/gallery/bundle"

/**
 * Nightly sweep: rebuild album zips that have fallen behind their photos.
 *
 * Uploading photos does not build a bundle inline — that would make an admin
 * wait out an archive of the whole album every time they added one more shot.
 * Instead the zip is allowed to go stale and this catches it, so "download
 * all" is never quietly missing the photos added yesterday.
 *
 * One album built per run. If several are stale they resolve over several
 * nights, which is fine for an archive and keeps a single invocation well
 * inside its ceiling. Ordering by oldest bundle first means nothing starves,
 * and an album that fails is skipped so it cannot hold the others back.
 */
export const maxDuration = 300

export async function GET(request: NextRequest) {
  // Vercel Cron signs its calls with the cron key. Without this the endpoint
  // is an unauthenticated way to make the server do the most expensive work it
  // knows how to do, repeatedly. Fails closed through the shared guard.
  const rejected = rejectUnlessCron(request)
  if (rejected) return rejected

  return runRecorded("gallery-bundles", async (run) => {
    const candidates = await prisma.event.findMany({
      where: { photos: { some: { storageKey: { not: null } } } },
      select: { id: true, slug: true, bundleGeneratedAt: true },
      orderBy: { bundleGeneratedAt: { sort: "asc", nulls: "first" } },
    })

    // A failed album is logged and skipped. It keeps its old bundleGeneratedAt,
    // so it sorts first again tomorrow; stopping on it would block every album
    // behind it for good.
    const failed: string[] = []
    let lastError: unknown
    for (const event of candidates) {
      if (!(await isBundleStale(event.id))) continue
      try {
        const result = await buildEventBundle(event.slug)
        run.counts({ rebuilt: 1, failed: failed.length })
        return NextResponse.json({
          success: true,
          data: { rebuilt: event.slug, ...result, failed },
        })
      } catch (err) {
        failed.push(event.slug)
        lastError = err
        console.error(
          `[cron/gallery-bundles] rebuild failed for ${event.slug}: ${err instanceof Error ? err.message : String(err)}`,
        )
      }
    }

    run.counts({ rebuilt: 0, failed: failed.length })
    if (failed.length > 0) {
      run.fail(lastError)
      return NextResponse.json(
        { success: false, error: `Rebuild failed for ${failed.join(", ")}` },
        { status: 500 },
      )
    }
    return NextResponse.json({ success: true, data: { rebuilt: null } })
  })
}
