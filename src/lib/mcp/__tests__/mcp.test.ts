import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

/** A fake that applies the readers' own `where` clauses, so the publishing rules run for real. */
const db = vi.hoisted(() => {
  type Row = Record<string, unknown>
  const state: { tables: Record<string, Row[]>; fail: boolean; writes: number } = { tables: {}, fail: false, writes: 0 }

  function matches(row: Row, where: Row | undefined): boolean {
    return Object.entries(where ?? {}).every(([key, cond]) => {
      const value = row[key]
      if (cond === null || typeof cond !== "object" || cond instanceof Date) return value === cond
      const c = cond as { in?: unknown[]; not?: unknown; gte?: Date; lt?: Date }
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
}))

vi.mock("@/lib/prisma", () => ({ prisma: db.prisma }))
vi.mock("@/lib/impact-lab/public-recap-store", () => ({ listPublishedRecapCohorts: results.cohorts }))
vi.mock("@/lib/impact-lab/event-projects", () => ({ loadEventProjects: results.projects }))

import { DELETE, GET, POST } from "@/app/api/mcp/route"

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
  results.projects.mockImplementation(async (cohort: string) =>
    cohort === "lab-1"
      ? [{ ...LEAK, teamId: CUID, name: "Shamba", track: "Health", honour: "Champion", members: "Jane D" }]
      : null,
  )
}

beforeEach(seed)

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
