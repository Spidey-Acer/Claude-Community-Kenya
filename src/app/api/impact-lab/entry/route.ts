import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { getSessionUserId } from "@/lib/auth-helpers"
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
import { loadGuestStatus } from "@/lib/guest/guest-status"
import { prisma } from "@/lib/prisma"
import { formatForCohort, type ShortEntryFormat } from "@/lib/impact-lab/event-format"
import { validCohort } from "@/lib/impact-lab/event-lifecycle"
import { readLinkedSession, VOTE_COOKIE } from "@/lib/impact-lab/vote-access"
import { loadVoteContext, setShared } from "@/lib/impact-lab/vote-store"
import { getEventByCohort, type EventRecord } from "@/lib/impact-lab/event-store"
import { findTeamFor } from "@/lib/impact-lab/submission-state"
import {
  claimBuilder,
  createBuilder,
  entrySchema,
  entryState,
  fieldErrors,
  findBuilder,
  findBuilderById,
  identitySchema,
  loadEntry,
  loadEntryRun,
  NAME_MAX,
  renameSoloTeam,
  rotateKey,
  saveEntry,
  takeOverBuilder,
  type EntryRun,
  type EntryState,
  type SaveKey,
} from "@/lib/impact-lab/short-entry"

/**
 * One builder's entry on a short-entry night. No account needed: the event
 * code proves they are in the room, the cookie keeps their phone on their own
 * entry, and the edit code moves it to another phone. A signed-in confirmed
 * account needs none of the three for its own email: joining without the code
 * is for guests, opening a saved entry for any confirmed account.
 *
 * Anyone in the room can type anyone's email, so a join proves nothing. Until
 * an entry is saved, each join gives the row a new key and only the latest
 * one works; after that a join is refused.
 *
 * GET reads this phone's entry, PUT signs the phone in, POST saves the entry,
 * PATCH saves only who may read it, DELETE signs the phone out. Nobody can name an entry that is not
 * theirs: the participant always comes from the cookie, from an email
 * together with its edit code, or from a confirmed guest's own account.
 */

/**
 * Sized for a full room behind one venue IP. Opening, joining, saving, fixing
 * a typo and reloading is about ten requests each, all in the last ten minutes
 * before closing, so 150 people need 1,500; this is twice that.
 */
const ROOM_LIMIT: RateLimitConfig = { name: "impact-lab-entry", maxRequests: 3000, windowInSeconds: 600 }

/** Wrong event codes only, per address: right ones never count against a room. */
const WRONG_CODE_LIMIT: RateLimitConfig = { name: "impact-lab-entry-wrong-code", maxRequests: 300, windowInSeconds: 600 }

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
  /** The moment `state` was judged at. */
  now: Date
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
  const now = new Date()
  return {
    ok: true,
    context: { event, format, run, now, state: entryState(event, run?.closeAt ?? null, now, run?.openAt ?? null) },
  }
}

type Identity = z.infer<typeof identitySchema>

interface Account extends Identity {
  /** On this event's guest list, so entering needs no event code. */
  guest: boolean
}

/**
 * The signed-in account when it has proven its email address, else null. Any
 * failure is null too: the way in without an account must not depend on this.
 */
async function signedInAccount(event: EventRecord): Promise<Account | null> {
  try {
    const userId = await getSessionUserId()
    if (!userId) return null
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true, lastName: true, email: true, active: true, emailConfirmedAt: true },
    })
    if (!user?.active || !user.emailConfirmedAt) return null
    const name = `${user.firstName} ${user.lastName}`.trim().slice(0, NAME_MAX)
    const identity = identitySchema.safeParse({ name, email: user.email }).data
    if (!identity) return null
    const guest =
      event.publicEventId !== null && (await loadGuestStatus(userId, event.publicEventId)) === "guest"
    return { ...identity, guest }
  } catch (error) {
    console.error("Entry: the account check failed", error)
    return null
  }
}

/**
 * The account a request acts as. Null when this phone was last opened from the
 * emailed link of another address: that link proves the entry is theirs, and
 * an account they also hold here must not put an empty form in its place.
 */
async function actingAccount(event: EventRecord): Promise<Account | null> {
  const account = await signedInAccount(event)
  if (!account) return null
  const linked = await readLinkedSession(event.cohort)
  const held = linked ? await readEntrySession(event.cohort) : null
  if (!linked || held?.participantId !== linked) return account
  const row = await findBuilderById(event.cohort, linked)
  return !row || row.entryKey !== held.entryKey || row.email.toLowerCase() === account.email ? account : null
}

/**
 * Whose entry the page was showing when they pressed, when it says. Another
 * window of the same browser can have signed someone else in since, and then
 * neither an answer nor a save may land on that other person's entry.
 */
const actingSchema = z.object({ actingAs: z.string().max(254).transform((v) => v.trim().toLowerCase()) })

function shownSomeoneElse(body: unknown, email: string): NextResponse | null {
  const shown = actingSchema.safeParse(body)
  return shown.success && shown.data.actingAs !== email.toLowerCase()
    ? fail(409, "This browser has since opened another builder's entry. Nothing was saved. Reload the page to see whose it is.", { code: "ANOTHER_ENTRY" })
    : null
}

/** The row this phone's cookie names. `staleId` instead when its key has since changed. */
async function cookieBuilder(cohort: string, account: Account | null) {
  const session = await readEntrySession(cohort)
  const found = session ? await findBuilderById(cohort, session.participantId) : null
  // A confirmed account wins over a phone signed in for another email.
  const row = found && (!account || found.email.toLowerCase() === account.email) ? found : null
  const current = row !== null && row.entryKey === session?.entryKey
  return { builder: current ? row : null, staleId: row !== null && !current ? row.id : null }
}

/** The account's own row, when it may use it: as a guest, or because it has an entry. */
async function accountEntry(
  cohort: string,
  account: Account | null,
  format: ShortEntryFormat,
  run: EntryRun | null
) {
  if (!account) return null
  const id = await findBuilder(cohort, account.email)
  const mine = id ? await loadEntry(cohort, id, format, run) : null
  return account.guest || mine?.entry ? { account, id, mine } : null
}

/** The participant id for this identity, registered now if new. Null when that failed. */
async function registerBuilder(cohort: string, { name, email }: Identity): Promise<string | null> {
  const existing = (await findBuilder(cohort, email)) ?? (await createBuilder(cohort, { name, email }))
  // Null when another phone registered this email in between the two calls.
  return existing ?? (await findBuilder(cohort, email))
}

export async function GET(request: NextRequest) {
  const resolved = await resolveContext(request)
  if (!resolved.ok) return resolved.response
  const { event, format, run, state, now } = resolved.context

  const account = await actingAccount(event)
  const owned = await accountEntry(event.cohort, account, format, run)
  let mine: (Awaited<ReturnType<typeof loadEntry>> & { editCode: string }) | null = null
  let openedOnAnother = false
  if (owned) {
    // With nothing saved the account's name is shown, and there is no code yet.
    const row = owned.id && owned.mine?.entry ? await findBuilderById(event.cohort, owned.id) : null
    mine =
      owned.mine && row
        ? { ...owned.mine, name: owned.account.name, editCode: editCode(event.cohort, row.id, row.entryKey) }
        : { name: owned.account.name, email: owned.account.email, entry: null, shared: null, editCode: "" }
  } else {
    const { builder, staleId } = await cookieBuilder(event.cohort, account)
    openedOnAnother = staleId !== null
    const loaded = builder ? await loadEntry(event.cohort, builder.id, format, run) : null
    if (builder && loaded) mine = { ...loaded, editCode: editCode(event.cohort, builder.id, builder.entryKey) }
  }
  return NextResponse.json({
    success: true,
    state,
    // The form keeps time by this, not by the phone's clock.
    now: now.toISOString(),
    openAt: run?.openAt?.toISOString() ?? null,
    winner: run?.winner ?? null,
    closeAt: run?.closeAt?.toISOString() ?? null,
    mine,
    ...(owned ? { account: true } : {}),
    ...(openedOnAnother ? { openedElsewhere: true } : {}),
    ...(account ? { signedInAs: account.email } : {}),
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

  const account = await actingAccount(event)
  const owned = await accountEntry(event.cohort, account, format, run)
  const cookie = owned ? null : await cookieBuilder(event.cohort, account)
  if (!owned && !cookie?.builder) {
    return cookie?.staleId
      ? openedElsewhere(await loadEntry(event.cohort, cookie.staleId, format, run))
      : fail(401, "Start with your name, email and the event code.", { code: "SIGNED_OUT" })
  }

  const sent: unknown = await request.json().catch(() => null)
  const mixedUp = shownSomeoneElse(sent, owned ? owned.account.email : cookie!.builder!.email)
  if (mixedUp) return mixedUp
  const answers = entrySchema(format).safeParse(sent)
  if (!answers.success) {
    return fail(400, "Check the fields marked below.", { fields: fieldErrors(answers.error) })
  }

  let builder = cookie?.builder ?? null
  let key: SaveKey = { held: builder?.entryKey ?? null }
  if (owned) {
    // Registered only now, so a refused entry leaves no one on the roster.
    const id = owned.id ?? (await registerBuilder(event.cohort, owned.account))
    const row = id ? await findBuilderById(event.cohort, id) : null
    if (!row) return fail(503, "That did not save. Try again in a moment.")
    // Every account save writes the account's name, before placing: a new team takes it from the row.
    key = { set: await takeOverBuilder(row.id, owned.account.name) }
    builder = { ...row, name: owned.account.name }
  }
  if (!builder) return fail(503, "That did not save. Try again in a moment.")

  const entry = await saveEntry(event.cohort, builder.id, builder.email, answers.data, format, run, key)
  // Read afresh: whoever took the key may have saved, and placed the team, since this request began.
  if (entry === "elsewhere") {
    return openedElsewhere(await loadEntry(event.cohort, builder.id, format, await loadEntryRun(event.cohort)))
  }
  if (!entry) return fail(503, "That did not save. Try again in a moment.")
  if (owned) {
    // The entry is saved by now: a failed rename must not tell them otherwise.
    await renameSoloTeam(event.cohort, builder.id, builder.name).catch((error: unknown) => {
      console.error("Entry: saved, but the team was not renamed", error)
    })
  }
  const share = shareSchema.safeParse(sent)
  // Absent from a page opened before the question was on it: that leaves their answer as it is.
  const shared = share.success
    ? await saveShare(event.cohort, builder.id, share.data.share)
    : (run?.vote?.shared[findTeamFor(run.teams, builder.id)?.teamId ?? ""] ?? null)
  return NextResponse.json({
    success: true,
    mine: {
      name: builder.name,
      email: builder.email,
      entry,
      shared,
      editCode: editCode(event.cohort, builder.id, "set" in key ? key.set : key.held),
    },
    ...(account ? { account: true } : {}),
  })
}

const shareSchema = z.object({ share: z.boolean() })

/**
 * Save a builder's answer beside their entry. The entry is saved by then, so a
 * failure is not theirs to hear about as one: null means "not answered", and
 * the page asks again.
 */
async function saveShare(cohort: string, participantId: string, share: boolean): Promise<boolean | null> {
  try {
    const context = await loadVoteContext(cohort)
    const team = context?.vote && findTeamFor(context.teams, participantId)
    return team && (await setShared(context, team.teamId, share)) === null ? share : null
  } catch (error) {
    console.error("Entry: saved, but not who may read it", error)
    return null
  }
}

/**
 * Who may read a saved entry, on its own: it works after entries close too,
 * until the vote does.
 */
export async function PATCH(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const resolved = await resolveContext(request)
  if (!resolved.ok) return resolved.response
  const { event, format, run } = resolved.context
  const sent: unknown = await request.json().catch(() => null)
  const body = shareSchema.safeParse(sent)
  if (!body.success) return fail(400, "That did not save. Reload the page and try again.")

  const account = await actingAccount(event)
  const owned = await accountEntry(event.cohort, account, format, run)
  const builder = owned ? { id: owned.id, email: owned.account.email } : (await cookieBuilder(event.cohort, account)).builder
  const mixedUp = builder && shownSomeoneElse(sent, builder.email)
  if (mixedUp) return mixedUp
  const context = await loadVoteContext(event.cohort)
  const team = builder?.id && context ? findTeamFor(context.teams, builder.id) : null
  if (!context || !team) return fail(401, "Open your entry first.", { code: "SIGNED_OUT" })
  const refused = await setShared(context, team.teamId, body.data.share)
  if (refused === "closed") return fail(403, "Voting is closed, so this can no longer be shown.")
  if (refused) return fail(409, "Save your entry first.")
  return NextResponse.json({ success: true, shared: body.data.share })
}

/** Joining again is refused once an entry is saved, so it is only offered before that. */
function openedElsewhere(mine: { entry: unknown } | null): NextResponse {
  const error = mine?.entry
    ? "Your entry was opened on another device. What you typed here is still on this phone. Open it with the newest edit code, sign in, or ask an organiser."
    : "Your email was opened on another phone. What you typed is still here: join again, or sign in to your account, then send it."
  return fail(401, error, { code: "OPENED_ELSEWHERE" })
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

  // Anything else would set a cookie that this account then overrules.
  const account = await signedInAccount(event)
  const typed = (body as { email?: unknown } | null)?.email
  if (account && typeof typed === "string" && typed.trim().toLowerCase() !== account.email) {
    const error = `This phone is signed in as ${account.email}. Use that email, or sign out first.`
    return fail(409, error, { fields: { email: error } })
  }

  const reopening = typeof body === "object" && body !== null && "editCode" in body
  const signedIn = reopening
    ? await reopen(request, event.cohort, body)
    : state === "open"
      ? await join(request, event.cohort, format, run, body)
      : fail(403, NOT_SAVED[state], { code: "ENTRIES_CLOSED" })
  if (signedIn instanceof NextResponse) return signedIn
  const { id, entryKey } = signedIn

  const mine = await loadEntry(event.cohort, id, format, run)
  if (!mine) return fail(503, "That did not work. Try again in a moment.")
  const response = NextResponse.json({
    success: true,
    mine: { ...mine, editCode: editCode(event.cohort, id, entryKey) },
    ...(account ? { account: true } : {}),
  })
  response.cookies.set(ENTRY_COOKIE, encodeEntrySession(event.cohort, id, entryKey), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ENTRY_SESSION_MAX_AGE_SECONDS,
  })
  return response
}

type SignedIn = { id: string; entryKey: string | null }

/** The row and key for a builder joining with the event code, or the refusal. */
async function join(
  request: NextRequest,
  cohort: string,
  format: ShortEntryFormat,
  run: EntryRun | null,
  body: unknown
): Promise<SignedIn | NextResponse> {
  const identity = identitySchema.safeParse(body)
  if (!identity.success) {
    return fail(400, "Check the fields marked below.", { fields: fieldErrors(identity.error) })
  }
  const code = (body as { eventCode?: unknown }).eventCode
  if (typeof code !== "string" || !eventCodeMatches(cohort, code)) {
    const wrong = await rateLimit(request, WRONG_CODE_LIMIT)
    if (!wrong.success) return fail(429, "Too many wrong codes from this network. Ask an organiser.")
    return fail(401, "That event code is not right.", {
      fields: { eventCode: "That code is not right. It is eight digits, from the screen in the room or the message we sent you." },
    })
  }

  const id = await registerBuilder(cohort, identity.data)
  if (!id) return fail(503, "That did not work. Try again in a moment.")

  // An email with a saved entry opens only with its edit code, or from its
  // confirmed account. With nothing saved there is nothing to protect yet, and
  // the new key leaves whoever joined before with nothing.
  const entryKey = await claimBuilder(cohort, id)
  if (!entryKey) {
    return fail(409, "There is already an entry with this email. Open it with your edit code.", {
      code: "ENTRY_EXISTS",
    })
  }
  return { id, entryKey }
}

/** The row and key behind an email and its edit code, or the refusal. */
async function reopen(request: NextRequest, cohort: string, body: unknown): Promise<SignedIn | NextResponse> {
  const parsed = reopenSchema.safeParse(body)
  if (!parsed.success || !parsed.data.email) return fail(400, "Enter your email and your edit code.")
  const { email, editCode: typed } = parsed.data

  const guesses = await rateLimit(request, editCodeLimit(cohort, email))
  if (!guesses.success) return fail(429, "Too many tries for this email. Ask an organiser for the code.")

  // One message for both cases, so this cannot be used to learn who is here.
  const id = await findBuilder(cohort, email)
  const row = id ? await findBuilderById(cohort, id) : null
  const matched = row && editCodeMatches(cohort, row.id, row.entryKey, typed) ? row : null
  // Every use of a code makes a new one: only the latest phone holds the entry.
  const entryKey = matched ? await rotateKey(matched.id, matched.entryKey) : null
  return matched && entryKey ? { id: matched.id, entryKey } : fail(401, "That email and edit code do not match. A code works once. Use the newest one, or ask an organiser.")
}

/** Sign this phone out, for a phone or laptop two builders share. */
export async function DELETE(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const response = NextResponse.json({ success: true })
  // The voting cookie too, or the voting page would sign the same builder straight back in.
  for (const name of [ENTRY_COOKIE, VOTE_COOKIE]) response.cookies.set(name, "", { path: "/", maxAge: 0 })
  return response
}
