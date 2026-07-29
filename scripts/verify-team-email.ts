/**
 * Single-team email — verification harness.
 *
 * Follows scripts/verify-results.ts. What is asserted here is not arithmetic
 * but a containment property: the recipient set of a send is the members of
 * the one team an admin picked, and there is no input that widens it. The
 * bug this guards against mails 93 people by accident, so the resolver's
 * refusals are asserted rather than trusted.
 *
 * Run with: npm run verify:team-email
 */

import { hasPermission } from "../src/lib/rbac"
import {
  confirmTeamName,
  listTeamsForEmail,
  planTeamEmail,
  resolveTeamRecipients,
  selectOneTeam,
  validateMessage,
  MAX_BODY_LENGTH,
  MAX_SUBJECT_LENGTH,
  MAX_TEAM_RECIPIENTS,
  type FrozenTeam,
  type ParticipantRow,
} from "../src/lib/impact-lab/team-email"

let failures = 0

function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  ✓ ${message}`)
  } else {
    console.error(`  ✗ ${message}`)
    failures += 1
  }
}

// ─── Fixtures ────────────────────────────────────────────────────────────────
//
// Three teams, shaped like production: "table-13" is Elewa, the team that
// needed the correction email; the other two exist so that any leak across
// team boundaries has somewhere to leak from.

const teams: FrozenTeam[] = [
  { id: "table-12", name: "Table 12 — Kilimo (Agriculture)", memberIds: ["p1", "p2", "p3"] },
  { id: "table-13", name: "Table 13 — Elewa (Education)", memberIds: ["p4", "p5", "p6"] },
  { id: "table-14", name: "Table 14 — Afya (Health)", memberIds: ["p7", "p8"] },
]

const participants: ParticipantRow[] = [
  { id: "p1", fullName: "Alpha One", email: "alpha@example.com" },
  { id: "p2", fullName: "Bravo Two", email: "bravo@example.com" },
  { id: "p3", fullName: "Charlie Three", email: "charlie@example.com" },
  { id: "p4", fullName: "Delta Four", email: "delta@example.com" },
  { id: "p5", fullName: "Echo Five", email: "echo@example.com" },
  { id: "p6", fullName: "Foxtrot Six", email: "foxtrot@example.com" },
  { id: "p7", fullName: "Golf Seven", email: "golf@example.com" },
  { id: "p8", fullName: "Hotel Eight", email: "hotel@example.com" },
]

const ELEWA = "Table 13 — Elewa (Education)"
const OTHER_TEAM_EMAILS = ["alpha@example.com", "bravo@example.com", "charlie@example.com", "golf@example.com", "hotel@example.com"]

function plan(overrides: Partial<Parameters<typeof planTeamEmail>[0]> = {}) {
  return planTeamEmail({
    teams,
    teamId: "table-13",
    confirmTeamName: ELEWA,
    subject: "A correction to your Impact Lab results",
    body: "We got your project name wrong in yesterday's email. Sorry.",
    participants,
    ...overrides,
  })
}

// ─── Who may send ────────────────────────────────────────────────────────────
//
// The route gates on `checkApiPermission("impact-lab", "edit")`, which needs a
// session and cannot run here. `hasPermission` is the pure table underneath it,
// so the part that actually decides — which role holds "edit" — is asserted.

console.log("\nPermission to send")

assert(
  !hasPermission("MODERATOR", "impact-lab", "edit"),
  "MODERATOR (the judge sign-in role) does not hold edit on impact-lab, so the route refuses it"
)
assert(!hasPermission("MEMBER", "impact-lab", "edit"), "MEMBER does not hold edit on impact-lab")
assert(hasPermission("ADMIN", "impact-lab", "edit"), "ADMIN holds edit on impact-lab")
assert(hasPermission("SUPER_ADMIN", "impact-lab", "edit"), "SUPER_ADMIN holds edit on impact-lab")

// ─── Selecting a team ────────────────────────────────────────────────────────

console.log("\nSelecting a team")

const unknown = selectOneTeam(teams, "table-99")
assert(!unknown.ok, "an unknown teamId resolves to nothing")
assert(!unknown.ok && unknown.status === 400, "an unknown teamId is a 400, not a 5xx")
assert(!unknown.ok && unknown.code === "TEAM_NOT_FOUND", "an unknown teamId reports TEAM_NOT_FOUND")

assert(!selectOneTeam(teams, "").ok, "an empty teamId resolves to nothing")
assert(!selectOneTeam(teams, "   ").ok, "a whitespace-only teamId resolves to nothing")
assert(!selectOneTeam([], "table-13").ok, "no teams in the run resolves to nothing")

const picked = selectOneTeam(teams, "table-13")
assert(picked.ok, "a real teamId resolves")
assert(picked.ok && picked.team.id === "table-13", "it resolves to the team that was asked for")
assert(
  picked.ok && picked.team.memberIds.join(",") === "p4,p5,p6",
  "it carries that team's members and no others"
)

// A teamId equal to another team's *name*, or a prefix/suffix of a real id,
// must not match — the comparison is exact, never fuzzy.
assert(!selectOneTeam(teams, ELEWA).ok, "a team NAME passed as a teamId resolves to nothing")
assert(!selectOneTeam(teams, "table-1").ok, "a prefix of a real teamId resolves to nothing")
assert(selectOneTeam(teams, "table-13 ").ok, "a teamId with a trailing space still resolves (trimmed)")

// ─── The one that matters: no input reaches two teams ────────────────────────

console.log("\nNo input resolves to two teams")

// `extractFrozenTeams` validates memberIds only — it does NOT enforce unique
// team ids, so a run JSON holding the same id twice is representable. A
// `.find()` implementation returns the first and silently drops the second;
// that is precisely the failure mode this feature exists to make impossible.
const duplicateIdTeams: FrozenTeam[] = [
  { id: "table-13", name: "Table 13 — Elewa (Education)", memberIds: ["p4", "p5"] },
  { id: "table-13", name: "Table 13 — duplicate", memberIds: ["p1", "p7"] },
]
const ambiguous = selectOneTeam(duplicateIdTeams, "table-13")
assert(!ambiguous.ok, "two teams sharing an id is refused, not silently resolved to the first")
assert(
  !ambiguous.ok && ambiguous.code === "TEAM_AMBIGUOUS",
  "the duplicate-id refusal is reported as TEAM_AMBIGUOUS"
)
const ambiguousPlan = planTeamEmail({
  teams: duplicateIdTeams,
  teamId: "table-13",
  confirmTeamName: "Table 13 — Elewa (Education)",
  subject: "s",
  body: "b",
  participants,
})
assert(!ambiguousPlan.ok, "the full planner refuses duplicate ids too, however correct the rest of the input")

// Sweep every teamId the caller could possibly send — every real id, every
// team name, and a spread of hostile strings — and assert that no result ever
// contains a member of more than one team. This is the containment property
// stated as an exhaustive check rather than an argument.
const hostileIds = [
  ...teams.map((t) => t.id),
  ...teams.map((t) => t.name),
  "",
  " ",
  "*",
  "%",
  "table-",
  "table-1",
  "table-13,table-12",
  "table-13 table-12",
  "['table-12','table-13']",
  "table-13'; --",
  "..",
  "\n",
]
const memberOwner = new Map<string, string>()
for (const team of teams) {
  for (const memberId of team.memberIds) memberOwner.set(memberId, team.id)
}
let crossTeamLeaks = 0
let resolvedCount = 0
for (const candidate of hostileIds) {
  const result = planTeamEmail({
    teams,
    teamId: candidate,
    // Confirmation is deliberately whatever the matched team is named, so a
    // failure to contain is not masked by the confirm gate refusing first.
    confirmTeamName: teams.find((t) => t.id === candidate.trim())?.name ?? "",
    subject: "s",
    body: "b",
    participants,
  })
  if (!result.ok) continue
  resolvedCount += 1
  const owners = new Set(
    result.recipients.map((r) => memberOwner.get(r.participantId) ?? "unknown")
  )
  if (owners.size !== 1 || !owners.has(result.team.id)) crossTeamLeaks += 1
}
assert(resolvedCount === teams.length, `only the ${teams.length} real team ids resolved out of ${hostileIds.length} candidates`)
assert(
  crossTeamLeaks === 0,
  "across every candidate teamId, no resolution ever returned members of two different teams"
)

// And the direct statement of it: Elewa's send never contains another team.
const elewaPlan = plan()
assert(elewaPlan.ok, "the Elewa send plans successfully")
assert(
  elewaPlan.ok &&
    elewaPlan.recipients.every((r) => !OTHER_TEAM_EMAILS.includes(r.email)),
  "no address belonging to another team appears in the Elewa recipient list"
)
assert(
  elewaPlan.ok && elewaPlan.recipients.length === 3,
  "the Elewa send reaches exactly its 3 members"
)
assert(
  elewaPlan.ok &&
    elewaPlan.recipients.map((r) => r.email).join(",") ===
      "delta@example.com,echo@example.com,foxtrot@example.com",
  "the Elewa recipients are exactly its own members, in team order"
)

// Over-fetching participants (every participant in the cohort, not just the
// team's) must not widen the send — recipients come from walking memberIds,
// never from scanning the participant list.
const overfetched = resolveTeamRecipients(
  { id: "table-13", name: ELEWA, memberIds: ["p4", "p5", "p6"] },
  participants
)
assert(
  overfetched.ok && overfetched.recipients.length === 3,
  "handing the resolver every participant in the cohort still yields only that team's 3"
)

// ─── The type-to-confirm gate ────────────────────────────────────────────────

console.log("\nType-to-confirm")

assert(!plan({ confirmTeamName: "Table 12 — Kilimo (Agriculture)" }).ok, "another team's name is refused")
assert(!plan({ confirmTeamName: "" }).ok, "an empty confirmation is refused")
assert(!plan({ confirmTeamName: "Table 13" }).ok, "a partial team name is refused")
assert(
  !plan({ confirmTeamName: "table 13 — elewa (education)" }).ok,
  "a case-differing team name is refused"
)
const mismatch = plan({ confirmTeamName: "wrong" })
assert(!mismatch.ok && mismatch.code === "CONFIRM_MISMATCH", "a mismatch reports CONFIRM_MISMATCH")
assert(!mismatch.ok && mismatch.status === 400, "a mismatch is a 400")
assert(plan({ confirmTeamName: `  ${ELEWA}  ` }).ok, "surrounding whitespace is tolerated on an exact name")

assert(
  !confirmTeamName({ id: "x", name: "A", memberIds: [] }, "B").ok,
  "confirmTeamName refuses a mismatch on its own"
)

// A team whose frozen JSON has no usable name cannot be confirmed at all, so
// it is refused rather than compared against undefined.
const namelessTeams = [
  { id: "table-13", name: "", memberIds: ["p4"] },
] as unknown as FrozenTeam[]
assert(!selectOneTeam(namelessTeams, "table-13").ok, "a team with no name is refused, not confirmed against nothing")

// ─── The hard cap ────────────────────────────────────────────────────────────

console.log("\nRecipient cap")

const bigMemberIds = Array.from({ length: MAX_TEAM_RECIPIENTS + 1 }, (_, i) => `big-${i}`)
const bigTeams: FrozenTeam[] = [{ id: "big", name: "Big", memberIds: bigMemberIds }]
const oversize = selectOneTeam(bigTeams, "big")
assert(!oversize.ok, `a team listing ${MAX_TEAM_RECIPIENTS + 1} members is refused`)
assert(!oversize.ok && oversize.status === 422, "the oversize refusal is a 422")
assert(
  !oversize.ok && oversize.code === "TEAM_TOO_LARGE",
  "the cap trips on the member id list, before any participant query is issued"
)

const atCapIds = Array.from({ length: MAX_TEAM_RECIPIENTS }, (_, i) => `cap-${i}`)
assert(
  selectOneTeam([{ id: "cap", name: "Cap", memberIds: atCapIds }], "cap").ok,
  `a team of exactly ${MAX_TEAM_RECIPIENTS} is allowed — the cap is a backstop, not an off-by-one`
)

// The cap is asserted a second time on resolved addresses, so it also holds
// if a team's member ids were somehow bounded but the rows were not.
const capParticipants: ParticipantRow[] = Array.from(
  { length: MAX_TEAM_RECIPIENTS + 1 },
  (_, i) => ({ id: `over-${i}`, fullName: `Over ${i}`, email: `over${i}@example.com` })
)
const overResolved = resolveTeamRecipients(
  {
    id: "over",
    name: "Over",
    memberIds: capParticipants.map((p) => p.id),
  },
  capParticipants
)
assert(!overResolved.ok, "resolving more than the cap in addresses is refused")
assert(
  !overResolved.ok && overResolved.status === 422 && overResolved.code === "TOO_MANY_RECIPIENTS",
  "the address-level cap is a 422 TOO_MANY_RECIPIENTS"
)

// ─── Duplicates and gaps ─────────────────────────────────────────────────────

console.log("\nDuplicates and gaps")

const dupMembers = resolveTeamRecipients(
  { id: "t", name: "T", memberIds: ["p4", "p5"] },
  [
    { id: "p4", fullName: "Delta Four", email: "delta@example.com" },
    { id: "p5", fullName: "Delta Again", email: "DELTA@example.com" },
  ]
)
assert(
  dupMembers.ok && dupMembers.recipients.length === 1,
  "two rows sharing an address (case-insensitively) are mailed once, not twice"
)

const dupIdTeam = selectOneTeam([{ id: "t", name: "T", memberIds: ["p4", "p4", "p5"] }], "t")
assert(
  dupIdTeam.ok && dupIdTeam.team.memberIds.length === 2,
  "a member id listed twice on one team is deduplicated"
)

const gap = resolveTeamRecipients({ id: "t", name: "T", memberIds: ["p4", "gone"] }, participants)
assert(
  gap.ok && gap.recipients.length === 1 && gap.missingMemberIds.join(",") === "gone",
  "a member with no participant row is reported as missing, not silently dropped"
)

const allMissing = resolveTeamRecipients({ id: "t", name: "T", memberIds: ["gone"] }, participants)
assert(
  !allMissing.ok && allMissing.code === "NO_RECIPIENTS",
  "a team with nobody contactable is refused rather than sending to an empty list"
)

const blankEmail = resolveTeamRecipients({ id: "t", name: "T", memberIds: ["p4"] }, [
  { id: "p4", fullName: "Delta", email: "   " },
])
assert(!blankEmail.ok, "a blank email address counts as missing, not as a recipient")

// ─── The message ─────────────────────────────────────────────────────────────

console.log("\nSubject and body")

assert(!plan({ subject: "" }).ok, "an empty subject is refused")
assert(!plan({ subject: "   " }).ok, "a whitespace-only subject is refused")
assert(!plan({ body: "" }).ok, "an empty body is refused")
assert(!plan({ body: "  \n  " }).ok, "a whitespace-only body is refused")
assert(!plan({ subject: "s".repeat(MAX_SUBJECT_LENGTH + 1) }).ok, "an over-long subject is refused")
assert(!plan({ body: "b".repeat(MAX_BODY_LENGTH + 1) }).ok, "an over-long body is refused")
assert(plan({ subject: "s".repeat(MAX_SUBJECT_LENGTH) }).ok, "a subject at the limit is allowed")

const trimmed = validateMessage("  Hello  ", "  World  ")
assert(
  trimmed.ok && trimmed.subject === "Hello" && trimmed.body === "World",
  "subject and body are trimmed before use"
)

// ─── The picker ──────────────────────────────────────────────────────────────

console.log("\nPicker listing")

const listed = listTeamsForEmail(teams)
assert(listed.length === 3, "every team is offered in the picker")
assert(
  listed.every((t) => !("email" in t) && !("recipients" in t) && !("memberIds" in t)),
  "the picker listing carries no email addresses or member ids"
)
assert(
  !JSON.stringify(listed).includes("@"),
  "no address appears anywhere in the serialized picker listing"
)
assert(
  listed.find((t) => t.teamId === "table-13")?.recipientCount === 3,
  "the picker shows each team's headcount"
)

const malformed = [
  { id: "ok", name: "Ok", memberIds: ["p1"] },
  { id: "", name: "No id", memberIds: ["p2"] },
  { name: "No id field", memberIds: ["p3"] },
  { id: "no-members", name: "No members" },
] as unknown as FrozenTeam[]
assert(
  listTeamsForEmail(malformed).length === 1,
  "malformed entries are dropped from the picker rather than blanking it or throwing"
)

console.log(
  failures === 0 ? "\nALL CHECKS PASSED\n" : `\n${failures} CHECK(S) FAILED\n`
)
process.exit(failures === 0 ? 0 : 1)
