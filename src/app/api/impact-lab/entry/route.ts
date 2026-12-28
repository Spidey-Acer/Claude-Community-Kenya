import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, type RateLimitConfig } from "@/lib/rate-limit"
import {
  editCode,
  editCodeMatches,
  encodeEntrySession,
  ENTRY_COOKIE,
  ENTRY_SESSION_MAX_AGE_SECONDS,
  eventCodeMatches,
  readEntrySession,
} from "@/lib/impact-lab/entry-access"
import { formatForCohort, type ShortEntryFormat } from "@/lib/impact-lab/event-format"
import { validCohort } from "@/lib/impact-lab/event-lifecycle"
import { getEventByCohort, type EventRecord } from "@/lib/impact-lab/event-store"
import {
  createBuilder,
  entrySchema,
  entryState,
  fieldErrors,
  findBuilder,
  findBuilderById,
  identitySchema,
  loadEntry,
  loadEntryRun,
  saveEntry,
  type EntryRun,
  type EntryState,
} from "@/lib/impact-lab/short-entry"

/**
 * One builder's entry on a short-entry night. No account: the event code
 * proves they are in the room, the cookie keeps their phone on their own
 * entry, and the edit code moves it to another phone.
 *
 * GET reads this phone's entry, PUT signs the phone in, POST saves the entry,
 * DELETE signs the phone out. Nobody can name an entry that is not
 * theirs: the participant always comes from the cookie, or from an email
 * together with its edit code.
 */

/**
 * Sized for a full room behind one venue IP. Opening, joining, saving, fixing
 * a typo and reloading is about ten requests each, all in the last ten minutes
 * before closing, so 150 people need 1,500; this is twice that.
 */
const ROOM_LIMIT: RateLimitConfig = { name: "impact-lab-entry", maxRequests: 3000, windowInSeconds: 600 }

/** Guesses at one person's edit code. Keyed on the email, so a room is not affected. */
function editCodeLimit(cohort: string, email: string): RateLimitConfig {
  return {
    name: "impact-lab-entry-edit-code",
    maxRequests: 10,
    windowInSeconds: 900,
    identifier: () => `${cohort}:${email}`,
    // The key holds an email address; keep it out of the analytics store.
    analytics: false,
  }
}

const NOT_SAVED: Record<Exclude<EntryState, "open">, string> = {
  not_open: "Entries are not open yet. Ask an organiser.",
  closed: "Entries are closed. Ask an organiser if you need help.",
}

function fail(status: number, error: string, extra: Record<string, unknown> = {}): NextResponse {
  return NextResponse.json({ success: false, error, ...extra }, { status })
}

interface EntryContext {
  event: EventRecord
  format: ShortEntryFormat
  run: EntryRun | null
  state: EntryState
}

/** The event behind `?cohort=`, or the refusal to send. */
async function resolveContext(
  request: NextRequest
): Promise<{ ok: true; context: EntryContext } | { ok: false; response: NextResponse }> {
  const rl = await rateLimit(request, ROOM_LIMIT)
  if (!rl.success) {
    return { ok: false, response: fail(429, "Too many people saving at once. Try again in a moment.") }
  }
  const cohort = validCohort(request.nextUrl.searchParams.get("cohort"))
  const format = cohort ? formatForCohort(cohort).shortEntry : null
  const [event, run] =
    cohort && format ? await Promise.all([getEventByCohort(cohort), loadEntryRun(cohort)]) : [null, null]
  if (!event || !format) return { ok: false, response: fail(404, "There is no entry form for this event.") }
  return {
    ok: true,
    context: { event, format, run, state: entryState(event, run?.closeAt ?? null, new Date(), run?.openAt ?? null) },
  }
}

export async function GET(request: NextRequest) {
  const resolved = await resolveContext(request)
  if (!resolved.ok) return resolved.response
  const { event, format, run, state } = resolved.context

  const participantId = await readEntrySession(event.cohort)
  const mine = participantId ? await loadEntry(event.cohort, participantId, format, run) : null
  return NextResponse.json({
    success: true,
    state,
    openAt: run?.openAt?.toISOString() ?? null,
    closeAt: run?.closeAt?.toISOString() ?? null,
    mine: mine ? { ...mine, editCode: editCode(event.cohort, mine.email) } : null,
  })
}

/** Save this phone's entry. Safe to repeat: a retry after a lost reply writes the same row. */
export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const resolved = await resolveContext(request)
  if (!resolved.ok) return resolved.response
  const { event, format, run, state } = resolved.context
  if (state !== "open") return fail(403, NOT_SAVED[state], { code: "ENTRIES_CLOSED" })

  const participantId = await readEntrySession(event.cohort)
  const builder = participantId ? await findBuilderById(event.cohort, participantId) : null
  if (!builder) return fail(401, "Start with your name, email and the event code.", { code: "SIGNED_OUT" })

  const answers = entrySchema(format).safeParse(await request.json().catch(() => null))
  if (!answers.success) {
    return fail(400, "Check the fields marked below.", { fields: fieldErrors(answers.error) })
  }

  const entry = await saveEntry(event.cohort, builder.id, builder.email, answers.data, format, run)
  if (!entry) return fail(503, "That did not save. Try again in a moment.")
  return NextResponse.json({
    success: true,
    mine: {
      name: builder.name,
      email: builder.email,
      entry,
      editCode: editCode(event.cohort, builder.email),
    },
  })
}

const reopenSchema = z.object({
  email: z.string().max(254).transform((v) => v.trim().toLowerCase()),
  editCode: z.string().min(1).max(20),
})

/**
 * Sign this phone in, as a new builder (name, email, event code) or back into
 * an entry (email, edit code).
 *
 * A step of its own, before the save, because of the venue's internet: if one
 * request did both and its reply were lost, the builder would be left with a
 * saved entry, no cookie and no edit code, locked out of their own work.
 */
export async function PUT(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const resolved = await resolveContext(request)
  if (!resolved.ok) return resolved.response
  const { event, format, run, state } = resolved.context
  const body: unknown = await request.json().catch(() => null)

  const reopening = typeof body === "object" && body !== null && "editCode" in body
  const id = reopening
    ? await reopen(request, event.cohort, body)
    : state === "open"
      ? await join(event.cohort, format, run, body)
      : fail(403, NOT_SAVED[state], { code: "ENTRIES_CLOSED" })
  if (id instanceof NextResponse) return id

  const mine = await loadEntry(event.cohort, id, format, run)
  if (!mine) return fail(503, "That did not work. Try again in a moment.")
  const response = NextResponse.json({
    success: true,
    mine: { ...mine, editCode: editCode(event.cohort, mine.email) },
  })
  response.cookies.set(ENTRY_COOKIE, encodeEntrySession(event.cohort, id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ENTRY_SESSION_MAX_AGE_SECONDS,
  })
  return response
}

/** The participant id for a new builder, or the refusal. */
async function join(
  cohort: string,
  format: ShortEntryFormat,
  run: EntryRun | null,
  body: unknown
): Promise<string | NextResponse> {
  const identity = identitySchema.safeParse(body)
  if (!identity.success) {
    return fail(400, "Check the fields marked below.", { fields: fieldErrors(identity.error) })
  }
  const code = (body as { eventCode?: unknown }).eventCode
  if (typeof code !== "string" || !eventCodeMatches(cohort, code)) {
    return fail(401, "That event code is not right.", {
      fields: { eventCode: "That code is not right. It is on the screen in the room." },
    })
  }

  const { name, email } = identity.data
  const existing = (await findBuilder(cohort, email)) ?? (await createBuilder(cohort, { name, email }))
  // Null when another phone registered this email in between the two calls.
  const id = existing ?? (await findBuilder(cohort, email))
  if (!id) return fail(503, "That did not work. Try again in a moment.")

  // An email with a saved entry opens only with its edit code. Otherwise
  // anyone in the room could overwrite the entry of anyone whose email they
  // know. With nothing saved yet there is nothing to protect, and this is
  // someone whose first reply got lost.
  const mine = await loadEntry(cohort, id, format, run)
  if (mine?.entry) {
    return fail(409, "There is already an entry with this email. Open it with your edit code.", {
      code: "ENTRY_EXISTS",
    })
  }
  return id
}

/** The participant id behind an email and its edit code, or the refusal. */
async function reopen(request: NextRequest, cohort: string, body: unknown): Promise<string | NextResponse> {
  const parsed = reopenSchema.safeParse(body)
  if (!parsed.success || !parsed.data.email) return fail(400, "Enter your email and your edit code.")
  const { email, editCode: typed } = parsed.data

  const guesses = await rateLimit(request, editCodeLimit(cohort, email))
  if (!guesses.success) return fail(429, "Too many tries for this email. Ask an organiser for the code.")

  // One message for both cases, so this cannot be used to learn who is here.
  const id = editCodeMatches(cohort, email, typed) ? await findBuilder(cohort, email) : null
  return id ?? fail(401, "That email and edit code do not match.")
}

/** Sign this phone out, for a phone or laptop two builders share. */
export async function DELETE(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const response = NextResponse.json({ success: true })
  response.cookies.set(ENTRY_COOKIE, "", { path: "/", maxAge: 0 })
  return response
}
