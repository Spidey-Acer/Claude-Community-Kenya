import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({ prisma: { auditLog: { findMany: vi.fn() } } }))

import { prisma } from "@/lib/prisma"
import { getRecentChanges, redactChanges } from "../recent-changes"

const entry = (id: string, over = {}) => ({
  id, createdAt: new Date("2026-12-25T01:00:00Z"), userId: "u1", userName: "Org Person",
  action: "UPDATE", entity: "User", entityId: "cku123", changes: null, ...over,
})

beforeEach(() => {
  vi.mocked(prisma.auditLog.findMany).mockResolvedValue([] as never)
})
afterEach(() => vi.clearAllMocks())

const shown = (changes: unknown) =>
  redactChanges(changes).filter((f) => !("hidden" in f)).map((f) => f.field)
const hidden = (changes: unknown) => redactChanges(changes).filter((f) => "hidden" in f).map((f) => f.field)
const visitorId = "0b8e6f2a-91c4-4d7e-a3b1-5c6d7e8f9a0b"

// One row shape for each audit write in the code: [writer, changes, hidden fields].
// Every other field of the shape must be shown.
const ROWS: [string, Record<string, unknown>, string[]][] = [
  ["applications/[id]", { status: "APPROVED" }, []],
  ["comments/[commentId] update", { status: "HIDDEN" }, []],
  ["community/[id] update", { status: "APPROVED", title: "A project" }, []],
  ["community/[id] delete", { title: "A project" }, []],
  ["contact/[id] update", { status: { from: "UNREAD", to: "REPLIED" }, replyText: "Dear Jane" }, ["replyText"]],
  ["contact/[id] delete", { photoRemoval: true }, []],
  ["conversations result", { eventId: "ckev1", winner: "Some entry" }, ["winner"]],
  ["conversations result cleared", { eventId: "ckev1", result: "cleared" }, []],
  ["conversations/[eventId]", { eventId: "ckev1", fields: ["title", "venue"] }, []],
  ["conversations create", { eventId: "ckev1", eventTitle: "Nairobi meetup" }, []],
  ["db/migrations failed", { applied: ["20261225070000_job_runs"], failedAt: 2, error: "syntax" }, ["applied", "error"]],
  ["db/migrations", { applied: [] }, ["applied"]],
  ["demos/[id]", { status: "REJECTED" }, []],
  ["events guests", { mode: "replace", received: 40, deleted: 2, created: 38, updated: 0 }, []],
  ["events guests delete", { deleted: 40 }, []],
  ["guides, blog, events create or delete", { title: "Getting started" }, []],
  ["ideas/[id]", { status: "APPROVED" }, []],
  ["impact-lab events create", { cohort: "impact-lab-2026-07", organisationId: "ckorg1", name: "Lab", status: "DRAFT" }, ["name"]],
  ["impact-lab events update", { cohort: "impact-lab-2026-07", statusFrom: "DRAFT", statusTo: "LIVE", updatedFields: ["name"] }, []],
  ["explain", { teams: 12, usedFallback: false }, []],
  ["finals", { finals: "lock", teamIds: ["t1", "t2"] }, []],
  ["judging delete", { judgeId: "name:jane-doe", teamId: "t1", deleted: 3, cohort: "impact-lab-2026-07" }, ["judgeId"]],
  ["notify", { type: "onboarding", group: "all", recipients: 40, sent: 39, failed: 1 }, []],
  ["check-in", { checkedIn: true }, []],
  ["participant update", { fields: ["fullName"] }, []],
  ["participant delete", { fullName: "Jane Doe", email: "jane@example.com" }, ["fullName", "email"]],
  ["participant import", { imported: 3, updated: 1, unchanged: 0, failed: 0, dropped: 0 }, []],
  ["participant create", { fullName: "Jane Doe", email: "jane@example.com", cohort: "impact-lab-2026-07" }, ["fullName", "email"]],
  ["rematch", { rematch: true, frozenTeamCount: 1, trimmedTeamCount: 0, collapsedTeamCount: 0, newTeamCount: 2, droppedNoShowCount: 1, movedCount: 4 }, []],
  ["place unassigned", { placeUnassigned: true, maxTeamSize: 5, placedCount: 2, newTeamCount: 0, stillUnassignedCount: 0 }, []],
  ["results correct", { announcedTeamIds: ["t1"], announcedTrackWinnerIds: ["t2"], announcementMode: "podium", confirmPodium: true }, []],
  ["results email test", { test: true, ok: true }, []],
  ["results email", { cohort: "impact-lab-2026-07", batchSize: 50, sent: 50, failed: 0, remaining: 3 }, []],
  ["results publish", { announcedTeamIds: ["t1"], announcedTrackWinnerIds: [], announcementMode: "podium", confirmPodium: true, recipients: 90, allowUnscored: false, unrankedTeams: 0, confirmNoWinners: false, acknowledgeUnderJudged: true, acknowledgeTies: false }, []],
  ["reviews save", { cohort: "impact-lab-2026-07", action: "save", teamId: "t1" }, []],
  ["reviews generate", { cohort: "impact-lab-2026-07", action: "generate", teamId: "t1", forced: true }, []],
  ["reviews batch", { cohort: "impact-lab-2026-07", action: "generate-batch", generated: 5, remaining: 2, failed: ["Jane's app"] }, ["failed"]],
  ["rubric save", { cohort: "impact-lab-2026-07", action: "save", label: "R", scoring: "weighted", criteria: ["impact:1-5@2"], source: "custom" }, ["label", "scoring", "criteria", "source"]],
  ["rubric delete", { cohort: "impact-lab-2026-07", action: "revert-to-built-in" }, []],
  ["run move", { move: { participantId: "p1", fromTeamId: "t1", toTeamId: "t2" } }, []],
  ["run add team", { addTeam: { teamId: "t9", name: "Jane and co", memberIds: ["p1"], trackKey: "health" } }, ["addTeam.name"]],
  ["run table", { table: 4 }, []],
  ["run tracks", { setTeamTracks: [{ teamId: "t1", trackKey: "health" }] }, ["setTeamTracks"]],
  ["run number tables", { numberTables: true }, []],
  ["run rename", { renameTeamsByTable: { renamed: 4, tableOnly: false } }, []],
  ["run lock roster", { lockRoster: true }, []],
  ["run judges", { judges: ["Jane Doe"] }, ["judges"]],
  ["run judge sign-in", { judgeSignIn: true }, []],
  ["run on stage", { onStage: { teamId: "t1" } }, []],
  ["run close judging", { closeJudging: true }, []],
  ["run checked-in recorded", { checkedInRecorded: true }, []],
  ["run commendations", { commendations: { t1: "Jane was great" } }, ["commendations.t1"]],
  ["run showcase", { showcase: { t1: true } }, ["showcase.t1"]],
  ["run update", { name: "Run 2", isFinal: true, submissionsCloseAt: "2026-12-05T17:00:00+03:00" }, ["name"]],
  ["run delete, run create", { name: "Run 2", cohort: "impact-lab-2026-07" }, ["name"]],
  ["team showcase", { showcase: { t1: true }, by: "team" }, ["showcase.t1"]],
  ["submissions/[id]", { status: "SUBMITTED" }, []],
  ["moderation", { status: "APPROVED", kind: "question" }, []],
  ["partners/[id]", { status: { from: "NEW", to: "CONTACTED" } }, []],
  ["photos presign", { eventId: "ckev1", count: 12 }, []],
  ["question export", { status: "all", count: 9 }, []],
  ["question session create", { eventId: "ckev1", title: "Open questions" }, []],
  ["question session update", { title: "Open questions", prompt: "Ask away", isOpen: false }, ["prompt"]],
  ["reports/[id]", { status: "RESOLVED" }, []],
  ["change password", { field: "password", note: "Password changed by user" }, ["note"]],
  ["settings socials", { whatsapp: "https://chat.whatsapp.com/abc", discord: null }, ["whatsapp", "discord"]],
  ["settings stats", { discordMembers: 1, whatsappMembers: 2, linkedinMembers: 3, eventsHeld: 4, citiesActive: ["Nairobi"], resourceCount: 5, websiteStatus: "live" }, []],
  ["settings users/[id]", { role: { from: "MEMBER", to: "ADMIN" }, active: { from: true, to: false }, password: "Reset by admin" }, ["password"]],
  ["settings users create", { firstName: "Jane", lastName: "Doe", email: "jane@example.com", role: "ADMIN" }, ["firstName", "lastName", "email"]],
  ["upload", { folder: "events", url: "https://example.com/x.jpg" }, ["url"]],
  ["hidden photos", { hidden: true }, []],
  ["karibu chat", { audience: "developer", intent: "learn", experience: "new", visitorId }, ["visitorId"]],
  ["karibu scripted", { mode: "scripted", audience: "developer", experience: "new", visitorId }, ["visitorId"]],
  ["karibu skip", { mode: "skipped", visitorId }, ["visitorId"]],
]

describe("redactChanges", () => {
  it.each(ROWS)("%s", (_writer, changes, expected) => {
    expect(hidden(changes)).toEqual(expected)
    expect(shown(changes).length + expected.length).toBe(redactChanges(changes).length)
  })

  it("hides a field the code did not write before, whatever it is called", () => {
    expect(redactChanges({ sponsorId: "abc", inviteCode: "XYZ", flag: true, count2: 4, nested: { status: "OK" } })).toEqual(
      ["sponsorId", "inviteCode", "flag", "count2", "nested.status"].map((field) => ({ field, hidden: true })),
    )
    expect(JSON.stringify(redactChanges({ visitorId }))).not.toContain(visitorId)
  })

  it("shows from and to for a listed field only", () => {
    expect(redactChanges({ role: { from: "MEMBER", to: "ADMIN" }, nickname: { from: "a", to: "b" } })).toEqual([
      { field: "role", from: "MEMBER", to: "ADMIN" },
      { field: "nickname", hidden: true },
    ])
  })

  it("hides contact details in a listed field, ids included, and odd keys", () => {
    const changes = {
      title: "Ask jane@example.com", status: "call 0712.345.678", teamId: "254712345678",
      teamIds: ["t1", "0712-345-678"], "jane@example.com": true,
    }
    expect(shown(changes)).toEqual([])
    expect(hidden(changes)).toContain("(hidden)")
  })

  it("is empty for no changes", () => {
    expect(redactChanges(null)).toEqual([])
  })
})

describe("getRecentChanges", () => {
  it("never selects the address, browser or email of the person", async () => {
    await getRecentChanges({})
    const { select, orderBy, take } = vi.mocked(prisma.auditLog.findMany).mock.calls[0][0]!
    expect(Object.keys(select!).sort()).toEqual(["action", "changes", "createdAt", "entity", "entityId", "id", "userId", "userName"])
    expect(orderBy).toEqual([{ createdAt: "desc" }, { id: "desc" }])
    expect(take).toBe(51)
  })

  it("applies the filters and the cursor", async () => {
    await getRecentChanges({ person: "Org", kind: "Event", from: new Date("2026-12-01Z"), to: new Date("2026-12-02Z"), cursor: "abc", limit: 10 })
    expect(vi.mocked(prisma.auditLog.findMany).mock.calls[0][0]).toMatchObject({
      where: {
        entity: "Event",
        createdAt: { gte: new Date("2026-12-01Z"), lte: new Date("2026-12-02Z") },
        OR: [{ userId: "Org" }, { userName: { contains: "Org", mode: "insensitive" } }],
      },
      cursor: { id: "abc" }, skip: 1, take: 11,
    })
  })

  it("runs the contact check over the person and record ids", async () => {
    vi.mocked(prisma.auditLog.findMany).mockResolvedValue([
      entry("a", { userId: "0712345678", entityId: "254.712.345.678" }),
    ] as never)
    expect((await getRecentChanges({})).items[0]).toMatchObject({ person: { id: null }, recordId: null })
  })

  it("returns a next cursor only when there is more, and hides an email used as a name or id", async () => {
    vi.mocked(prisma.auditLog.findMany).mockResolvedValue([
      entry("a", { userName: "jane@example.com", entityId: "jane@example.com" }),
      entry("b"),
    ] as never)
    const page = await getRecentChanges({ limit: 1 })
    expect(page.nextCursor).toBe("a")
    expect(page.items).toEqual([
      { id: "a", at: "2026-12-25T01:00:00.000Z", person: { id: "u1", name: null }, action: "UPDATE", kind: "User", recordId: null, changes: [] },
    ])
    expect((await getRecentChanges({ limit: 2 })).nextCursor).toBeNull()
  })
})
