import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { rejectUnlessCron } from "@/lib/cron-auth";
import { runRecorded } from "@/lib/ops/job-run";

export const runtime = "nodejs";

/**
 * Vercel cron handler: purges OnboardingSession.conversation fields older
 * than 30 days. Fails closed through rejectUnlessCron in every environment:
 * no CRON_SECRET configured is a 500, a missing or wrong header a 401.
 */
export async function GET(req: Request) {
  const rejected = rejectUnlessCron(req);
  if (rejected) return rejected;

  return runRecorded("purge-conversations", async (run) => {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const result = await prisma.onboardingSession.updateMany({
      where: { completedAt: { lt: cutoff }, conversation: { not: Prisma.DbNull } },
      data: { conversation: Prisma.DbNull },
    });
    run.counts({ purged: result.count });
    console.log(JSON.stringify({ kind: "karibu", event: "purge", purged: result.count, ts: Date.now() }));
    return NextResponse.json({ ok: true, purged: result.count });
  });
}
