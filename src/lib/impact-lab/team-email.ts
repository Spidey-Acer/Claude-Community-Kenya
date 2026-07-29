/**
 * Impact Lab — one email, to one team.
 *
 * The pure half of the single-team sender: which team was picked, who is on
 * it, and whether the message is allowed to go out. No Prisma, no Next, so
 * `scripts/verify-team-email.ts` can exercise every refusal without a
 * database — the same split `results.ts` / `results-input.ts` use.
 *
 * The whole point of this module is a constraint, so it is worth stating
 * plainly: **nothing here can ever resolve more than one team.** The
 * guarantees that hold that up, in the order a reviewer should check them:
 *
 * 1. No exported function accepts an array of team ids, a predicate, or a
 *    filter. The only selector is a single `teamId: string`.
 * 2. `selectOneTeam` counts every id match instead of taking the first.
 *    `extractFrozenTeams` (member.ts) validates only that `memberIds` is a
 *    string array — it does not enforce that team ids are unique, so a run
 *    JSON holding two teams with the same id is representable. `.find()`
 *    would silently return the first and drop the second; counting refuses
 *    the ambiguity outright.
 * 3. The success arm of every result type holds one `team`, never `teams`.
 *    Recipients are built by walking that one team's `memberIds` and nothing
 *    else.
 * 4. A hard cap (`MAX_TEAM_RECIPIENTS`) trips before any send. Real teams are
 *    2–7 people; a larger set means the resolution went wrong, and the cap is
 *    the backstop that turns "went wrong" into a refusal rather than mail.
 */

/**
 * Ceiling on how many people one send may reach. Impact Lab teams are 2–7,
 * so this is a backstop and not a business rule: anything above it means the
 * recipient set did not come from one team, and the correct response is to
 * refuse rather than to deliver.
 */
export const MAX_TEAM_RECIPIENTS = 8

export const MAX_SUBJECT_LENGTH = 200
export const MAX_BODY_LENGTH = 8000

/**
 * A team as frozen into a run's `result` JSON. Structurally a subset of
 * `@/lib/matching` `Team`, so real run data is assignable — but declared
 * here so this module has no dependency on the matching engine.
 */
export interface FrozenTeam {
  id: string
  name: string
  memberIds: string[]
}

/** A participant row, as read from `impact_lab_participants`. */
export interface ParticipantRow {
  id: string
  fullName: string
  email: string
}

/** One resolved recipient. Produced only from a single team's `memberIds`. */
export interface TeamEmailRecipient {
  participantId: string
  fullName: string
  email: string
}

/** A team as offered in the picker. Deliberately carries no email addresses. */
export interface TeamEmailListEntry {
  teamId: string
  teamName: string
  recipientCount: number
}

/** The one team a request resolved to. Singular by construction. */
export interface SelectedTeam {
  id: string
  name: string
  /** Deduplicated, so a member listed twice is not mailed twice. */
  memberIds: string[]
}

export type TeamEmailErrorCode =
  | "TEAM_NOT_FOUND"
  | "TEAM_AMBIGUOUS"
  | "TEAM_MALFORMED"
  | "TEAM_TOO_LARGE"
  | "CONFIRM_MISMATCH"
  | "SUBJECT_REQUIRED"
  | "SUBJECT_TOO_LONG"
  | "BODY_REQUIRED"
  | "BODY_TOO_LONG"
  | "NO_RECIPIENTS"
  | "TOO_MANY_RECIPIENTS"

/**
 * A refusal. `status` is always 4xx — Cloudflare replaces 5xx responses with
 * its own HTML page, so the JSON body would never reach the admin panel.
 */
export interface TeamEmailRefusal {
  ok: false
  status: 400 | 422
  code: TeamEmailErrorCode
  error: string
}

function refuse(
  status: 400 | 422,
  code: TeamEmailErrorCode,
  error: string
): TeamEmailRefusal {
  return { ok: false, status, code, error }
}

/**
 * The teams available to the picker — ids, names and headcounts only.
 *
 * Returns no email addresses by design: the list endpoint is read by an admin
 * who has not yet chosen anyone, and there is no reason for 93 addresses to
 * cross the wire to render a dropdown. Malformed entries are dropped rather
 * than thrown on, so one bad row cannot blank the whole picker.
 */
export function listTeamsForEmail(teams: readonly FrozenTeam[]): TeamEmailListEntry[] {
  const entries: TeamEmailListEntry[] = []
  for (const team of teams) {
    if (typeof team.id !== "string" || team.id === "") continue
    if (typeof team.name !== "string") continue
    if (!Array.isArray(team.memberIds)) continue
    entries.push({
      teamId: team.id,
      teamName: team.name,
      recipientCount: new Set(team.memberIds).size,
    })
  }
  return entries
}

/**
 * Resolve exactly one team by id, or refuse.
 *
 * Counts matches across the whole list instead of returning the first: team
 * ids in a run's frozen JSON are not schema-enforced to be unique, and two
 * teams sharing an id must be an outright refusal, never a coin flip over
 * whose members get mailed.
 */
export function selectOneTeam(
  teams: readonly FrozenTeam[],
  teamId: string
): { ok: true; team: SelectedTeam } | TeamEmailRefusal {
  if (typeof teamId !== "string" || teamId.trim() === "") {
    return refuse(400, "TEAM_NOT_FOUND", "Pick a team first.")
  }

  const wanted = teamId.trim()
  let match: FrozenTeam | null = null
  let matchCount = 0
  for (const team of teams) {
    if (typeof team.id !== "string" || team.id !== wanted) continue
    match = team
    matchCount += 1
  }

  if (matchCount === 0 || match === null) {
    return refuse(400, "TEAM_NOT_FOUND", "That team is not in this run.")
  }
  if (matchCount > 1) {
    return refuse(
      400,
      "TEAM_AMBIGUOUS",
      `"${wanted}" matches ${matchCount} teams in this run. Refusing to guess which one to email.`
    )
  }

  // `name` gates the type-to-confirm check below, and `memberIds` is the only
  // source of recipients — neither may be trusted from unvalidated run JSON.
  if (typeof match.name !== "string" || match.name.trim() === "") {
    return refuse(400, "TEAM_MALFORMED", "That team has no name recorded, so it cannot be confirmed.")
  }
  if (!Array.isArray(match.memberIds) || match.memberIds.some((id) => typeof id !== "string")) {
    return refuse(400, "TEAM_MALFORMED", "That team's member list is malformed.")
  }

  const memberIds = [...new Set(match.memberIds.filter((id) => id !== ""))]

  // Tripped here, before the participant query is ever issued, so a team with
  // an absurd member list can never become an unbounded `IN (…)`.
  if (memberIds.length > MAX_TEAM_RECIPIENTS) {
    return refuse(
      422,
      "TEAM_TOO_LARGE",
      `That team lists ${memberIds.length} members. Impact Lab teams are 2–${MAX_TEAM_RECIPIENTS} — refusing to send.`
    )
  }

  return { ok: true, team: { id: match.id, name: match.name, memberIds } }
}

/**
 * The type-to-confirm gate, checked on the server rather than only in the UI.
 * Trimmed on both sides (an admin copying a team name picks up whitespace)
 * but otherwise exact — case included.
 */
export function confirmTeamName(
  team: SelectedTeam,
  confirmation: string
): { ok: true } | TeamEmailRefusal {
  if (typeof confirmation !== "string" || confirmation.trim() !== team.name.trim()) {
    return refuse(
      400,
      "CONFIRM_MISMATCH",
      "The confirmation does not match the team name exactly."
    )
  }
  return { ok: true }
}

/** The message itself: present, non-empty after trimming, and bounded. */
export function validateMessage(
  subject: string,
  body: string
): { ok: true; subject: string; body: string } | TeamEmailRefusal {
  const trimmedSubject = typeof subject === "string" ? subject.trim() : ""
  const trimmedBody = typeof body === "string" ? body.trim() : ""

  if (trimmedSubject === "") return refuse(400, "SUBJECT_REQUIRED", "Subject is required.")
  if (trimmedSubject.length > MAX_SUBJECT_LENGTH) {
    return refuse(400, "SUBJECT_TOO_LONG", `Subject must be ${MAX_SUBJECT_LENGTH} characters or fewer.`)
  }
  if (trimmedBody === "") return refuse(400, "BODY_REQUIRED", "Message body is required.")
  if (trimmedBody.length > MAX_BODY_LENGTH) {
    return refuse(400, "BODY_TOO_LONG", `Message must be ${MAX_BODY_LENGTH} characters or fewer.`)
  }

  return { ok: true, subject: trimmedSubject, body: trimmedBody }
}

export interface ResolvedRecipients {
  ok: true
  recipients: TeamEmailRecipient[]
  /**
   * Members of this team with no participant row — deleted, or purged with a
   * closed cohort. Surfaced rather than silently mailing fewer people than
   * the admin was shown.
   */
  missingMemberIds: string[]
}

/**
 * Turn one team's `memberIds` into addresses.
 *
 * Walks `team.memberIds` and looks each one up; it never scans `participants`
 * for anything else, so a row that belongs to another team cannot enter the
 * result even if the caller over-fetched. Order follows the team's own member
 * list so the UI shows a stable roster.
 */
export function resolveTeamRecipients(
  team: SelectedTeam,
  participants: readonly ParticipantRow[]
): ResolvedRecipients | TeamEmailRefusal {
  const byId = new Map<string, ParticipantRow>()
  for (const row of participants) byId.set(row.id, row)

  const recipients: TeamEmailRecipient[] = []
  const missingMemberIds: string[] = []
  const seenEmails = new Set<string>()

  for (const memberId of team.memberIds) {
    const row = byId.get(memberId)
    if (!row || typeof row.email !== "string" || row.email.trim() === "") {
      missingMemberIds.push(memberId)
      continue
    }
    // Two participant rows sharing an address would otherwise mail the same
    // person twice from one press.
    const key = row.email.trim().toLowerCase()
    if (seenEmails.has(key)) continue
    seenEmails.add(key)
    recipients.push({
      participantId: row.id,
      fullName: row.fullName,
      email: row.email.trim(),
    })
  }

  if (recipients.length === 0) {
    return refuse(400, "NO_RECIPIENTS", "No contactable members found on that team.")
  }
  // The backstop, asserted a second time on what would actually be mailed —
  // `selectOneTeam` bounds the ids, this bounds the addresses.
  if (recipients.length > MAX_TEAM_RECIPIENTS) {
    return refuse(
      422,
      "TOO_MANY_RECIPIENTS",
      `Resolved ${recipients.length} recipients for one team. Impact Lab teams are 2–${MAX_TEAM_RECIPIENTS} — refusing to send.`
    )
  }

  return { ok: true, recipients, missingMemberIds }
}

export interface TeamEmailPlan {
  ok: true
  team: SelectedTeam
  recipients: TeamEmailRecipient[]
  missingMemberIds: string[]
  subject: string
  body: string
}

/**
 * Everything the POST route must be satisfied about, in one call — so the
 * route contains no validation of its own to drift, and the harness can
 * exercise the exact decision the route makes.
 *
 * The signature is part of the safety argument: one `teamId`, one team out.
 * There is no overload taking a list, and adding one would have to change
 * this type.
 */
export function planTeamEmail(args: {
  teams: readonly FrozenTeam[]
  teamId: string
  confirmTeamName: string
  subject: string
  body: string
  participants: readonly ParticipantRow[]
}): TeamEmailPlan | TeamEmailRefusal {
  const selected = selectOneTeam(args.teams, args.teamId)
  if (!selected.ok) return selected

  const confirmed = confirmTeamName(selected.team, args.confirmTeamName)
  if (!confirmed.ok) return confirmed

  const message = validateMessage(args.subject, args.body)
  if (!message.ok) return message

  const resolved = resolveTeamRecipients(selected.team, args.participants)
  if (!resolved.ok) return resolved

  return {
    ok: true,
    team: selected.team,
    recipients: resolved.recipients,
    missingMemberIds: resolved.missingMemberIds,
    subject: message.subject,
    body: message.body,
  }
}
