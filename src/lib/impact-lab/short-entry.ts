/**
 * The short entry form's server side: what an entry must contain, and saving
 * it as an ordinary participant, solo team and submission.
 *
 * Writing into the existing tables is the point. Judging, the admin tabs, the
 * exports and results already read them, so a typed entry needs none of those
 * to learn a new shape.
 */

import { z } from "zod"
import { prisma } from "@/lib/prisma"
import {
  zodSanitizeMultilineText,
  zodSanitizeString,
  zodSanitizeUrl,
} from "@/lib/input-sanitization"
import type { Team } from "@/lib/matching"
import type { EntryQuestion, ShortEntryFormat } from "./event-format"
import type { EventRecord } from "./event-store"
import { extractFrozenTeams } from "./member"
import { batched } from "./batched"
import { ensureSoloTeams, type SoloPlace } from "./solo-team"
import { isResultsSnapshot } from "./results"
import { findTeamFor, submissionWindow } from "./submission-state"

export const NAME_MAX = 80
export const PROJECT_NAME_MAX = 80
export const LINK_MAX = 500

export type EntryAnswers = Record<EntryQuestion["key"], string> & {
  projectName: string
  link: string | null
}

/** What the builder sees when they come back to their entry. */
export interface EntryView extends EntryAnswers {
  updatedAt: string
}

function requiredLine(max: number, message: string) {
  return z
    .string({ error: message })
    .max(max, `Keep this under ${max} characters.`)
    .transform(zodSanitizeString)
    .refine((v) => v !== "", { message })
}

/** Who is entering. Read only the first time; after that the cookie says. */
export const identitySchema = z.object({
  name: requiredLine(NAME_MAX, "Enter your name.").refine((v) => v.length >= 2, {
    message: "Enter your name.",
  }),
  email: z
    .string({ error: "Enter your email." })
    .max(254)
    .transform((v) => v.trim().toLowerCase())
    .pipe(z.email({ error: "Enter an email address like you@example.com." })),
})

/** The entry itself, built from the event's own questions and limits. */
export function entrySchema(format: ShortEntryFormat) {
  const answers = Object.fromEntries(
    format.questions.map((q) => [
      q.key,
      z
        .string({ error: "This one needs an answer." })
        .max(q.maxLength, `Keep this under ${q.maxLength} characters.`)
        .transform(zodSanitizeMultilineText(q.maxLength))
        .refine((v) => v !== "", { message: "This one needs an answer." }),
    ])
  )
  return z.object({
    projectName: requiredLine(PROJECT_NAME_MAX, "Give your build a name."),
    ...answers,
    link: z
      .string()
      .max(LINK_MAX)
      .optional()
      .transform((v) => (v ?? "").trim())
      .transform((v) => (v === "" || /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`))
      .transform((v) => (v === "" ? null : zodSanitizeUrl(v)))
      .refine((v) => v !== "", { message: "That link does not look right. Leave it empty if you have none." }),
  }) as unknown as z.ZodType<EntryAnswers>
}

/** First message per field, for showing errors next to the field. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "")
    if (key && !errors[key]) errors[key] = issue.message
  }
  return errors
}

/** What a request needs from the cohort's final run, read once and passed along. */
export interface EntryRun {
  id: string
  openAt: Date | null
  closeAt: Date | null
  teams: Team[]
  /** Set once results are published and the announcement named someone. */
  winner: Winner | null
}

export interface Winner {
  name: string
  projectName: string
}

/** Only what was announced: never the top score on its own, and no placing below first. */
function announcedWinner(snapshot: unknown, teams: Team[]): Winner | null {
  if (!isResultsSnapshot(snapshot)) return null
  const won = snapshot.overall[0] ?? snapshot.trackWinners.find((w) => w.basis === "announced")
  const team = won && teams.find((t) => t.id === won.teamId)
  return won && team ? { name: team.name, projectName: won.projectName } : null
}

/** The cohort's final run, or null when nobody has set one up yet. */
export async function loadEntryRun(cohort: string): Promise<EntryRun | null> {
  const run = await prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      result: true,
      submissionsOpenAt: true,
      submissionsCloseAt: true,
      resultsPublishedAt: true,
      resultsSnapshot: true,
    },
  })
  if (!run) return null
  const teams = extractFrozenTeams(run.result) ?? []
  return {
    id: run.id,
    openAt: run.submissionsOpenAt,
    closeAt: run.submissionsCloseAt,
    teams,
    winner: run.resultsPublishedAt ? announcedWinner(run.resultsSnapshot, teams) : null,
  }
}

export type EntryState = "not_open" | "open" | "closed"

/** Whether an entry can be saved now. DRAFT is not open yet; CLOSED and ARCHIVED are over. */
export function entryState(
  event: Pick<EventRecord, "status">,
  closeAt: Date | null,
  now: Date,
  openAt: Date | null = null
): EntryState {
  if (event.status === "DRAFT") return "not_open"
  if (event.status !== "LIVE") return "closed"
  if (submissionWindow(closeAt, now) === "closed") return "closed"
  return openAt && now < openAt ? "not_open" : "open"
}

/** A builder and their saved entry, or null when the participant is not in this cohort. */
export async function loadEntry(
  cohort: string,
  participantId: string,
  format: ShortEntryFormat,
  run: EntryRun | null
): Promise<{ name: string; email: string; entry: EntryView | null } | null> {
  const team = run && findTeamFor(run.teams, participantId)
  const [builder, row] = await Promise.all([
    findBuilderById(cohort, participantId),
    run && team
      ? prisma.impactLabSubmission.findUnique({
          where: { runId_teamId: { runId: run.id, teamId: team.teamId } },
        })
      : null,
  ])
  if (!builder) return null
  return {
    name: builder.name,
    email: builder.email,
    entry: row
      ? {
          projectName: row.projectName,
          link: row.demoUrl,
          updatedAt: row.updatedAt.toISOString(),
          ...(Object.fromEntries(format.questions.map((q) => [q.key, row[q.field]])) as Record<
            EntryQuestion["key"],
            string
          >),
        }
      : null,
  }
}

/** The participant id already holding this email in the cohort, or null. */
export async function findBuilder(cohort: string, email: string): Promise<string | null> {
  const row = await prisma.impactLabParticipant.findUnique({
    where: { cohort_email: { cohort, email } },
    select: { id: true },
  })
  return row?.id ?? null
}

/** A builder's name and email, or null when the id is not in this cohort. */
export async function findBuilderById(
  cohort: string,
  id: string
): Promise<{ id: string; name: string; email: string } | null> {
  const row = await prisma.impactLabParticipant.findFirst({
    where: { id, cohort },
    select: { id: true, fullName: true, email: true },
  })
  return row ? { id: row.id, name: row.fullName, email: row.email } : null
}

/**
 * Register a builder. Returns null when the email was taken in the meantime,
 * so two phones racing on one address cannot both be told it is theirs.
 */
export async function createBuilder(
  cohort: string,
  identity: { name: string; email: string }
): Promise<string | null> {
  try {
    const row = await prisma.impactLabParticipant.create({
      data: {
        cohort,
        fullName: identity.name,
        email: identity.email,
        primaryRole: "Builder",
        consentToMatch: false,
        consentToShareContact: false,
      },
      select: { id: true },
    })
    return row.id
  } catch (error) {
    if ((error as { code?: string })?.code === "P2002") return null
    throw error
  }
}

/** Prisma: no transaction slot in time / the transaction expired / write conflict. */
const BUSY_CODES = new Set(["P2024", "P2028", "P2034"])

/** Deadlock and serialization failure, which a raw query reports only in its message. */
const BUSY_MESSAGE = /`(40P01|40001)`/

function isBusy(error: unknown): boolean {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown }
  return BUSY_CODES.has(String(code)) || (typeof message === "string" && BUSY_MESSAGE.test(message))
}

/**
 * Run `work`, retrying when the database was merely busy.
 *
 * Teams live in one JSON document, so each first save queues on one row lock,
 * and at the closing minute dozens arrive together. Every step here is
 * idempotent, so a retry can only finish the job, never do it twice.
 */
export async function retryWhenBusy<T>(work: () => Promise<T>, attempts = 5): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await work()
    } catch (error) {
      if (attempt >= attempts || !isBusy(error)) throw error
      // Jittered, so the ones that collided do not all come back together.
      await new Promise((resolve) => setTimeout(resolve, 150 * attempt + Math.random() * 250))
    }
  }
}

/**
 * Builders waiting to be placed, per event. Teams live in one JSON document
 * behind one lock, so placing 80 people one at a time is 80 turns at that
 * lock. Whoever arrives while a turn is running goes into the next one
 * together. Per server instance; between instances the row lock still decides.
 */
const queues = new Map<string, (participantId: string) => Promise<SoloPlace | undefined>>()

function placeBuilder(cohort: string, participantId: string): Promise<SoloPlace | undefined> {
  let queue = queues.get(cohort)
  if (!queue) {
    // No tracks: a short-entry night puts everyone in its one group.
    queue = batched((participantIds) => ensureSoloTeams({ cohort, participantIds, tracks: [] }))
    queues.set(cohort, queue)
  }
  return queue(participantId)
}

/** Create or update one builder's entry. Returns null when they could not be placed. */
export async function saveEntry(
  cohort: string,
  participantId: string,
  email: string,
  answers: EntryAnswers,
  format: ShortEntryFormat,
  run: EntryRun | null
): Promise<EntryView | null> {
  const known = run && findTeamFor(run.teams, participantId)
  return retryWhenBusy(async () => {
    const team = run && known ? { runId: run.id, ...known } : await placeBuilder(cohort, participantId)
    if (!team) return null

    const byField = Object.fromEntries(format.questions.map((q) => [q.field, answers[q.key]])) as Record<
      EntryQuestion["field"],
      string
    >
    const data = {
      ...byField,
      projectName: answers.projectName,
      demoUrl: answers.link,
      lastEditedByEmail: email,
    }
    const saved = await prisma.impactLabSubmission.upsert({
      where: { runId_teamId: { runId: team.runId, teamId: team.teamId } },
      create: {
        ...data,
        cohort,
        runId: team.runId,
        teamId: team.teamId,
        teamName: team.teamName,
        track: format.groupLabel,
        description: "",
        repoUrl: "",
        createdByEmail: email,
      },
      update: data,
      select: { updatedAt: true },
    })
    return { ...answers, updatedAt: saved.updatedAt.toISOString() }
  })
}
