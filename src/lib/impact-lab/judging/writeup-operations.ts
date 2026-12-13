import { z } from "zod"
import { generateObject } from "ai"
import { createAnthropic } from "@ai-sdk/anthropic"
import {
  AFRETEC_RUBRIC,
  IMPACT_LAB_RUBRIC,
  type JudgingRubric,
} from "@/lib/impact-lab/judging/judging"

const MODEL = "claude-sonnet-5"
const anthropic = createAnthropic()

/**
 * Criteria that can only be judged by watching, per rubric.
 *
 * Keyed by rubric id rather than by bare criterion key, because the two rubrics
 * do not name the live-observed things the same way: Impact Lab watches a
 * `demo` and a three-minute `presentation`; Afretec's panel watched a
 * `prototype` walkthrough and a slide deck.
 */
const LIVE_OBSERVED_KEYS: Readonly<Record<string, readonly string[]>> = {
  [IMPACT_LAB_RUBRIC.id]: ["demo", "presentation"],
  [AFRETEC_RUBRIC.id]: ["prototype", "presentation"],
}

function liveObservedCriteria(rubric: JudgingRubric) {
  const keys = new Set(LIVE_OBSERVED_KEYS[rubric.id] ?? [])
  return rubric.criteria.filter((c) => keys.has(c.key))
}

export type DraftSchema = z.ZodObject<{
  scores: z.ZodObject<Record<string, z.ZodNumber>>
  reasoning: z.ZodObject<Record<string, z.ZodString>>
}>

export function buildDraftSchema(rubric: JudgingRubric): DraftSchema {
  const liveOnly = new Set(liveObservedCriteria(rubric).map((c) => c.key))

  const scoreShape: Record<string, z.ZodNumber> = {}
  const reasoningShape: Record<string, z.ZodString> = {}
  for (const criterion of rubric.criteria) {
    scoreShape[criterion.key] = z.number().min(criterion.min).max(criterion.max)
    reasoningShape[criterion.key] = z
      .string()
      .describe(
        liveOnly.has(criterion.key)
          ? `Must state plainly that nothing was seen live for this, then say only what the writeup itself evidences about ${criterion.label} — confident writing is not evidence.`
          : "One sentence, grounded in what the submission says."
      )
  }

  return z.object({
    scores: z.object(scoreShape),
    reasoning: z.object(reasoningShape),
  })
}

/**
 * Recover a draft from a malformed generation instead of discarding it.
 *
 * Observed in production: the model occasionally serialises the entire result
 * into one string under a single key. Unwrap that shape (plus a stray code
 * fence) and re-validate against the real schema.
 */
export function salvageDraft(text: string): unknown {
  const stripped = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
  let parsed: unknown
  try {
    parsed = JSON.parse(stripped)
  } catch {
    return null
  }
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const values = Object.values(parsed as Record<string, unknown>)
    if (values.length === 1 && typeof values[0] === "string") {
      try {
        parsed = JSON.parse(values[0])
      } catch {
        // keep the outer object; validation below decides
      }
    }
  }
  return parsed
}

export function buildSystemPrompt(rubric: JudgingRubric): string {
  const liveOnly = liveObservedCriteria(rubric)
  const liveLabels = liveOnly.map((c) => `"${c.label}"`).join(", ")
  const liveSection = liveOnly.length
    ? `

These criteria could only be judged by watching, and nothing was watched: ${liveLabels}. For each of them, say plainly in the reasoning that nothing was seen live, then score only what the writeup itself demonstrates — what it claims is built and running versus what it says is mocked, planned, or aspirational. A team that writes convincingly about work that may not exist must not score the same as a team that showed it. Writing well and building or presenting well are different skills. When in doubt, score low and say why in the reasoning.`
    : ""

  return `You are drafting scores for a hackathon team that submitted written work but was never reached by a judge — no one saw a live demo or a live presentation. You are scoring against the ${rubric.label} rubric.

Score only what this submission evidences. If the writeup does not say something, that is evidence of absence, not a gap to fill in the team's favour. Never infer competence, never round up to be kind, and never let confident writing substitute for work that was never shown.${liveSection}

For every criterion, ground the score and the one-sentence reasoning in specific lines from the submission. Respect each criterion's own scale — they differ, and a criterion scored out of 4 is not scored out of 10. A human organiser reviews every number before it counts — your job is to give them an honest, well-reasoned starting point, not a final answer.

Return scores and reasoning as separate structured fields. Never serialise the whole result into a single string, and never wrap it in a code fence.`
}

export type WriteupSubmission = {
  projectName: string
  pitch: string
  description: string
  worksVsMocked: string
  claudeUsage: string
  track: string
  problemTackled: string
  repoUrl: string
  demoUrl: string | null
}

export function submissionAsRecord(s: WriteupSubmission): Record<string, string> {
  return {
    Pitch: s.pitch,
    Track: s.track,
    "Problem tackled": s.problemTackled,
    "What it does": s.description,
    "What works vs what is mocked": s.worksVsMocked,
    "How they used Claude": s.claudeUsage,
  }
}

export interface DraftResult {
  scores: Record<string, number>
  reasoning: Record<string, string>
}

export async function generateDraft(
  rubric: JudgingRubric,
  submission: { projectName: string; pitch: string; description: string; worksVsMocked: string; claudeUsage: string; track: string; problemTackled: string }
): Promise<DraftResult | null> {
  const criteria = rubric.criteria
    .map(
      (c) =>
        `- ${c.key} — ${c.label} (score ${c.min}–${c.max}): ${c.guidance}`
    )
    .join("\n")

  const prompt = `Score this team on these criteria (key — label (scale): guidance):
${criteria}

The team's submission:

Project: ${submission.projectName}
Track: ${submission.track}
One-line pitch: ${submission.pitch}
Problem tackled: ${submission.problemTackled}
What it does: ${submission.description}
What works vs what is mocked: ${submission.worksVsMocked}
How they used Claude: ${submission.claudeUsage}

No live demo and no live presentation were seen for this team.`

  const draftSchema = buildDraftSchema(rubric)
  const system = buildSystemPrompt(rubric)

  let draft: z.infer<DraftSchema> | null = null
  let lastError: unknown = null
  for (let attempt = 0; attempt < 2 && !draft; attempt += 1) {
    try {
      const { object } = await generateObject({
        model: anthropic(MODEL),
        schema: draftSchema,
        system,
        prompt,
        maxOutputTokens: 2_000,
      })
      draft = object
    } catch (error) {
      lastError = error
      const text =
        error instanceof Error && "text" in error
          ? (error as { text?: unknown }).text
          : undefined
      if (typeof text === "string") {
        const recovered = draftSchema.safeParse(salvageDraft(text))
        if (recovered.success) {
          console.warn("[judging/writeup] draft salvaged from malformed envelope")
          draft = recovered.data
        }
      }
    }
  }

  if (draft) {
    const rounded: Record<string, number> = {}
    for (const criterion of rubric.criteria) {
      const raw = draft.scores[criterion.key]
      rounded[criterion.key] = Math.min(
        criterion.max,
        Math.max(
          criterion.min,
          Math.round(typeof raw === "number" ? raw : criterion.min)
        )
      )
    }
    return { scores: rounded, reasoning: draft.reasoning }
  }

  console.error("[judging/writeup] draft generation failed", lastError)
  return null
}
