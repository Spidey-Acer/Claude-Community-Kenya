import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { checkApiPermission } from "@/lib/rbac"
import { rateLimit } from "@/lib/rate-limit"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { getEventByCohort, resolveAdminCohort } from "@/lib/impact-lab/event-store"
import { validCohort } from "@/lib/impact-lab/event-lifecycle"
import { NO_COHORT } from "@/lib/impact-lab/require-cohort"
import { buildResultsInputFromRun, looksLikePerTrackWinners } from "@/lib/impact-lab/results-input"
import { buildSnapshot, type ResultsInput } from "@/lib/impact-lab/results"
import { resolveRubric, RUBRIC_UNREADABLE, RubricReadError } from "@/lib/impact-lab/rubric-store"
import { checkPublishReadiness, type ReadinessReport } from "@/lib/impact-lab/publish-readiness"
import { tellApartSameNames } from "@/lib/impact-lab/same-project-names"
import { buildRecipientList } from "@/lib/impact-lab/results-recipients"

/**
 * Mark final. A one-way door.
 *
 * Closes submissions and judging, computes the snapshot, and queues one row per
 * recipient — all inside one row-locked transaction, so a second click cannot
 * publish twice or queue a second set of emails.
 *
 * Everything participants see afterwards is served from the stored snapshot and
 * never recomputed. This matters concretely: one team edited its submission a
 * full day after being judged, so live data demonstrably moves after the fact.
 * What 93 people are told must not move with it.
 */

const bodySchema = z.object({
  cohort: z.string().max(60).optional(),
  announcedTeamIds: z.array(z.string().min(1).max(64)).max(20),
  /**
   * Whether `announcedTeamIds` names an overall podium, one winner per
   * track, or a single champion (with `announcedTrackWinnerIds` naming the
   * track winners announced alongside it). Defaults to `"podium"` — the
   * shape every publish before this field existed actually sent. See
   * `ResultsInput.announcementMode` for what each value means to the
   * snapshot builder.
   */
  announcementMode: z.enum(["podium", "tracks", "champion"]).optional().default("podium"),
  /**
   * The track winners announced alongside the champion, in `"champion"` mode
   * only — ignored in every other mode. See `ResultsInput.announcedTrackWinnerIds`.
   */
  announcedTrackWinnerIds: z.array(z.string().min(1).max(64)).max(20).optional().default([]),
  confirm: z.string().optional().default(""),
  /**
   * Overrides the `PODIUM_LOOKS_LIKE_TRACK_WINNERS` refusal below. Off by
   * default: an operator must actively say "yes, this really is an overall
   * podium" rather than the refusal being something a retry silently clears.
   */
  confirmPodium: z.boolean().optional().default(false),
  /**
   * Publish even though some submitted teams were never scored.
   *
   * Defaults to false, which keeps the original refusal: a team that
   * submitted and was judged by nobody must not be published as a silent
   * blank. But heats do not always cover the field — when only some teams
   * reached a judge, refusing to publish at all tells the scored teams
   * nothing either. With this set, the unscored teams are published as
   * participants: excluded from the ranking, the standings and every winner
   * list, and listed separately so their own results card can say plainly
   * that they were not scored.
   */
  allowUnscored: z.boolean().optional().default(false),
  /**
   * Run every check and return the readiness report without writing
   * anything. Needs no typed confirmation: it is how the screen shows what
   * would block, what the cards will print and how many people get the
   * email, before anyone types PUBLISH.
   */
  dryRun: z.boolean().optional().default(false),
  /** Publish with no announced winners. See `publish-readiness.ts` NO_WINNERS. */
  confirmNoWinners: z.boolean().optional().default(false),
  /** Publish with teams ranked on fewer judges than the minimum. See UNDER_JUDGED. */
  acknowledgeUnderJudged: z.boolean().optional().default(false),
  /** Publish with an exact score tie that decides a printed placing. See TIES. */
  acknowledgeTies: z.boolean().optional().default(false),
})

/** The readiness report as the screen receives it — the snapshot stays server-side. */
type ReadinessView = Omit<ReadinessReport, "snapshot" | "recipientParticipantIds"> & {
  recipients: number
}

/** What the transaction decided — translated into a response after it commits. */
type PublishOutcome =
  | { ok: true; publishedAt: string; recipients: number; unranked: number }
  | { ok: true; dryRun: true; readiness: ReadinessView }
  | { ok: false; status: number; error: string; code?: string; readiness?: ReadinessView }

/**
 * GET — whether this cohort's final run has already been published, so the
 * admin panel can render the post-publish summary (and hide the button)
 * after a page reload rather than only right after the POST that did it.
 */
export async function GET(request: NextRequest) {
  // "edit", not "view" — MODERATOR (the judge-signin role) holds only "view"
  // on impact-lab, and this endpoint's POST closes judging irreversibly.
  // "view" would let a judge account read publish status for a route it must
  // not be able to call at all; gate both handlers the same way.
  const check = await checkApiPermission("impact-lab", "edit")
  if (!check.authorized) return check.response

  const cohort = await resolveAdminCohort(request.nextUrl.searchParams.get("cohort"))
  const run = await prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, resultsPublishedAt: true },
  })

  if (!run?.resultsPublishedAt) {
    return NextResponse.json({
      success: true,
      data: { published: false, publishedAt: null, recipients: 0 },
    })
  }

  const recipients = await prisma.impactLabResultsEmail.count({ where: { runId: run.id } })

  return NextResponse.json({
    success: true,
    data: {
      published: true,
      publishedAt: run.resultsPublishedAt.toISOString(),
      recipients,
    },
  })
}

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  // "edit": publish closes judging and freezes/emails the result — strictly
  // more consequential than notify/route.ts (which requires "create"), and
  // MODERATOR (judge signin) must not be able to reach it at all.
  const check = await checkApiPermission("impact-lab", "edit")
  if (!check.authorized) return check.response

  // A one-way door does not need a generous quota, but refusals (already
  // published, unscored teams) must not burn it — an organiser deliberately
  // attempts this once before the real thing to see Step 4's refusal fire.
  // Scoped to the caller, not the IP, so a shared office network can't share
  // one bucket across organisers.
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Pick the announced winners and confirm." },
      { status: 400 }
    )
  }
  const dryRun = parsed.data.dryRun

  // Dry runs re-check on every selection change, so they get their own,
  // roomier bucket and never eat into the real publish quota.
  const rl = await rateLimit(request, {
    name: dryRun ? "impact-lab-publish-check" : "impact-lab-publish",
    maxRequests: dryRun ? 60 : 10,
    windowInSeconds: 300,
    identifier: () => `impact-lab-publish${dryRun ? "-check" : ""}:${check.user.id}`,
  })
  if (!rl.success) {
    return NextResponse.json(
      { success: false, error: "Too many attempts. Wait a moment and try again." },
      { status: 429, headers: rl.headers }
    )
  }

  // A typed confirmation is cheap insurance on a one-way door — checked before
  // any query runs, not just before the write. A dry run writes nothing.
  if (!dryRun && parsed.data.confirm !== "PUBLISH") {
    return NextResponse.json(
      { success: false, error: 'Type PUBLISH to confirm.', code: "CONFIRM_REQUIRED" },
      { status: 400 }
    )
  }

  const cohort = validCohort(parsed.data.cohort)
  if (!cohort) return NextResponse.json({ success: false, error: NO_COHORT }, { status: 400 })
  const existing = await prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  })
  if (!existing) {
    return NextResponse.json(
      { success: false, error: "No final run for this cohort." },
      { status: 409 }
    )
  }
  const runId = existing.id

  // Loaded BEFORE the transaction: `getEventByCohort` uses the module-level
  // Prisma client, and calling it from inside the `$transaction` callback
  // would take a second connection while this one holds a row lock.
  const event = await getEventByCohort(cohort)
  const outcome = await prisma.$transaction(async (tx): Promise<PublishOutcome> => {
    // 1. Lock the run row so a second click cannot race this one.
    await tx.$queryRaw`SELECT id FROM impact_lab_match_runs WHERE id = ${runId} FOR UPDATE`

    const run = await tx.impactLabMatchRun.findUnique({
      where: { id: runId },
      select: { id: true, result: true, resultsPublishedAt: true, submissionsCloseAt: true },
    })
    if (!run) return { ok: false, status: 404, error: "Run not found." }

    // 2. Already published — refuse rather than silently republishing.
    if (run.resultsPublishedAt) {
      return {
        ok: false,
        status: 409,
        error: "Results have already been published for this run.",
        code: "ALREADY_PUBLISHED",
      }
    }

    // The rubric this run's totals are scored against — an organiser-authored
    // one for this cohort if there is one, else the code constant. Every
    // total and standing buildResultsInputFromRun computes below is in these
    // units. Read on this transaction's connection, never a second one; a
    // failed read refuses the publish.
    const rubric = await resolveRubric(cohort, tx)

    // What an organiser actually recognises a team by — the run-JSON team
    // name is an internal id like "Table 12 — Kilimo (Agriculture)" — and
    // everything else needed to build a ResultsInput. Shared with the
    // preview-email route so the two never read the run differently.
    const { input: inputBase, teams, teamIds, submittedTeamIds, scoredTeamIds, displayName } =
      await buildResultsInputFromRun(tx, runId, run.result, rubric, event?.tracks ?? [])
    inputBase.teams = tellApartSameNames(cohort, teams, inputBase.teams)

    // Every readiness check in one place (publish-readiness.ts), on the exact
    // input the snapshot will be built from. Unscored teams are left out of
    // the ranking the same way step 5 does below.
    const announcedForReadiness = new Set([
      ...parsed.data.announcedTeamIds,
      ...(parsed.data.announcementMode === "champion" ? parsed.data.announcedTrackWinnerIds : []),
    ])
    const readinessReport = checkPublishReadiness({
      teams,
      submittedTeamIds,
      scoredTeamIds,
      results: {
        ...inputBase,
        publishedAt: new Date().toISOString(),
        announcementMode: parsed.data.announcementMode,
        announcedTeamIds: parsed.data.announcedTeamIds,
        announcedTrackWinnerIds: parsed.data.announcedTrackWinnerIds,
        unrankedTeamIds: parsed.data.allowUnscored
          ? [...submittedTeamIds]
              .filter((id) => !scoredTeamIds.has(id) && !announcedForReadiness.has(id))
              .sort()
          : [],
      },
      eventHasTracks: (event?.tracks ?? []).length > 0,
      eventName: event?.name ?? "Impact Lab",
      allowUnscored: parsed.data.allowUnscored,
      acks: {
        confirmNoWinners: parsed.data.confirmNoWinners,
        acknowledgeUnderJudged: parsed.data.acknowledgeUnderJudged,
        acknowledgeTies: parsed.data.acknowledgeTies,
      },
    })
    // The email list the queue (step 7) writes rows from, built once by the
    // one shared function, so the dry-run count below is the queued row count.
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
    if (dryRun) return { ok: true, dryRun: true, readiness }

    // 3. Submitted but unscored teams. By default this is a refusal — it is
    // what stops a team nobody judged being published as a blank. With
    // `allowUnscored` the organiser has decided the opposite: publish them as
    // participants rather than hold the whole result back.
    const unscoredIds = [...submittedTeamIds].filter((id) => !scoredTeamIds.has(id))
    if (unscoredIds.length > 0 && !parsed.data.allowUnscored) {
      return {
        ok: false,
        status: 409,
        error: `These teams submitted but have no score: ${unscoredIds
          .map((id) => displayName(id))
          .join(", ")}`,
        code: "UNSCORED_TEAMS",
      }
    }

    // 4. Announced winners must be real teams in this run, named once each.
    const seen = new Set<string>()
    for (const id of parsed.data.announcedTeamIds) {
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
      // A team with no submission has no entry in teamsMeta below, so
      // metaOf()'s fallback would put the raw teamId in place of a project
      // name — permanently, in a snapshot that is emailed to 93 people.
      if (!submittedTeamIds.has(id)) {
        return {
          ok: false,
          status: 400,
          error: `"${displayName(id)}" has no submission and cannot be announced as a winner.`,
          code: "ANNOUNCED_NO_SUBMISSION",
        }
      }
    }

    // 4b. The Impact Lab 02 fingerprint (3 September 2026): three teams
    // ticked as an overall podium that were actually the panel's separate
    // per-track calls — one team per track, in a three-track run — published
    // as a 1-2-3 that named a team who had won nothing overall, caught two
    // days later by reading the PDF. `looksLikePerTrackWinners` fires only
    // on that exact shape (ticked count equals track count, every ticked
    // team in a distinct track) — July 2026's genuine podium (3 announced
    // teams in a 5-track run, two sharing a track) does not match it and
    // publishes with no `confirmPodium` needed; see that function's own doc
    // comment and `results-input.test.ts` for both directions.
    if (
      parsed.data.announcementMode === "podium" &&
      !parsed.data.confirmPodium &&
      looksLikePerTrackWinners(
        parsed.data.announcedTeamIds,
        inputBase.teams,
        new Set([...inputBase.teams.values()].map((t) => t.track))
      )
    ) {
      const named = parsed.data.announcedTeamIds
        .map((id) => `${displayName(id)} (${inputBase.teams.get(id)?.track ?? "unknown track"})`)
        .join(", ")
      return {
        ok: false,
        status: 409,
        error:
          `This looks like one winner per track, not an overall podium: ${named}. ` +
          'If this really is an announced overall podium, resend with confirmPodium: true. ' +
          'If the panel actually named one winner per track, switch announcementMode to "tracks" instead.',
        code: "PODIUM_LOOKS_LIKE_TRACK_WINNERS",
      }
    }

    // 4c. Champion mode: exactly one champion, plus the track winners
    // announced alongside it — validated the same way as step 4's own
    // per-id loop (real team, named once, has a submission), and the
    // champion's own track must be represented among the announced track
    // winners, or this is not really a "champion + track winners"
    // announcement.
    if (parsed.data.announcementMode === "champion") {
      if (parsed.data.announcedTeamIds.length !== 1) {
        return {
          ok: false,
          status: 400,
          error: "Champion mode needs exactly one announced champion.",
          code: "CHAMPION_COUNT",
        }
      }
      const championId = parsed.data.announcedTeamIds[0]
      const seenTrackWinners = new Set<string>()
      for (const id of parsed.data.announcedTrackWinnerIds) {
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
        parsed.data.announcedTrackWinnerIds.map((id) => inputBase.teams.get(id)?.track)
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

    // 4d. Everything publish-readiness blocks on and was not acknowledged:
    // duplicate team names, no winners, under-judged teams, placing ties,
    // and cards that would print the wrong thing.
    if (!readiness.ready) {
      const blocking = readiness.issues.filter((i) => i.level === "block" && !i.acknowledged)
      return {
        ok: false,
        status: 409,
        error: blocking.map((i) => i.message).join(" "),
        code: "NOT_READY",
        readiness,
      }
    }

    // 5. The rest of the ResultsInput the pure snapshot builder needs.
    //
    // An announced winner is excluded from `unranked` even if it has no score
    // row: the panel called it in the room, so it holds a rank, and a team
    // cannot be both ranked and "not scored" in the same snapshot. In
    // champion mode that includes the announced track winners too — they
    // were called out by name just as much as the champion was.
    const announced = new Set([
      ...parsed.data.announcedTeamIds,
      ...(parsed.data.announcementMode === "champion" ? parsed.data.announcedTrackWinnerIds : []),
    ])
    const unrankedTeamIds = unscoredIds.filter((id) => !announced.has(id)).sort()

    const publishedAt = new Date()
    const input: ResultsInput = {
      ...inputBase,
      publishedAt: publishedAt.toISOString(),
      announcementMode: parsed.data.announcementMode,
      announcedTeamIds: parsed.data.announcedTeamIds,
      announcedTrackWinnerIds: parsed.data.announcedTrackWinnerIds,
      unrankedTeamIds,
    }
    const snapshot = buildSnapshot(input)

    // Recipients: members of a team that has a submission AND a place in the
    // ranking (an unranked team has no card for the email to be built from;
    // its members read "not scored in the finals" on their dashboard).
    // `recipientRows` above is that list, from `checkPublishReadiness`.

    // 6. Update the run — this is the moment the door closes.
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

    // 7. Queue one row per recipient. skipDuplicates makes a retried request
    // (or a second click that slipped past the lock) a no-op rather than a
    // second batch of mail.
    if (recipientRows.length > 0) {
      await tx.impactLabResultsEmail.createMany({
        data: recipientRows.map((r) => ({ runId, participantId: r.participantId, email: r.email })),
        skipDuplicates: true,
      })
    }

    return {
      ok: true,
      publishedAt: publishedAt.toISOString(),
      recipients: recipientRows.length,
      unranked: unrankedTeamIds.length,
    }
  }).catch((error: unknown): PublishOutcome => {
    if (error instanceof RubricReadError) return RUBRIC_UNREADABLE
    throw error
  })

  if (!outcome.ok) {
    return NextResponse.json(
      {
        success: false,
        error: outcome.error,
        ...(outcome.code ? { code: outcome.code } : {}),
        ...(outcome.readiness ? { readiness: outcome.readiness } : {}),
      },
      { status: outcome.status }
    )
  }

  if ("dryRun" in outcome) {
    return NextResponse.json({ success: true, data: { dryRun: true, readiness: outcome.readiness } })
  }

  await logAudit({
    userId: check.user.id,
    userName: check.user.name,
    userEmail: check.user.email,
    action: "PUBLISH",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: {
      announcedTeamIds: parsed.data.announcedTeamIds,
      announcedTrackWinnerIds: parsed.data.announcedTrackWinnerIds,
      announcementMode: parsed.data.announcementMode,
      confirmPodium: parsed.data.confirmPodium,
      recipients: outcome.recipients,
      // A one-way door taken with unscored teams in it is exactly the
      // decision an audit trail has to be able to answer for afterwards.
      allowUnscored: parsed.data.allowUnscored,
      unrankedTeams: outcome.unranked,
      // Each readiness block an organiser chose to publish through.
      confirmNoWinners: parsed.data.confirmNoWinners,
      acknowledgeUnderJudged: parsed.data.acknowledgeUnderJudged,
      acknowledgeTies: parsed.data.acknowledgeTies,
    },
    ...getRequestMetadata(request),
  })

  return NextResponse.json({
    success: true,
    data: {
      publishedAt: outcome.publishedAt,
      recipients: outcome.recipients,
      unranked: outcome.unranked,
    },
  })
}
