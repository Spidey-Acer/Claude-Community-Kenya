import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { getEventByCohort, resolveAdminCohort } from "@/lib/impact-lab/events/event-store"
import {
  buildResultsInputFromRun,
  looksLikePerTrackWinners,
} from "@/lib/impact-lab/results/results-input"
import { buildSnapshot, type ResultsInput } from "@/lib/impact-lab/results/results"
import { resolveRubric } from "@/lib/impact-lab/judging/rubric-store"
import {
  checkPublishReadiness,
  type ReadinessReport,
} from "@/lib/impact-lab/results/publish-readiness"
import { buildRecipientList } from "@/lib/impact-lab/results/results-recipients"

export const publishBodySchema = z.object({
  cohort: z.string().max(60).optional(),
  announcedTeamIds: z.array(z.string().min(1).max(64)).max(20),
  announcementMode: z
    .enum(["podium", "tracks", "champion"])
    .optional()
    .default("podium"),
  announcedTrackWinnerIds: z
    .array(z.string().min(1).max(64))
    .max(20)
    .optional()
    .default([]),
  confirm: z.string().optional().default(""),
  confirmPodium: z.boolean().optional().default(false),
  allowUnscored: z.boolean().optional().default(false),
  dryRun: z.boolean().optional().default(false),
  confirmNoWinners: z.boolean().optional().default(false),
  acknowledgeUnderJudged: z.boolean().optional().default(false),
  acknowledgeTies: z.boolean().optional().default(false),
})

export type PublishBody = z.infer<typeof publishBodySchema>

export type ReadinessView = Omit<
  ReadinessReport,
  "snapshot" | "recipientParticipantIds"
> & {
  recipients: number
}

export type PublishOutcome =
  | { ok: true; publishedAt: string; recipients: number; unranked: number }
  | { ok: true; dryRun: true; readiness: ReadinessView }
  | {
      ok: false
      status: number
      error: string
      code?: string
      readiness?: ReadinessView
    }

/**
 * Execute the publish transaction (or a dry-run readiness check).
 *
 * Returns a domain outcome; the route translates it into NextResponse + audit.
 */
export async function executePublish(body: PublishBody): Promise<PublishOutcome> {
  const cohort = await resolveAdminCohort(body.cohort)
  const existing = await prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  })
  if (!existing) {
    return { ok: false, status: 409, error: "No final run for this cohort." }
  }
  const runId = existing.id

  const event = await getEventByCohort(cohort)

  return prisma.$transaction(async (tx): Promise<PublishOutcome> => {
    await tx.$queryRaw`SELECT id FROM impact_lab_match_runs WHERE id = ${runId} FOR UPDATE`

    const run = await tx.impactLabMatchRun.findUnique({
      where: { id: runId },
      select: {
        id: true,
        result: true,
        resultsPublishedAt: true,
        submissionsCloseAt: true,
      },
    })
    if (!run) return { ok: false, status: 404, error: "Run not found." }

    if (run.resultsPublishedAt) {
      return {
        ok: false,
        status: 409,
        error: "Results have already been published for this run.",
        code: "ALREADY_PUBLISHED",
      }
    }

    const rubric = await resolveRubric(cohort)
    const {
      input: inputBase,
      teams,
      teamIds,
      submittedTeamIds,
      scoredTeamIds,
      displayName,
    } = await buildResultsInputFromRun(
      tx,
      runId,
      run.result,
      rubric,
      event?.tracks ?? []
    )

    const announcedForReadiness = new Set([
      ...body.announcedTeamIds,
      ...(body.announcementMode === "champion"
        ? body.announcedTrackWinnerIds
        : []),
    ])
    const readinessReport = checkPublishReadiness({
      teams,
      submittedTeamIds,
      scoredTeamIds,
      results: {
        ...inputBase,
        publishedAt: new Date().toISOString(),
        announcementMode: body.announcementMode,
        announcedTeamIds: body.announcedTeamIds,
        announcedTrackWinnerIds: body.announcedTrackWinnerIds,
        unrankedTeamIds: body.allowUnscored
          ? [...submittedTeamIds]
              .filter(
                (id) =>
                  !scoredTeamIds.has(id) && !announcedForReadiness.has(id)
              )
              .sort()
          : [],
      },
      eventHasTracks: (event?.tracks ?? []).length > 0,
      eventName: event?.name ?? "Impact Lab",
      allowUnscored: body.allowUnscored,
      acks: {
        confirmNoWinners: body.confirmNoWinners,
        acknowledgeUnderJudged: body.acknowledgeUnderJudged,
        acknowledgeTies: body.acknowledgeTies,
      },
    })

    const recipientRows = buildRecipientList(
      await tx.impactLabParticipant.findMany({
        where: { id: { in: readinessReport.recipientParticipantIds } },
        select: { id: true, email: true },
      })
    )
    const readiness: ReadinessView = {
      ready: readinessReport.ready,
      issues: readinessReport.issues,
      cards: readinessReport.cards,
      recipients: recipientRows.length,
    }
    if (body.dryRun) return { ok: true, dryRun: true, readiness }

    // Step 3: unscored teams
    const unscoredIds = [...submittedTeamIds].filter(
      (id) => !scoredTeamIds.has(id)
    )
    if (unscoredIds.length > 0 && !body.allowUnscored) {
      return {
        ok: false,
        status: 409,
        error: `These teams submitted but have no score: ${unscoredIds
          .map((id) => displayName(id))
          .join(", ")}`,
        code: "UNSCORED_TEAMS",
      }
    }

    // Step 4: announced winners validation
    const validationError = validateAnnouncedWinners(
      body,
      inputBase,
      teamIds,
      submittedTeamIds,
      displayName,
      event?.tracks ?? []
    )
    if (validationError) return validationError

    // Step 4d: readiness blocks
    if (!readiness.ready) {
      const blocking = readiness.issues.filter(
        (i) => i.level === "block" && !i.acknowledged
      )
      return {
        ok: false,
        status: 409,
        error: blocking.map((i) => i.message).join(" "),
        code: "NOT_READY",
        readiness,
      }
    }

    // Step 5: build snapshot
    const announced = new Set([
      ...body.announcedTeamIds,
      ...(body.announcementMode === "champion"
        ? body.announcedTrackWinnerIds
        : []),
    ])
    const unrankedTeamIds = unscoredIds
      .filter((id) => !announced.has(id))
      .sort()

    const publishedAt = new Date()
    const input: ResultsInput = {
      ...inputBase,
      publishedAt: publishedAt.toISOString(),
      announcementMode: body.announcementMode,
      announcedTeamIds: body.announcedTeamIds,
      announcedTrackWinnerIds: body.announcedTrackWinnerIds,
      unrankedTeamIds,
    }
    const snapshot = buildSnapshot(input)

    // Step 6: close the door
    await tx.impactLabMatchRun.update({
      where: { id: runId },
      data: {
        submissionsCloseAt: run.submissionsCloseAt ?? publishedAt,
        judgingClosedAt: publishedAt,
        resultsPublishedAt: publishedAt,
        announcedWinners: JSON.parse(JSON.stringify(snapshot.overall)),
        resultsSnapshot: JSON.parse(JSON.stringify(snapshot)),
      },
    })

    // Step 7: queue emails
    if (recipientRows.length > 0) {
      await tx.impactLabResultsEmail.createMany({
        data: recipientRows.map((r) => ({
          runId,
          participantId: r.participantId,
          email: r.email,
        })),
        skipDuplicates: true,
      })
    }

    return {
      ok: true,
      publishedAt: publishedAt.toISOString(),
      recipients: recipientRows.length,
      unranked: unrankedTeamIds.length,
    }
  })
}

function validateAnnouncedWinners(
  body: PublishBody,
  inputBase: { teams: Map<string, { track: string }> },
  teamIds: Set<string>,
  submittedTeamIds: Set<string>,
  displayName: (id: string) => string,
  tracks: unknown[]
): PublishOutcome | null {
  const seen = new Set<string>()
  for (const id of body.announcedTeamIds) {
    if (seen.has(id)) {
      return {
        ok: false,
        status: 400,
        error: `"${displayName(id)}" is listed twice as an announced winner.`,
        code: "DUPLICATE_ANNOUNCED",
      }
    }
    seen.add(id)
    if (!teamIds.has(id)) {
      return {
        ok: false,
        status: 400,
        error: `"${id}" is not a team in this run.`,
        code: "UNKNOWN_ANNOUNCED",
      }
    }
    if (!submittedTeamIds.has(id)) {
      return {
        ok: false,
        status: 400,
        error: `"${displayName(id)}" has no submission and cannot be announced as a winner.`,
        code: "ANNOUNCED_NO_SUBMISSION",
      }
    }
  }

  // 4b: podium-looks-like-track-winners guard
  if (
    body.announcementMode === "podium" &&
    !body.confirmPodium &&
    looksLikePerTrackWinners(
      body.announcedTeamIds,
      inputBase.teams,
      new Set([...inputBase.teams.values()].map((t) => t.track))
    )
  ) {
    const named = body.announcedTeamIds
      .map(
        (id) =>
          `${displayName(id)} (${inputBase.teams.get(id)?.track ?? "unknown track"})`
      )
      .join(", ")
    return {
      ok: false,
      status: 409,
      error:
        `This looks like one winner per track, not an overall podium: ${named}. ` +
        "If this really is an announced overall podium, resend with confirmPodium: true. " +
        'If the panel actually named one winner per track, switch announcementMode to "tracks" instead.',
      code: "PODIUM_LOOKS_LIKE_TRACK_WINNERS",
    }
  }

  // 4c: champion mode validation
  if (body.announcementMode === "champion") {
    if (body.announcedTeamIds.length !== 1) {
      return {
        ok: false,
        status: 400,
        error: "Champion mode needs exactly one announced champion.",
        code: "CHAMPION_COUNT",
      }
    }
    const championId = body.announcedTeamIds[0]
    const seenTrackWinners = new Set<string>()
    for (const id of body.announcedTrackWinnerIds) {
      if (seenTrackWinners.has(id)) {
        return {
          ok: false,
          status: 400,
          error: `"${displayName(id)}" is listed twice as an announced track winner.`,
          code: "DUPLICATE_TRACK_WINNER",
        }
      }
      seenTrackWinners.add(id)
      if (!teamIds.has(id)) {
        return {
          ok: false,
          status: 400,
          error: `"${id}" is not a team in this run.`,
          code: "UNKNOWN_TRACK_WINNER",
        }
      }
      if (!submittedTeamIds.has(id)) {
        return {
          ok: false,
          status: 400,
          error: `"${displayName(id)}" has no submission and cannot be announced as a track winner.`,
          code: "TRACK_WINNER_NO_SUBMISSION",
        }
      }
    }
    const championTrack = inputBase.teams.get(championId)?.track
    const announcedTracks = new Set(
      body.announcedTrackWinnerIds.map((id) => inputBase.teams.get(id)?.track)
    )
    if (championTrack === undefined || !announcedTracks.has(championTrack)) {
      return {
        ok: false,
        status: 400,
        error: `The champion's own track (${championTrack ? `"${championTrack}"` : "unknown"}) is not among the announced track winners.`,
        code: "CHAMPION_TRACK_NOT_ANNOUNCED",
      }
    }
  }

  return null
}
