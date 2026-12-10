import { z } from "zod"
import { generateObject } from "ai"
import { createAnthropic } from "@ai-sdk/anthropic"
import { prisma } from "@/lib/prisma"
import { extractFrozenTeams } from "@/lib/impact-lab/teams/member"
import { readSettingsTracks } from "@/lib/impact-lab/teams/roster"
import {
  resolveTeamTrack,
  standings,
  trackLabelIndex,
  type JudgingRubric,
  type ScoreSheet,
} from "@/lib/impact-lab/judging/judging"
import { presentableJudgeNote, type TeamJudgeNote } from "@/lib/impact-lab/judging/reviews"

const MODEL = "claude-sonnet-5"
const anthropic = createAnthropic()

/** Teams drafted per generate call; the client calls again until none remain. */
export const GENERATE_BATCH = 4

export const reviewSchema = z.object({
  paragraphs: z
    .array(z.string().min(40))
    .min(3)
    .max(4)
    .describe(
      "Three to four short paragraphs, each two to four sentences, addressed to the team."
    ),
})

export const SYSTEM = `You are writing the review a hackathon team receives for their project, on behalf of Claude Community Kenya — the community that hosted Impact Lab: AI Mashinani. The judging panel returned scores but little written feedback, so this review is the community making sure every team receives real words about their work, not five numbers and silence.

You write as the community, never as a judge. Do not mention any judge, do not speculate about what the panel thought, and do not present any opinion as the panel's. The scores are context for you, not something to explain or defend — the team can already see their own numbers, so never quote or restate them.

Write three to four short paragraphs, addressed directly to the team as "you".

Ground every claim in what the team wrote. If a sentence could not be traced back to their own submission, cut it. If the submission does not say something, do not infer it — "your writeup does not say who runs this day to day" is honest feedback; guessing an answer for them is not. Name the specific thing they built and what is genuinely interesting or difficult about it. The test: the team should read this and know it could not have been written about any other project in the room.

Be honest about weaknesses, and kind in how you say it. Where a team openly said what was mocked or unfinished, treat that honesty as the professional act it is — acknowledge it plainly, then talk straight about the gap it reveals. A team that scored low still receives something useful and human: what the strongest idea in their submission is, and the one thing that most held it back. Never pad, never console, never perform enthusiasm.

End with one or two concrete next steps for this specific project — actions the team could start this week, drawn from what they said they built and where they said it stops. Not "keep going": name the step.

If the prompt includes a judge's handwritten note, your review will be shown directly beside that note. Do not repeat its advice, do not contradict it, and do not refer to it or its author — write feedback that stands on its own next to it.

Style: plain English, warm and direct, written for adults who built something. No Swahili words. No exclamation marks. No hype. No greeting and no sign-off — the page this appears on adds the signature. Use the project's name at most twice.`

export interface SubmissionRow {
  teamId: string
  projectName: string
  pitch: string
  description: string
  worksVsMocked: string
  claudeUsage: string
  track: string
  problemTackled: string
}

export interface TeamContext {
  submission: SubmissionRow
  teamName: string
  track: string
  criterionAverages: Record<string, number> | null
  writeupOnly: boolean
  judgeNote: string | null
}

export function buildPrompt(ctx: TeamContext, rubric: JudgingRubric): string {
  const s = ctx.submission

  const scoreLines = ctx.criterionAverages
    ? rubric.criteria.map((c) => {
        const value = ctx.criterionAverages?.[c.key]
        return `- ${c.label}: ${typeof value === "number" ? value.toFixed(1) : "—"} / ${c.max}`
      }).join("\n")
    : "This team was never scored."

  const basisLine = ctx.criterionAverages
    ? ctx.writeupOnly
      ? "These scores came from the written submission only — no judge reached their table for a live demo."
      : "These scores came from live demos at the team's table."
    : ""

  const noteBlock = ctx.judgeNote
    ? `\nA judge's handwritten note will be shown beside your review:\n"${ctx.judgeNote}"\n`
    : ""

  return `The team's submission:

Project: ${s.projectName}
Track: ${ctx.track}
One-line pitch: ${s.pitch}
Problem tackled: ${s.problemTackled}
What it does: ${s.description}
What works vs what is mocked: ${s.worksVsMocked}
How they used Claude: ${s.claudeUsage}

Panel averages per criterion, for your context only (never restate them):
${scoreLines}
${basisLine}
${noteBlock}`
}

export async function generateReview(ctx: TeamContext, rubric: JudgingRubric): Promise<string | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { object } = await generateObject({
        model: anthropic(MODEL),
        schema: reviewSchema,
        system: SYSTEM,
        prompt: buildPrompt(ctx, rubric),
        maxOutputTokens: 1_500,
      })
      return object.paragraphs.map((p) => p.trim()).join("\n\n")
    } catch (error) {
      console.error(
        `[impact-lab/reviews] generation attempt ${attempt + 1} failed for ${ctx.submission.projectName}`,
        error
      )
    }
  }
  return null
}

export async function loadFinalRun(cohort: string) {
  return prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, result: true, settings: true },
  })
}

export async function loadTeamContexts(
  runId: string,
  runResult: unknown,
  runSettings: unknown,
  rubric: JudgingRubric
) {
  const teams = extractFrozenTeams(runResult) ?? []
  const nameById = new Map(teams.map((t) => [t.id, t.name]))
  const teamById = new Map(teams.map((t) => [t.id, t]))
  const labelByKey = trackLabelIndex(readSettingsTracks(runSettings))
  const trackFor = (teamId: string): string =>
    resolveTeamTrack(teamById.get(teamId) ?? { name: nameById.get(teamId) ?? teamId }, labelByKey)

  const [submissions, scores] = await Promise.all([
    prisma.impactLabSubmission.findMany({
      where: { runId },
      select: {
        teamId: true,
        projectName: true,
        pitch: true,
        description: true,
        worksVsMocked: true,
        claudeUsage: true,
        track: true,
        problemTackled: true,
      },
    }),
    prisma.impactLabScore.findMany({
      where: { runId },
      select: {
        teamId: true,
        judgeName: true,
        scores: true,
        feedback: true,
        writeupOnly: true,
      },
    }),
  ])

  const table = standings(
    scores.map((s, i) => ({
      judgeEmail: String(i),
      teamId: s.teamId,
      sheet: (s.scores ?? {}) as ScoreSheet,
    })),
    rubric
  )
  const standingByTeam = new Map(table.map((t) => [t.teamId, t]))

  const writeupOnlyTeams = new Set<string>()
  const scoresByTeam = new Map<string, typeof scores>()
  for (const s of scores) {
    const list = scoresByTeam.get(s.teamId)
    if (list) list.push(s)
    else scoresByTeam.set(s.teamId, [s])
  }
  for (const [teamId, rows] of scoresByTeam) {
    if (rows.every((r) => r.writeupOnly)) writeupOnlyTeams.add(teamId)
  }

  const judgeNotesByTeam = new Map<string, TeamJudgeNote[]>()
  for (const s of scores) {
    const text = presentableJudgeNote(s.feedback)
    if (text === null) continue
    const list = judgeNotesByTeam.get(s.teamId) ?? []
    list.push({ judgeName: s.judgeName, text })
    judgeNotesByTeam.set(s.teamId, list)
  }

  const contextFor = (submission: SubmissionRow): TeamContext => ({
    submission,
    teamName: nameById.get(submission.teamId) ?? submission.teamId,
    track: trackFor(submission.teamId),
    criterionAverages: standingByTeam.get(submission.teamId)?.criterionAverages ?? null,
    writeupOnly: writeupOnlyTeams.has(submission.teamId),
    judgeNote:
      judgeNotesByTeam
        .get(submission.teamId)
        ?.map((n) => n.text)
        .join("\n") ?? null,
  })

  return { teams, nameById, submissions, judgeNotesByTeam, trackFor, contextFor }
}
