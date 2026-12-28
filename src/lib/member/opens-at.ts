import { prisma } from "@/lib/prisma"

/** Null until an opening time is set, and where the database does not have the column yet. */
export async function opensAtFor(runId: string): Promise<string | null> {
  try {
    const run = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: { submissionsOpenAt: true } })
    return run?.submissionsOpenAt?.toISOString() ?? null
  } catch {
    console.error("[GUEST_NIGHT] opening time unread")
    return null
  }
}
