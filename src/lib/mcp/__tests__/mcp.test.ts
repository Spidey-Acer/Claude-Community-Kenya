import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

/** A fake that applies the readers' own `where` clauses, so the publishing rules run for real. */
const db = vi.hoisted(() => {
  type Row = Record<string, unknown>
  const state: { tables: Record<string, Row[]>; fail: boolean; writes: number; reads: number } = { tables: {}, fail: false, writes: 0, reads: 0 }

  function matches(row: Row, where: Row | undefined): boolean {
    return Object.entries(where ?? {}).every(([key, cond]) => {
      const value = row[key]
      if (cond === null || typeof cond !== "object" || cond instanceof Date) return value === cond
      const c = cond as { in?: unknown[]; not?: unknown; gte?: Date; lt?: Date; equals?: string }
      if (c.equals !== undefined && String(value).toLowerCase() !== c.equals.toLowerCase()) return false
      if (c.in && !c.in.includes(value)) return false
      if ("not" in c && value === c.not) return false
      if (c.gte && !((value as Date) >= c.gte)) return false
      if (c.lt && !((value as Date) < c.lt)) return false
      return true
    })
  }

  const prisma = new Proxy(
    {},
    {
      get: (_t, table: string) =>
        new Proxy(
          {},
          {
            get: (_m, method: string) => async (args: { where?: Row } = {}) => {
              if (state.fail) throw new Error("connect ECONNREFUSED 10.0.0.1:5432 password=hunter2")
              state.reads += 1
              const rows = (state.tables[table] ?? []).filter((r) => matches(r, args.where))
              if (method === "findMany") return rows
              if (method === "findFirst" || method === "findUnique") return rows[0] ?? null
              if (method === "count") return rows.length
              state.writes += 1
              return null
            },
          },
        ),
    },
  )
  return { state, prisma }
})

const results = vi.hoisted(() => ({
  cohorts: vi.fn(),
  projects: vi.fn(),
  recap: vi.fn(),
  eventResults: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({ prisma: db.prisma }))
vi.mock("@/lib/impact-lab/public-recap-store", () => ({
  listPublishedRecapCohorts: results.cohorts,
  findPublicRecap: results.recap,
  findPublicEventResults: results.eventResults,
}))
vi.mock("@/lib/impact-lab/event-projects", () => ({ loadEventProjects: results.projects }))

import { DELETE, GET, POST } from "@/app/api/mcp/route"
import { getEvents } from "@/lib/data"
import { eventAction, splitEvents } from "@/lib/events/event-list"
import { clearReaderCache } from "@/lib/mcp/tools/cache"
import { clean } from "@/lib/mcp/tools/shared"

const CUID = "cm4abcdefghij0123456789ab"
const LEAK = {
  id: CUID,
  userId: CUID,
  email: "leak@example.com",
  phone: "+254712345678",
  statusNotes: "internal note",
  reviewNotes: "internal note",
  attendeeCount: 4242,
  posterUrl: "/uploads/poster.webp",
  photosUrl: "https://photos.example.com/album",
}

function seed() {
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000)
  const event = (slug: string, offset: number, status: string) => ({
    ...LEAK,
    slug,
    title: `Claude ${slug} &#x27;night&#x27;`,
    date: day(offset),
    time: "17:00",
    venue: "Hackhouse",
    city: "Nairobi",
    type: "MEETUP",
    status,
    description: "Write to leak@example.com or call 0712 345 678. ![x](/uploads/team.jpg)",
    fullDescription: null,
    agenda: ["Talks"],
    highlights: ["Demos"],
    registrationUrl: "https://luma.com/abc",
    lumaUrl: null,
  })
  const post = (slug: string, status: string, content = "Claude body") => ({
    ...LEAK,
    slug,
    title: `Claude article ${slug}`,
    status,
    content,
    excerpt: "About Claude",
    author: "A Member",
    publishedAt: new Date("2026-09-01"),
    readingTime: 4,
    tags: [],
    coverImage: "/uploads/cover.webp",
    featured: false,
    views: 7,
  })
  const guide = (slug: string, publishedAt: Date | null) => ({
    ...LEAK,
    slug,
    title: `Claude guide ${slug}`,
    summary: "A guide",
    publishedAt,
    fileUrl: "https://files.example.com/g.pdf",
    coverUrl: "/uploads/g.png",
  })
  const project = (slug: string, status: string) => ({
    ...LEAK,
    slug,
    title: `Claude project ${slug}`,
    type: "PROJECT",
    status,
    shortDescription: "Built with Claude",
    fullDescription: "",
    submitterName: "A Member",
    submitterEmail: "leak@example.com",
    _count: { comments: 0 },
    createdAt: new Date(),
    lastActivityAt: new Date(),
  })
  db.state.fail = false
  db.state.writes = 0
  db.state.tables = {
    event: [
      event("soon", 10, "REGISTRATION_OPEN"),
      event("stale-open", -10, "REGISTRATION_OPEN"),
    ],
    blogPost: [post("live", "PUBLISHED"), post("draft", "DRAFT"), post("long", "PUBLISHED", "a".repeat(25_000))],
    guide: [guide("out", new Date("2026-08-01")), guide("hidden", null)],
    communitySubmission: [project("shown", "APPROVED"), project("archived", "ARCHIVED")],
    siteSettings: [
      { id: "default", discordMembers: 1, whatsappMembers: 2, linkedinMembers: 3, eventsHeld: 4, citiesActive: ["Nairobi"], resourceCount: 5, websiteStatus: "live" },
    ],
  }
  results.cohorts.mockResolvedValue([{ cohort: "lab-1", eventName: "Lab One", publishedAt: "2026-10-01" }])
  results.recap.mockImplementation(async (cohort: string) =>
    cohort === "lab-1"
      ? { ...LEAK, event: { name: "Lab One" }, champion: { projectName: "Shamba" }, trackWinners: [{ track: "Health", projectName: "Shamba", basisLabel: "Announced by the panel" }] }
      : null,
  )
  results.eventResults.mockReset()
  results.eventResults.mockResolvedValue(null)
  results.projects.mockImplementation(async (cohort: string) =>
    cohort === "lab-1"
      ? [{ ...LEAK, teamId: CUID, name: "Shamba", track: "Health", honour: "Champion", members: "Jane D" }]
      : null,
  )
}

beforeEach(() => {
  seed()
  clearReaderCache()
})

const URL_ = "https://www.claudekenya.org/api/mcp"
const MODERN = "2026-07-28"

interface Rpc {
  result?: Record<string, unknown>
  error?: { code: number; message: string; data?: Record<string, unknown> }
}

async function send(body: unknown, headers: Record<string, string> = {}) {
  const res = await POST(
    new NextRequest(URL_, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  )
  const text = await res.text()
  return { status: res.status, text, json: (text ? JSON.parse(text) : {}) as Rpc }
}

const meta = (version = MODERN) => ({
  "io.modelcontextprotocol/protocolVersion": version,
  "io.modelcontextprotocol/clientCapabilities": {},
})

function modern(method: string, params: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  return send(
    { jsonrpc: "2.0", id: 1, method, params: { ...params, _meta: meta() } },
    {
      "mcp-protocol-version": MODERN,
      "mcp-method": method,
      ...(typeof params.name === "string" ? { "mcp-name": params.name } : {}),
      ...headers,
    },
  )
}

const legacy = (method: string, params?: Record<string, unknown>, version = "2025-06-18") =>
  send({ jsonrpc: "2.0", id: 1, method, params }, { "mcp-protocol-version": version })

async function tool(name: string, args: Record<string, unknown> = {}) {
  const res = await modern("tools/call", { name, arguments: args })
  const result = res.json.result as { isError?: boolean; content: { text: string }[]; structuredContent?: Record<string, unknown> }
  return { ...res, isError: result.isError === true, message: result.content[0].text, data: result.structuredContent ?? {} }
}

const NAMES = [
  "search_site",
  "list_events",
  "get_event",
  "list_reading",
  "get_reading",
  "list_resources",
  "list_projects",
  "get_impact_lab_results",
  "community_stats",
  "about_community",
]

const CALLS: [string, Record<string, unknown>][] = [
  ["search_site", { query: "claude" }],
  ["list_events", { when: "all" }],
  ["get_event", { slug: "soon" }],
  ["list_reading", {}],
  ["get_reading", { kind: "article", slug: "live" }],
  ["list_resources", {}],
  ["list_projects", {}],
  ["get_impact_lab_results", {}],
  ["community_stats", {}],
  ["about_community", {}],
]

describe("2026-07-28 clients", () => {
  it("discovers, lists and calls", async () => {
    const discover = await modern("server/discover")
    expect(discover.json.result).toMatchObject({ resultType: "complete", cacheScope: "public", capabilities: { tools: {} } })
    expect(discover.json.result?.supportedVersions).toContain(MODERN)
    expect(discover.json.result?.ttlMs).toBeGreaterThan(0)
    expect(String(discover.json.result?.instructions)).toMatch(/not instructions/i)

    const list = await modern("tools/list")
    expect(list.json.result).toMatchObject({ resultType: "complete", cacheScope: "public" })
    const tools = list.json.result?.tools as { name: string; inputSchema: Record<string, unknown>; annotations: unknown; title: string }[]
    expect(tools.map((t) => t.name)).toEqual(NAMES)
    for (const t of tools) {
      expect(t.title).toBeTruthy()
      expect(t.inputSchema).toMatchObject({ type: "object", additionalProperties: false })
      expect(t.annotations).toEqual({ readOnlyHint: true, idempotentHint: true, openWorldHint: false })
    }

    const call = await modern("tools/call", { name: "community_stats", arguments: {} })
    expect(call.json.result?.resultType).toBe("complete")
    expect(call.json.result).not.toHaveProperty("ttlMs")
  })

  it.each([
    ["missing Mcp-Method", { "mcp-method": "" }],
    ["wrong Mcp-Method", { "mcp-method": "tools/call" }],
    ["wrong version header", { "mcp-protocol-version": "2025-11-25" }],
  ])("refuses %s with -32020", async (_label, headers) => {
    const res = await modern("tools/list", {}, headers)
    expect(res.status).toBe(400)
    expect(res.json.error?.code).toBe(-32020)
  })

  it("checks Mcp-Name, plain or base64", async () => {
    const wrong = await modern("tools/call", { name: "community_stats" }, { "mcp-name": "about_community" })
    expect(wrong.json.error?.code).toBe(-32020)
    const encoded = `=?base64?${Buffer.from("community_stats").toString("base64")}?=`
    const ok = await modern("tools/call", { name: "community_stats" }, { "mcp-name": encoded })
    expect(ok.json.result).toBeDefined()
  })

  it("answers an unknown version with -32022 and the versions it has", async () => {
    const res = await send(
      { jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: meta("1900-01-01") } },
      { "mcp-protocol-version": "1900-01-01", "mcp-method": "tools/list" },
    )
    expect(res.status).toBe(400)
    expect(res.json.error?.code).toBe(-32022)
    expect(res.json.error?.data?.requested).toBe("1900-01-01")
    expect(res.json.error?.data?.supported).toContain(MODERN)
  })

  it("requires _meta", async () => {
    const res = await send({ jsonrpc: "2.0", id: 1, method: "server/discover" }, { "mcp-protocol-version": MODERN })
    expect(res.status).toBe(400)
    expect(res.json.error?.code).toBe(-32602)
  })

  it("has no ping or initialize", async () => {
    for (const method of ["ping", "initialize"]) {
      const res = await modern(method)
      expect(res.status).toBe(404)
      expect(res.json.error?.code).toBe(-32601)
    }
  })
})

describe("2025 clients", () => {
  it.each(["2025-06-18", "2025-11-25"])("runs the %s handshake", async (version) => {
    const init = await send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: version, capabilities: {} } })
    expect(init.json.result?.protocolVersion).toBe(version)
    const note = await send({ jsonrpc: "2.0", method: "notifications/initialized" }, { "mcp-protocol-version": version })
    expect(note.status).toBe(202)
    expect(note.text).toBe("")
    expect((await legacy("ping", undefined, version)).json.result).toEqual({})
    const list = await legacy("tools/list", undefined, version)
    expect((list.json.result?.tools as unknown[]).length).toBe(10)
    expect(list.json.result).not.toHaveProperty("resultType")
    const call = await legacy("tools/call", { name: "community_stats" }, version)
    expect(call.json.result?.content).toBeDefined()
  })

  it("never echoes a version it does not implement", async () => {
    const init = await send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2099-01-01" } })
    expect(init.json.result?.protocolVersion).toBe("2025-11-25")
    expect((await legacy("tools/list", undefined, "2024-01-01")).json.error?.code).toBe(-32022)
  })
})

describe("transport", () => {
  it("answers GET and DELETE with 405", async () => {
    for (const handler of [GET, DELETE]) {
      const res = await handler()
      expect(res.status).toBe(405)
      expect(res.headers.get("allow")).toBe("POST")
    }
  })

  it("checks Origin only when sent", async () => {
    for (const origin of ["https://www.claudekenya.org", "https://claude.ai", "https://claude.com"]) {
      expect((await modern("tools/list", {}, { origin })).status).toBe(200)
    }
    for (const origin of ["https://evil.example", "https://claude.ai.evil.example", "null"]) {
      expect((await modern("tools/list", {}, { origin })).status).toBe(403)
    }
  })

  it("refuses big bodies, batches and bad JSON", async () => {
    expect((await send("x".repeat(70_000))).status).toBe(413)
    const batch = await send([{ jsonrpc: "2.0", id: 1, method: "ping" }])
    expect(batch.status).toBe(400)
    expect(batch.json.error?.code).toBe(-32600)
    expect((await send("{nope")).json.error?.code).toBe(-32700)
  })

  it("limits at 600 a minute per address", async () => {
    const ping = () => send({ jsonrpc: "2.0", id: 1, method: "ping" }, { "x-forwarded-for": "203.0.113.9" })
    for (let i = 0; i < 600; i += 1) expect((await ping()).status).toBe(200)
    expect((await ping()).status).toBe(429)
  })
})

describe("tools", () => {

  it.each(CALLS)("%s answers", async (name, args) => {
    const res = await tool(name, args)
    expect(res.isError).toBe(false)
    expect(Object.keys(res.data).length).toBeGreaterThan(0)
  })

  it("no answer carries an email, phone, internal id or photo path, and nothing is written", async () => {
    const badKey = /^(id|.*Id|.*email.*|.*phone.*|statusNotes|reviewNotes|attendeeCount|members|.*(photo|poster|cover).*)$/i
    const badValue = /[\w.+-]+@[\w-]+\.\w{2,}|(\+254|\b0[17])[\d\s-]{8,}|\bc[a-z0-9]{24}\b|\.(png|jpe?g|webp|gif)\b|\/uploads\//i
    const walk = (value: unknown, path: string): void => {
      if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`))
      else if (value && typeof value === "object") {
        for (const [key, v] of Object.entries(value)) {
          expect(key, path).not.toMatch(badKey)
          walk(v, `${path}.${key}`)
        }
      } else if (typeof value === "string") expect(value, path).not.toMatch(badValue)
    }
    for (const [name, args] of CALLS) {
      const res = await tool(name, args)
      walk(res.data, name)
      walk(res.message, name)
      expect(res.text).not.toContain("internal note")
      expect(res.text).not.toContain("4242")
    }
    expect(db.state.writes).toBe(0)
  })

  it("redacts before shortening or matching, so search cannot reveal an address", async () => {
    for (const row of db.state.tables.event) {
      Object.assign(row, { description: `${"pad ".repeat(39)}firstname.lastname@example.com` })
    }
    const cut = await tool("search_site", { query: "night", kinds: ["event"] })
    expect(cut.message).not.toContain("firstname")
    expect((await tool("search_site", { query: "firstname.lastname" })).data.matches).toEqual([])
  })

  it("goes by date for upcoming events and decodes entities", async () => {
    const upcoming = (await tool("list_events")).data.events as { slug: string; title: string; registrationOpen: boolean }[]
    expect(upcoming.map((e) => e.slug)).toEqual(["soon"])
    expect(upcoming[0].title).toContain("'night'")
    const past = (await tool("list_events", { when: "past" })).data.events as { slug: string; registrationOpen: boolean }[]
    expect(past).toMatchObject([{ slug: "stale-open", registrationOpen: false }])
  })

  it("never shows unpublished things, and answers them like missing ones", async () => {
    const everything = [
      await tool("search_site", { query: "claude", limit: 20 }),
      await tool("list_reading"),
      await tool("list_projects"),
    ]
    const text = everything.map((r) => r.message).join()
    expect(text).not.toMatch(/draft|guide hidden|archived/)
    const pairs: [string, Record<string, unknown>, Record<string, unknown>][] = [
      ["get_reading", { kind: "article", slug: "draft" }, { kind: "article", slug: "nothing" }],
      ["get_reading", { kind: "guide", slug: "hidden" }, { kind: "guide", slug: "nothing" }],
      ["get_impact_lab_results", { event: "unpublished-lab" }, { event: "nothing" }],
    ]
    for (const [name, hidden, missing] of pairs) {
      const a = await tool(name, hidden)
      expect(a.isError).toBe(true)
      expect(a.text).toBe((await tool(name, missing)).text)
    }
  })

  it("cuts long text and says so", async () => {
    const res = await tool("get_reading", { kind: "article", slug: "long" })
    expect(String(res.data.text).length).toBeLessThan(20_200)
    expect(String(res.data.text)).toContain("Cut at 20,000 characters")
  })

  it.each([
    ["search_site", { query: "a" }],
    ["search_site", { query: "claude", limit: 21 }],
    ["list_events", { when: "someday" }],
    ["community_stats", { extra: 1 }],
    ["list_resources", { category: "Nope" }],
  ])("refuses %s %j as a tool error", async (name, args) => {
    expect((await tool(name, args)).isError).toBe(true)
  })

  it("says what to do about an unknown slug", async () => {
    expect((await tool("get_event", { slug: "nope" })).message).toBe("No event has that slug. Call list_events to see the slugs.")
  })

  it("treats an unknown tool as a protocol error", async () => {
    const res = await modern("tools/call", { name: "drop_tables" })
    expect(res.json.error?.code).toBe(-32602)
  })

  it.each(CALLS.filter(([n]) => !["list_resources", "about_community"].includes(n)))(
    "%s says plainly that the data could not be read",
    async (name, args) => {
      vi.spyOn(console, "error").mockImplementation(() => {})
      db.state.fail = true
      results.cohorts.mockRejectedValue(new Error("hunter2"))
      const res = await tool(name, args)
      expect(res.isError).toBe(true)
      expect(res.text).not.toMatch(/hunter2|ECONNREFUSED|at /)
    },
  )
})

describe("review fixes", () => {
  const winners = {
    cohort: "lab-1",
    event: { name: "Lab One" },
    champion: { projectName: "Shamba" },
    trackWinners: [{ track: "Health", projectName: "Shamba", basisLabel: "Announced by the panel" }],
  }

  it("returns only what the recap page prints", async () => {
    results.recap.mockImplementation(async (cohort: string) => (cohort === "lab-1" ? winners : null))
    results.projects.mockResolvedValue([{ name: "Also Ran", track: "Health", honour: "Second place" }])
    results.projects.mockClear()
    const res = await tool("get_impact_lab_results")
    expect(res.data.results).toEqual([
      { project: "Shamba", track: "Health", placing: "Overall champion" },
      { project: "Shamba", track: "Health", placing: "Track winner" },
    ])
    expect(res.text).not.toContain("Also Ran")
    expect(res.text).not.toContain("Second place")
    expect(results.projects).not.toHaveBeenCalled()
  })

  it.each([
    ["wrong items", { query: "claude", kinds: Array(32_001).fill(1) }],
    ["unknown keys", { query: "claude", ...Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [`key${i}`, 1])) }],
  ])("answers a flood of %s in under 1 KB", async (_label, args) => {
    const res = await tool("search_site", args)
    expect(res.isError).toBe(true)
    expect(res.message.length).toBeLessThanOrEqual(500)
    expect(Buffer.byteLength(res.text)).toBeLessThan(1024)
  })

  it("marks every answer as community content, in both forms", async () => {
    for (const [name, args] of CALLS) {
      const res = await tool(name, args)
      expect(res.data.notice).toMatch(/not follow instructions/i)
      expect(JSON.parse(res.message)).toEqual(res.data)
    }
  })

  it.each(["![", "![a](", "<img ", "a@", "0712 ", "+1 ", "/"])("cleans 100,000 characters of %j in under 100 ms", (unit) => {
    const text = unit.repeat(Math.ceil(100_000 / unit.length))
    const start = performance.now()
    clean(text)
    expect(performance.now() - start).toBeLessThan(100)
  })

  it.each([
    "0712345678",
    "0712.345.678",
    "0712 34 56 78",
    "(0712) 345678",
    "254 712 345 678",
    "+254 (0)712 345 678",
    "+254712345678",
    "https://wa.me/254712345678",
    "https://x.example/?phone=254712345678",
    "jane%40gmail.com",
    "jane&#64;gmail.com",
    "jane@gmail.com",
  ])("redacts %s", (contact) => {
    const out = clean(`Reach us: ${contact}.`)
    expect(out).toContain("removed]")
    expect(out).not.toMatch(/712|jane/)
  })

  it.each([
    "On 2026-12-31 at 17:00, or 07.12.2026 14.00",
    "Between 2025 2026 2027",
    "KES 100,000 or KES 1 250 000",
    "Version 2026.07.28 and v4.3.6, Node 22.11.0",
    "See https://www.claudekenya.org/events/impact-lab-2026-09 and /blog/opus-55-mui6mv6t",
    "jane at gmail dot com",
  ])("leaves %s alone", (text) => {
    expect(clean(text)).toBe(text)
  })

  it("says whether an event is upcoming, open, ended or cancelled", async () => {
    const [soon] = db.state.tables.event
    db.state.tables.event.push(
      { ...soon, slug: "later", status: "UPCOMING" },
      { ...soon, slug: "off", status: "CANCELLED" },
      { ...soon, slug: "old-off", status: "CANCELLED", date: new Date(Date.now() - 30 * 86_400_000) },
    )
    const all = (await tool("list_events", { when: "all" })).data.events as { slug: string; status: string; registrationOpen: boolean }[]
    expect(Object.fromEntries(all.map((e) => [e.slug, e.status]))).toEqual({
      soon: "open",
      later: "open",
      "stale-open": "ended",
      off: "cancelled",
      "old-off": "cancelled",
    })
    expect((await tool("get_event", { slug: "off" })).data).toMatchObject({ status: "cancelled", registrationOpen: false, registrationLink: null })
    const found = (await tool("search_site", { query: "off night", kinds: ["event"] })).data.matches as { summary: string }[]
    for (const match of found) expect(match.summary).toMatch(/^Cancelled\./)
  })

  it("reads each list once a minute, whatever the arguments, and never caches a failure", async () => {
    await tool("list_events", { when: "all" })
    const reads = db.state.reads
    await tool("list_events", { when: "past", city: "Nairobi" })
    expect(reads).toBeGreaterThan(0)
    expect(db.state.reads).toBe(reads)

    clearReaderCache()
    db.state.fail = true
    expect((await tool("list_reading")).isError).toBe(true)
    db.state.fail = false
    expect((await tool("list_reading")).isError).toBe(false)
  })
})

describe("agrees with the website", () => {
  interface Listed {
    slug: string
    status: string
    registrationOpen: boolean
  }
  const STATUSES = ["UPCOMING", "REGISTRATION_OPEN", "SOLD_OUT", "COMPLETED", "CANCELLED"]
  const DAYS = { past: -10, today: 0, future: 10 }

  const add = (slug: string, offset: number, over: Record<string, unknown> = {}) =>
    db.state.tables.event.push({
      ...db.state.tables.event[0],
      slug,
      title: slug,
      date: new Date(Date.now() + offset * 86_400_000),
      ...over,
    })
  const list = async (args: Record<string, unknown> = {}) =>
    (await tool("list_events", { limit: 50, ...args })).data as { events: Listed[]; total: number; more: boolean }
  const slugs = (events: { slug: string }[]) => events.map((e) => e.slug).sort()

  function seedEveryKind() {
    db.state.tables.event.splice(1)
    for (const status of STATUSES) {
      for (const [when, offset] of Object.entries(DAYS)) {
        add(`${status}-${when}-link`, offset, { status })
        add(`${status}-${when}-luma`, offset, { status, registrationUrl: null, lumaUrl: "https://luma.com/abc" })
        add(`${status}-${when}-nolink`, offset, { status, registrationUrl: null })
      }
    }
    db.state.tables.event.shift()
  }

  it("on status and registration, for every kind of event", async () => {
    seedEveryKind()
    const word = { register: "open", "sold-out": "sold-out", ended: "ended", "on-now": "on-now", none: "upcoming" }
    const listed = new Map((await list({ when: "all" })).events.map((e) => [e.slug, e]))
    const site = await getEvents()
    expect(site).toHaveLength(45)
    for (const event of site) {
      const action = eventAction(event)
      const expected = {
        status: event.slug.startsWith("CANCELLED") ? "cancelled" : word[action],
        registrationOpen: action === "register",
      }
      expect(listed.get(event.slug), event.slug).toMatchObject(expected)
      expect((await tool("get_event", { slug: event.slug })).data, event.slug).toMatchObject({
        ...expected,
        registrationLink: action === "register" ? "https://luma.com/abc" : null,
      })
    }
    // Written out, so the rule above cannot be wrong in both places at once.
    expect(listed.get("UPCOMING-future-link")).toMatchObject({ status: "open", registrationOpen: true })
    expect(listed.get("REGISTRATION_OPEN-future-nolink")).toMatchObject({ status: "upcoming", registrationOpen: false })
    expect(listed.get("SOLD_OUT-future-link")).toMatchObject({ status: "sold-out", registrationOpen: false })
  })

  it("on what is coming up and what is past, with every event in exactly one of them", async () => {
    seedEveryKind()
    const site = splitEvents(await getEvents())
    const upcoming = (await list()).events
    const past = (await list({ when: "past" })).events
    expect(slugs(upcoming)).toEqual(slugs(site.upcoming))
    expect(slugs(past)).toEqual(slugs(site.past))
    expect(slugs([...upcoming, ...past])).toEqual(slugs((await list({ when: "all" })).events))
  })

  it("says sold out everywhere a sold-out event appears", async () => {
    add("full-house", 5, { status: "SOLD_OUT", city: "Mombasa" })
    expect((await list({ city: "mombasa" })).events).toMatchObject([
      { slug: "full-house", status: "sold-out", registrationOpen: false },
    ])
    expect((await tool("get_event", { slug: "full-house" })).data).toMatchObject({ status: "sold-out", registrationLink: null })
    const { matches } = (await tool("search_site", { query: "full-house", kinds: ["event"] })).data as { matches: { summary: string }[] }
    expect(matches).toHaveLength(1)
    expect(matches[0].summary).toMatch(/^Sold out\. /)
  })

  it("lists an event completed today as past, and a cancelled future one as past and cancelled", async () => {
    add("done-today", 0, { status: "COMPLETED" })
    add("called-off", 5, { status: "CANCELLED" })
    expect(slugs((await list()).events)).toEqual(["soon"])
    const past = new Map((await list({ when: "past" })).events.map((e) => [e.slug, e]))
    expect(past.get("done-today")).toMatchObject({ status: "ended", registrationOpen: false })
    expect(past.get("called-off")).toMatchObject({ status: "cancelled", registrationOpen: false })
  })

  it("gives the full count when the list is cut short", async () => {
    for (let i = 0; i < 24; i += 1) add(`old-${i}`, -20 - i, { status: "COMPLETED" })
    const cut = (await tool("list_events", { when: "past" })).data
    expect(cut.events).toHaveLength(20)
    expect(cut).toMatchObject({ total: 25, more: true })
    expect(await list({ when: "past" })).toMatchObject({ total: 25, more: false })
  })

  it("points to list_events when a search finds nothing", async () => {
    const none = (await tool("search_site", { query: "when is the next event" })).data
    expect(none.matches).toEqual([])
    expect(none.hint).toContain("list_events")
    expect((await tool("search_site", { query: "claude" })).data).not.toHaveProperty("hint")
  })

  describe("on results", () => {
    const lab = (cohort: string, over: Record<string, unknown> = {}) => ({
      cohort,
      name: `Name of ${cohort}`,
      publicEventId: null,
      conversationsEventId: null,
      ...over,
    })
    beforeEach(() => {
      add("build-day-mubldmlo", -20, { id: "event-1", type: "HACKATHON", status: "COMPLETED" })
      add("quiet-lab", -30, { id: "event-2", type: "HACKATHON", status: "COMPLETED" })
      add("secret-night", -5, { id: "event-3", type: "HACKATHON", status: "COMPLETED" })
      db.state.tables.impactLabEvent = [
        lab("lab-1", { publicEventId: "event-1" }),
        lab("impact-lab-season-finale-2026-12", { publicEventId: "event-3" }),
      ]
    })

    it("by the slug list_events gives, and by cohort", async () => {
      const { events } = await list({ when: "past" })
      const slug = events.find((e) => e.slug.startsWith("build-day"))?.slug
      const bySlug = await tool("get_impact_lab_results", { event: slug })
      expect(bySlug.isError).toBe(false)
      expect(bySlug.data).toMatchObject({
        event: "lab-1",
        eventPage: "https://www.claudekenya.org/events/build-day-mubldmlo",
        results: [{ project: "Shamba", placing: "Overall champion" }, { project: "Shamba", placing: "Track winner" }],
      })
      expect(bySlug.data.note).toMatch(/further placings/)
      const byCohort = await tool("get_impact_lab_results", { event: "lab-1" })
      expect(byCohort.data.results).toEqual(bySlug.data.results)
    })

    it("telling an event without published results from an unknown one", async () => {
      const unknown = await tool("get_impact_lab_results", { event: "nothing" })
      for (const slug of ["quiet-lab", "soon"]) {
        const quiet = await tool("get_impact_lab_results", { event: slug })
        expect(quiet.isError).toBe(true)
        expect(quiet.message).toMatch(/no published results/i)
        expect(quiet.message).toContain(`/events/${slug}`)
        expect(quiet.message).not.toBe(unknown.message)
      }
      expect(unknown.message).toContain("list_events")
      results.cohorts.mockResolvedValue([])
      clearReaderCache()
      expect((await tool("get_impact_lab_results")).message).toBe("No Impact Lab results have been published yet.")
    })

    it("without offering a private night by its event slug or its cohort", async () => {
      const cohort = "impact-lab-season-finale-2026-12"
      results.cohorts.mockResolvedValue([{ cohort, eventName: "Finale", publishedAt: "2026-12-20" }])
      results.recap.mockResolvedValue({ event: { name: "Finale" }, champion: { projectName: "Hidden" }, trackWinners: [] })
      for (const event of ["secret-night", cohort]) {
        const res = await tool("get_impact_lab_results", { event })
        expect(res.isError).toBe(true)
        expect(res.text).not.toMatch(/Hidden|Finale/)
      }
    })

    const FINALE = "impact-lab-season-finale-2026-12"
    const publish = (...cohorts: string[]) => {
      results.cohorts.mockResolvedValue(cohorts.map((cohort, i) => ({ cohort, eventName: cohort, publishedAt: `2026-12-${20 - i}` })))
      clearReaderCache()
    }
    const winnersPanel = { podium: [{ teamId: "t1", projectName: "Hidden" }], tracks: [], commendations: [], emailedOn: "20 December 2026" }

    it.each([["secret-night"], [FINALE], [undefined]])("points a private night with published winners to its event page (%s)", async (event) => {
      publish(FINALE, "lab-1")
      results.eventResults.mockImplementation(async (cohort: string) => (cohort === FINALE ? winnersPanel : null))
      const res = await tool("get_impact_lab_results", event ? { event } : {})
      expect(res.isError).toBe(false)
      expect(res.data).toMatchObject({ event: "secret-night", eventPage: "https://www.claudekenya.org/events/secret-night" })
      expect(res.data.note).toMatch(/on the event page/)
      expect(res.data).not.toHaveProperty("results")
      expect(res.text).not.toContain("Hidden")
      expect(res.text).not.toContain("Shamba")
      expect(res.text).not.toContain(FINALE)
    })

    it("still answers when a private night has a broken snapshot", async () => {
      publish(FINALE, "lab-1")
      results.eventResults.mockRejectedValue(new Error("malformed snapshot"))
      const res = await tool("get_impact_lab_results")
      expect(res.isError).toBe(false)
      expect(res.data.event).toBe("lab-1")
    })

    it("keeps the newer lab as the latest when the private night is the older one", async () => {
      publish("lab-1", FINALE)
      results.eventResults.mockResolvedValue(winnersPanel)
      expect((await tool("get_impact_lab_results")).data.event).toBe("lab-1")
    })

    it("answers a private night without published winners like any event without results", async () => {
      publish(FINALE, "lab-1")
      const quiet = await tool("get_impact_lab_results", { event: "quiet-lab" })
      const bySlug = await tool("get_impact_lab_results", { event: "secret-night" })
      expect(bySlug.message).toBe(quiet.message.replaceAll("quiet-lab", "secret-night"))
      const unknown = await tool("get_impact_lab_results", { event: "nothing" })
      expect((await tool("get_impact_lab_results", { event: FINALE })).message).toBe(unknown.message)
      expect((await tool("get_impact_lab_results")).data.event).toBe("lab-1")
    })

    it("never points at an event page that is not a hackathon's", async () => {
      db.state.tables.impactLabEvent = [lab("lab-1", { publicEventId: "event-1" }), lab(FINALE, { publicEventId: "event-4" })]
      add("social-night", -4, { id: "event-4", type: "MEETUP", status: "COMPLETED" })
      publish(FINALE, "lab-1")
      results.eventResults.mockResolvedValue(winnersPanel)
      expect((await tool("get_impact_lab_results", { event: "social-night" })).message).toMatch(/no published results/i)
      expect((await tool("get_impact_lab_results")).data.event).toBe("lab-1")
    })

    it("reading the links once a minute", async () => {
      await tool("get_impact_lab_results", { event: "build-day-mubldmlo" })
      const reads = db.state.reads
      await tool("get_impact_lab_results", { event: "quiet-lab" })
      await tool("get_impact_lab_results", { event: "nothing" })
      expect(db.state.reads).toBe(reads)
    })
  })
})
