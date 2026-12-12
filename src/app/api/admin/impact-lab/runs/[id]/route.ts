import { NextResponse } from "next/server"
import { z } from "zod"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { createHandler } from "@/lib/api-handler"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { judgeSchema, JUDGE_LIST_MAX } from "@/lib/impact-lab/teams/roster"
import { withRunLockBusyHandling } from "@/lib/impact-lab/run-lock"
import {
  commendationsSchema,
  handleAddTeam,
  handleCloseJudging,
  handleLockRoster,
  handleMove,
  handleNumberTables,
  handleRenameTeamsByTable,
  handleSetCheckedIn,
  handleSetCommendations,
  handleSetJudges,
  handleSetJudgeSignIn,
  handleSetOnStage,
  handleSetShowcase,
  handleSetTable,
  handleSetTeamTracks,
  moveSchema,
  RUN_SELECT,
  showcaseSchema,
  tableSchema,
  addTeamSchema,
  setTeamTracksSchema,
  onStageSchema,
} from "@/lib/impact-lab/run-operations"

export const GET = createHandler<undefined, { id: string }>({
  resource: "impact-lab",
  action: "view",
  handler: async ({ params }) => {
    const run = await prisma.impactLabMatchRun.findUnique({ where: { id: params.id }, select: RUN_SELECT })
    if (!run) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    return NextResponse.json({ success: true, data: run })
  },
})

const explanationSchema = z.object({
  teamId: z.string().max(40),
  summary: z.string().max(4000),
  strengths: z.array(z.string().max(1000)).max(20),
  weaknesses: z.array(z.string().max(1000)).max(20),
  suggestedProjectDirection: z.string().max(2000).optional(),
  suggestedInternalRoles: z.record(z.string().max(40), z.string().max(200)).optional(),
  warnings: z.array(z.string().max(1000)).max(20),
  source: z.enum(["deterministic", "ai"]),
})

const updateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  notes: z.string().max(1000).nullable().optional(),
  isFinal: z.boolean().optional(),
  // Marking a run final while another run is already final (and so carries
  // the live submissions and scores) is refused with 409 FINAL_EXISTS unless
  // the organiser sends this explicitly — the Runs tab asks first.
  replaceFinal: z.boolean().optional(),
  // Lets the Matching tab attach explanations to a run it auto-saved before
  // Claude had finished writing them. Filtered to the run's own teams.
  explanations: z.array(explanationSchema).max(200).optional(),
  // ISO 8601 with an explicit offset (either "Z" or a numeric offset like
  // "+03:00"), or null to remove the deadline (submissions stay open).
  // { offset: true } rejects an offset-less string like "2026-07-26T09:00"
  // from a bare <input type="datetime-local"> value — accepting that would
  // let `new Date(str)` parse it in the server's timezone (UTC on Vercel),
  // silently shifting an organiser's intended EAT deadline by hours. The UI
  // is responsible for converting to an offset-bearing string (Z or numeric)
  // before it ever reaches this endpoint.
  submissionsCloseAt: z
    .string()
    .datetime({
      offset: true,
      message:
        "Deadline must be a full date-time with a timezone offset, e.g. 2026-07-26T09:00:00+03:00 (or null to remove it).",
    })
    .nullable()
    .optional(),
  // Move (or unassign, or place an unassigned participant) one participant
  // within this run's roster from the admin desk. Handled as its own branch,
  // separate from the rename/finalize fields above — a request combining a
  // move with a rename would otherwise leave one half silently unapplied if
  // the other failed partway, and the two are never edited together in the UI.
  move: moveSchema.optional(),
  // Append a brand-new team to this run — see `handleAddTeam`. Its own branch
  // for the same reason `move` is.
  addTeam: addTeamSchema.optional(),
  // Set (or clear) one team's table number. Same "own branch" reasoning as
  // `move` — never combined with rename/finalize in the UI.
  table: tableSchema.optional(),
  // Correct one or more teams' trackKey after the fact — see
  // `handleSetTeamTracks`. Its own branch, same reasoning as `table`.
  setTeamTracks: setTeamTracksSchema.optional(),
  // Backfill missing table numbers across the whole run — see
  // `numberMissingTables`. Also its own branch, for the same reason.
  numberTables: z.literal(true).optional(),
  // Rename every numbered team after its table and track — see
  // `handleRenameTeamsByTable`. Its own branch, same reasoning as `numberTables`,
  // and the organiser's button sends it alone. `"table-only"` renames to just
  // "Table <n>" with no track suffix, for runs where the track label is wrong.
  renameTeamsByTable: z.union([z.boolean(), z.literal("table-only")]).optional(),
  // "Finalize teams" / "Unlock": set or clear `result.rosterLocked`. Its own
  // branch for the same reason `move` is — never combined with rename/finalize
  // in the UI, and a boolean (unlike `move`'s object) needs an explicit
  // `!== undefined` check below since `false` is a meaningful value here.
  lockRoster: z.boolean().optional(),
  // The published judge panel, as a whole-list replace. Its own branch for the
  // same reason `move` is, and checked with `!== undefined` below because `[]`
  // is meaningful here: it clears the panel.
  judges: z.array(judgeSchema).max(JUDGE_LIST_MAX).optional(),
  // How judges sign in for this run — see `handleSetJudgeSignIn`. Its own
  // branch for the same reason `judges` is: the toggle saves on its own, never
  // alongside a rename or the judge list.
  judgeSignIn: z.enum(["open", "roster"]).optional(),
  // The team presenting right now, or `{ teamId: null }` to clear the stage.
  // Its own branch for the same reason `table` is: the desk sets it on its own
  // during the demos, never alongside a rename or the judge list.
  onStage: onStageSchema.optional(),
  // Close (or reopen) judging, independent of publish — see
  // `handleCloseJudging`. Its own branch for the same reason `lockRoster` is:
  // `false` is meaningful (reopen), so it needs the explicit `!== undefined`
  // check below rather than the truthy check most branches use.
  closeJudging: z.boolean().optional(),
  // The organiser's own door count (e.g. from Luma) — see
  // `handleSetCheckedIn`. Its own branch for the same reason `closeJudging`
  // is: `null` is meaningful (clear a recorded count back to "none"), so it
  // needs the explicit `!== undefined` check below.
  checkedInRecorded: z.number().int().min(0).max(100000).nullable().optional(),
  // The judges' commendations, teamId to text, merged onto the published
  // snapshot — see `handleSetCommendations`. Its own branch like `judges`.
  commendations: commendationsSchema.optional(),
  // The organiser's showcase consent, teamId to boolean, merged onto the
  // published snapshot — see `handleSetShowcase`. Its own branch like
  // `commendations`.
  showcase: showcaseSchema.optional(),
})

/**
 * Update a run: rename/re-note, or mark it final. Marking final is an atomic
 * swap — the previous final in the cohort is unset in the same transaction, so
 * the "at most one final per cohort" rule can never be transiently violated.
 */
const patchRun = createHandler<typeof updateSchema, { id: string }>({
  resource: "impact-lab",
  action: "edit",
  schema: updateSchema,
  handler: async ({ request, user, params, body }) => {
    const { id } = params

    const existing = await prisma.impactLabMatchRun.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    if (body.move) {
      return handleMove(
        request,
        id,
        existing.cohort,
        body.move,
        existing.resultsPublishedAt !== null,
        user
      )
    }
    if (body.addTeam) {
      return handleAddTeam(
        request,
        id,
        existing.cohort,
        body.addTeam,
        existing.resultsPublishedAt !== null,
        user
      )
    }
    if (body.table) {
      return handleSetTable(request, id, body.table, user)
    }
    if (body.setTeamTracks) {
      return handleSetTeamTracks(request, id, body.setTeamTracks, user)
    }
    if (body.numberTables) {
      return handleNumberTables(request, id, user)
    }
    if (body.renameTeamsByTable) {
      return handleRenameTeamsByTable(
        request,
        id,
        existing.cohort,
        body.renameTeamsByTable === "table-only",
        user
      )
    }
    if (body.lockRoster !== undefined) {
      return handleLockRoster(request, id, body.lockRoster, user)
    }
    if (body.judges !== undefined) {
      return handleSetJudges(request, id, body.judges, user)
    }
    if (body.judgeSignIn !== undefined) {
      return handleSetJudgeSignIn(request, id, body.judgeSignIn, user)
    }
    if (body.onStage !== undefined) {
      return handleSetOnStage(request, id, body.onStage.teamId, user)
    }
    if (body.closeJudging !== undefined) {
      return handleCloseJudging(
        request,
        id,
        body.closeJudging,
        existing.resultsPublishedAt,
        user
      )
    }
    if (body.commendations !== undefined) {
      return handleSetCommendations(request, id, body.commendations, user)
    }
    if (body.showcase !== undefined) {
      return handleSetShowcase(request, id, body.showcase, user)
    }
    if (body.checkedInRecorded !== undefined) {
      return handleSetCheckedIn(
        request,
        id,
        existing.cohort,
        body.checkedInRecorded,
        user
      )
    }

    const { name, notes, isFinal, submissionsCloseAt, replaceFinal } = body

    // Published results were computed against the submissions as they stood at
    // the deadline. Reopening the window afterwards would let a team overwrite
    // the submission the judges scored (alpha scenario C, 2026-12-12).
    if (submissionsCloseAt !== undefined && existing.resultsPublishedAt) {
      return NextResponse.json(
        {
          success: false,
          error: "Results are published — the submission deadline can no longer change.",
          code: "RESULTS_PUBLISHED",
        },
        { status: 409 }
      )
    }

    const closeAtUpdate =
      submissionsCloseAt === undefined
        ? {}
        : { submissionsCloseAt: submissionsCloseAt ? new Date(submissionsCloseAt) : null }

    // Explanations may only describe teams that exist in this run's frozen result.
    let explanationsUpdate: Record<string, unknown> | undefined
    if (body.explanations) {
      const teams = (existing.result as { teams?: { id?: string }[] } | null)?.teams ?? []
      const teamIds = new Set(teams.map((t) => t.id))
      const kept = body.explanations.filter((e) => teamIds.has(e.teamId))
      if (kept.length > 0) {
        explanationsUpdate = { explanations: JSON.parse(JSON.stringify(kept)) }
      }
    }

    if (isFinal === true) {
      const approveCheck = await checkApiPermission("impact-lab", "approve")
      if (!approveCheck.authorized) return approveCheck.response

      // Swapping the final run detaches every submission and score written
      // against the current one. Name what would be left behind and make the
      // organiser say so (alpha scenario D, 2026-12-12).
      if (!existing.isFinal && !replaceFinal) {
        const currentFinal = await prisma.impactLabMatchRun.findFirst({
          where: { cohort: existing.cohort, isFinal: true, NOT: { id } },
          select: {
            id: true,
            name: true,
            resultsPublishedAt: true,
            _count: { select: { submissions: true, scores: true } },
          },
        })
        if (currentFinal) {
          const { submissions, scores } = currentFinal._count
          const carried =
            submissions > 0 || scores > 0
              ? ` It carries ${submissions} submission${submissions === 1 ? "" : "s"} and ${scores} score${scores === 1 ? "" : "s"} that would be detached from the new teams.`
              : ""
          return NextResponse.json(
            {
              success: false,
              error: `"${currentFinal.name}" is already the final run.${carried} Confirm the replacement to continue.`,
              code: "FINAL_EXISTS",
              currentFinal: {
                id: currentFinal.id,
                name: currentFinal.name,
                submissionCount: submissions,
                scoreCount: scores,
                resultsPublished: currentFinal.resultsPublishedAt !== null,
              },
            },
            { status: 409 }
          )
        }
      }

      try {
        await prisma.$transaction([
          prisma.impactLabMatchRun.updateMany({
            where: { cohort: existing.cohort, isFinal: true, NOT: { id } },
            data: { isFinal: false },
          }),
          prisma.impactLabMatchRun.update({
            where: { id },
            data: {
              isFinal: true,
              ...(name !== undefined ? { name } : {}),
              ...(notes !== undefined ? { notes } : {}),
              ...explanationsUpdate,
              ...closeAtUpdate,
            },
          }),
        ])
      } catch (error) {
        if ((error as { code?: string }).code === "P2002") {
          return NextResponse.json(
            { success: false, error: "Another run was just marked final. Refresh and try again." },
            { status: 409 }
          )
        }
        throw error
      }
    } else {
      await prisma.impactLabMatchRun.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(notes !== undefined ? { notes } : {}),
          ...(isFinal === false ? { isFinal: false } : {}),
          ...explanationsUpdate,
          ...closeAtUpdate,
        },
      })
    }

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: isFinal === true ? "APPROVE" : "UPDATE",
      entity: "ImpactLabMatchRun",
      entityId: id,
      changes: {
        ...(name ? { name } : {}),
        ...(isFinal !== undefined ? { isFinal } : {}),
        ...(submissionsCloseAt !== undefined ? { submissionsCloseAt } : {}),
      },
      ...getRequestMetadata(request),
    })

    const updated = await prisma.impactLabMatchRun.findUnique({ where: { id } })
    return NextResponse.json({ success: true, data: updated })
  },
})

/** A run-lock timeout answers 503 RUN_BUSY instead of an empty 500. */
export const PATCH = withRunLockBusyHandling(patchRun)

export const DELETE = createHandler<undefined, { id: string }>({
  resource: "impact-lab",
  action: "delete",
  handler: async ({ request, user, params }) => {
    const { id } = params
    const existing = await prisma.impactLabMatchRun.findUnique({
      where: { id },
      include: { _count: { select: { submissions: true, scores: true } } },
    })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    // Deleting a run cascades to its submissions and scores. The final run is
    // the one teams are submitting against, so it is never deletable in place
    // — un-final it (or mark another run final) first. A draft that still has
    // work attached needs the organiser to say they mean it (`?confirm=cascade`).
    // Alpha scenario D, 2026-12-12: the old handler deleted the live final with
    // 15 submissions on a single click.
    if (existing.isFinal) {
      return NextResponse.json(
        {
          success: false,
          error:
            "This is the final run — teams and submissions hang off it. Mark another run final (or un-final this one) before deleting it.",
          code: "FINAL_RUN",
        },
        { status: 409 }
      )
    }
    const { submissions, scores } = existing._count
    const confirmed = new URL(request.url).searchParams.get("confirm") === "cascade"
    if ((submissions > 0 || scores > 0) && !confirmed) {
      return NextResponse.json(
        {
          success: false,
          error: `This run still has ${submissions} submission${submissions === 1 ? "" : "s"} and ${scores} score${scores === 1 ? "" : "s"} attached. Deleting it removes them too.`,
          code: "RUN_HAS_WORK",
          submissionCount: submissions,
          scoreCount: scores,
        },
        { status: 409 }
      )
    }

    await prisma.impactLabMatchRun.delete({ where: { id } })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "ImpactLabMatchRun",
      entityId: id,
      changes: { name: existing.name, submissionsRemoved: submissions, scoresRemoved: scores },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, message: "Run deleted" })
  },
})
