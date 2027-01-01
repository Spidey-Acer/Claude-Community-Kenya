// Someone with the event code and a guest's email address must never end up
// reading or changing that guest's entry. The route and its library run for
// real; only the database is in memory. It undoes a failed transaction but
// does not model row locks.

import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const NIGHT = "impact-lab-season-finale-2026-12"
const EMAIL = "amani@example.test"

type Row = Record<string, unknown> & { id: string; email: string; fullName: string; entryKey?: string | null }
const db = vi.hoisted(() => ({
  parts: [] as Row[],
  subs: [] as Record<string, unknown>[],
  teams: [] as { id: string; name: string; memberIds: string[] }[],
  cookie: undefined as string | undefined,
  session: null as string | null,
  users: {} as Record<string, Record<string, unknown>>,
}))

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (db.cookie ? { value: db.cookie } : undefined) }) }))
vi.mock("@/lib/auth-helpers", () => ({ getSessionUserId: async () => db.session }))
vi.mock("@/lib/guest/guest-status", () => ({
  loadGuestStatus: async (id: string) => (db.users[id]?.listed === false ? "not-listed" : "guest"),
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }))
vi.mock("@/lib/impact-lab/event-store", () => ({
  getEventByCohort: async () => ({ cohort: NIGHT, status: "LIVE", publicEventId: "e1", tracks: [] }),
}))
vi.mock("@/lib/impact-lab/solo-team", () => ({
  ensureSoloTeams: async ({ participantIds }: { participantIds: string[] }) =>
    new Map(
      participantIds.map((id) => {
        let team = db.teams.find((t) => t.memberIds[0] === id)
        if (!team) {
          team = { id: `t-${id}`, name: db.parts.find((p) => p.id === id)!.fullName, memberIds: [id] }
          db.teams.push(team)
        }
        return [id, { runId: "r", teamId: team.id, teamName: team.name }]
      })
    ),
}))
vi.mock("@/lib/prisma", () => {
  type Where = { id?: string; entryKey?: string | null; cohort_email?: { email: string } }
  const find = (where: Where) =>
    db.parts.find((p) =>
      where.cohort_email
        ? p.email === where.cohort_email.email
        : p.id === where.id && (where.entryKey === undefined || (p.entryKey ?? null) === where.entryKey)
    )
  const byTeam = (teamId: string) => db.subs.find((s) => s.teamId === teamId)
  const prisma = {
    user: { findUnique: async ({ where }: { where: { id: string } }) => db.users[where.id] ?? null },
    $executeRaw: async () => 1,
    impactLabMatchRun: {
      findUnique: async () => ({ result: { teams: db.teams }, settings: {} }),
      update: async ({ data }: { data: { result: { teams: typeof db.teams } } }) => {
        db.teams = data.result.teams
      },
      findFirst: async () => ({ id: "r", result: { teams: db.teams }, submissionsOpenAt: null, submissionsCloseAt: null }),
    },
    impactLabParticipant: {
      findUnique: async ({ where }: { where: Where }) => find(where) ?? null,
      findFirst: async ({ where }: { where: Where }) => find(where) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { entryKey: null, ...data, id: `p${db.parts.length + 1}` } as Row
        db.parts.push(row)
        return row
      },
      update: async ({ where, data }: { where: Where; data: Record<string, unknown> }) => {
        const row = find(where)
        if (!row) throw Object.assign(new Error("no row"), { code: "P2025" })
        return Object.assign(row, data)
      },
    },
    impactLabSubmission: {
      updateMany: async ({ where, data }: { where: { teamId: string }; data: object }) => {
        const row = byTeam(where.teamId)
        if (row) Object.assign(row, data)
      },
      findUnique: async ({ where }: { where: { runId_teamId: { teamId: string } } }) =>
        byTeam(where.runId_teamId.teamId) ?? null,
      upsert: async ({ where, create, update }: { where: { runId_teamId: { teamId: string } }; create: object; update: object }) => {
        let row = byTeam(where.runId_teamId.teamId)
        if (row) Object.assign(row, update)
        else db.subs.push((row = { ...create } as Record<string, unknown>))
        return Object.assign(row, { updatedAt: new Date() })
      },
    },
    $transaction: async (work: (tx: unknown) => Promise<unknown>) => {
      const before = db.parts.map((p) => ({ ...p }))
      try {
        return await work(prisma)
      } catch (error) {
        db.parts.forEach((p, i) => Object.assign(p, before[i]))
        throw error
      }
    },
  }
  return { prisma }
})

import { editCode, eventCode } from "@/lib/impact-lab/entry-access"
import { saveEntry } from "@/lib/impact-lab/short-entry"
import { formatForCohort } from "@/lib/impact-lab/event-format"
import { GET, POST, PUT } from "../route"

const rq = (method: string, body?: unknown) =>
  new NextRequest(`http://localhost/api/impact-lab/entry?cohort=${NIGHT}`, {
    method,
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
const answers = (story: string) => ({ projectName: "Diary", story, fix: "b", workflow: "c", works: "d" })

/** One phone: its own cookie, and whoever is signed in on it. */
function phone(session: string | null = null, held?: string) {
  let cookie = held
  const act = async (request: NextRequest, handler: (r: NextRequest) => Promise<Response & { cookies?: unknown }>) => {
    db.cookie = cookie
    db.session = session
    const response = (await handler(request)) as import("next/server").NextResponse
    cookie = response.cookies.get("il_entry")?.value ?? cookie
    return { status: response.status, body: await response.json() }
  }
  return {
    cookie: () => cookie,
    join: (name = "Amani Test", email = EMAIL) =>
      act(rq("PUT", { name, email, eventCode: eventCode(NIGHT) }), PUT),
    reopen: (editCode: string, email = EMAIL) => act(rq("PUT", { email, editCode }), PUT),
    save: (story: string) => act(rq("POST", answers(story)), POST),
    read: () => act(rq("GET"), GET),
  }
}

/** The attacker tries all three ways in, after the owner has saved. */
async function expectShutOut(attacker: ReturnType<typeof phone>, code: string) {
  expect((await attacker.read()).body.mine).toBeNull()
  expect((await attacker.save("defaced")).status).toBe(401)
  expect((await phone().reopen(code)).status).toBe(401)
  expect((await attacker.join()).status).toBe(409)
  expect(db.subs.map((s) => s.problemTackled)).toEqual(["my story"])
}

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "test-secret")
  Object.assign(db, { parts: [], subs: [], teams: [], cookie: undefined, session: null })
  db.users = {
    guest: { firstName: "Amani", lastName: "Test", email: EMAIL, active: true, emailConfirmedAt: new Date() },
    unproven: { firstName: "Not", lastName: "Amani", email: EMAIL, active: true, emailConfirmedAt: null },
  }
})

describe("an early join with someone else's email", () => {
  it("is worth nothing once the guest joins without an account", async () => {
    const attacker = phone()
    const { body } = await attacker.join("Not Amani")
    const guest = phone()
    expect((await guest.join()).status).toBe(200)
    expect((await guest.save("my story")).status).toBe(200)
    await expectShutOut(attacker, body.mine.editCode)
  })

  it("is worth nothing once the confirmed guest saves, under the account's name", async () => {
    const attacker = phone()
    const { body } = await attacker.join("Not Amani")
    const saved = await phone("guest").save("my story")
    expect(saved.status).toBe(200)
    expect(saved.body.mine.name).toBe("Amani Test")
    expect(db.teams.map((t) => t.name)).toEqual(["Amani Test"])
    await expectShutOut(attacker, body.mine.editCode)
  })

  it("repeated before the guest saves, asks the guest to join again and then fails", async () => {
    const attacker = phone()
    await attacker.join("Not Amani")
    const guest = phone()
    await guest.join()
    const { body } = await attacker.join("Not Amani")

    const refused = await guest.save("my story")
    expect(refused.status).toBe(401)
    expect(refused.body.code).toBe("OPENED_ELSEWHERE")
    expect(refused.body.error).toMatch(/another phone.*join again/i)
    expect(db.subs).toEqual([])

    expect((await guest.join()).status).toBe(200)
    expect((await guest.save("my story")).status).toBe(200)
    await expectShutOut(attacker, body.mine.editCode)
  })

  it("does not survive the confirmed owner's save even if the attacker saved first", async () => {
    const attacker = phone()
    const { body } = await attacker.join("Not Amani")
    await attacker.save("planted")
    expect((await phone("guest").save("my story")).status).toBe(200)
    await expectShutOut(attacker, body.mine.editCode)
  })
})

describe("once an entry is saved", () => {
  it("a refused join leaves the owner's phone and edit code working", async () => {
    const owner = phone()
    await owner.join()
    const { body } = await owner.save("my story")
    expect((await phone().join()).status).toBe(409)
    expect((await owner.save("my story, better")).status).toBe(200)
    expect((await phone().reopen(body.mine.editCode)).status).toBe(200)
  })

  it("an account that never proved the address cannot open it", async () => {
    const owner = phone()
    await owner.join()
    await owner.save("my story")
    expect((await phone("unproven").read()).body.mine).toBeNull()
    expect((await phone("unproven").save("defaced")).status).toBe(401)
  })

  it("the confirmed account of that email opens it with no code", async () => {
    const owner = phone()
    await owner.join()
    await owner.save("my story")
    expect((await phone("guest").read()).body.mine.entry.story).toBe("my story")
  })
})

it("writes nothing when the key changed between the check and the save", async () => {
  await phone().join()
  const run = { id: "r", openAt: null, closeAt: null, teams: [], winner: null, vote: null }
  const format = formatForCohort(NIGHT).shortEntry!
  const result = await saveEntry(NIGHT, "p1", EMAIL, { ...answers("late"), link: null }, format, run, { held: "old" })
  expect(result).toBe("elsewhere")
  expect(db.subs).toEqual([])
})

describe("two people on one phone", () => {
  it("a confirmed account is not handed the entry this phone holds for another email", async () => {
    db.users.other = { firstName: "Other", lastName: "Person", email: "other@example.test", active: true, emailConfirmedAt: new Date() }
    const first = phone()
    await first.join()
    await first.save("my story")
    db.users.other.listed = false
    const shared = phone("other", first.cookie())
    const read = await shared.read()
    expect(read.body.mine?.email).not.toBe(EMAIL)
    await shared.save("defaced")
    expect(db.subs.find((s) => s.lastEditedByEmail === EMAIL)?.problemTackled).toBe("my story")
  })

  it("a signed-in account cannot join or reopen under another email", async () => {
    const shared = phone("guest")
    const joined = await shared.join("Baraka Test", "baraka@example.test")
    expect(joined.status).toBe(409)
    expect(joined.body.error).toContain(EMAIL)
    expect((await shared.reopen("AAAAAA", "baraka@example.test")).status).toBe(409)
    expect(db.parts).toEqual([])
  })
})

describe("reopening with the organiser's edit code", () => {
  it("shuts out whoever held the entry before, and shows the new code", async () => {
    const attacker = phone()
    await attacker.join("Not Amani")
    await attacker.save("planted")
    const fromOrganiser = editCode(NIGHT, "p1", db.parts[0].entryKey ?? null)

    const guest = phone()
    const opened = await guest.reopen(fromOrganiser)
    expect(opened.status).toBe(200)
    expect(opened.body.mine.editCode).not.toBe(fromOrganiser)
    expect((await guest.save("my story")).status).toBe(200)

    await expectShutOut(attacker, fromOrganiser)
    expect((await phone().reopen(opened.body.mine.editCode)).status).toBe(200)
  })
})

describe("a name an attacker typed", () => {
  it("is replaced by the account's own on every save, on the row, the team and the entry", async () => {
    const attacker = phone()
    await attacker.join("Not Amani")
    await attacker.save("planted")
    expect(db.teams[0].name).toBe("Not Amani")

    const guest = phone("guest")
    expect((await guest.read()).body.mine.name).toBe("Amani Test")
    const saved = await guest.save("my story")

    expect(saved.body.mine.name).toBe("Amani Test")
    expect(db.parts[0].fullName).toBe("Amani Test")
    expect(db.teams.map((t) => t.name)).toEqual(["Amani Test"])
    expect(db.subs[0].teamName).toBe("Amani Test")
  })

  it("leaves another team of the same name alone", async () => {
    db.teams.push({ id: "t-x", name: "Amani Test", memberIds: ["x"] })
    const attacker = phone()
    await attacker.join("Not Amani")
    await attacker.save("planted")
    await phone("guest").save("my story")
    expect(db.teams.map((t) => t.name)).toEqual(["Amani Test", "Amani Test 2"])
  })
})
