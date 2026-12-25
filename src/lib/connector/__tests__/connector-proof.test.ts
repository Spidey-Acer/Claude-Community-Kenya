import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("next-auth", () => ({ default: () => ({ auth: (handler: unknown) => handler }) }))
/** Any database access at all fails the test. */
const database = vi.hoisted(() => ({ touched: 0 }))
vi.mock("@/lib/prisma", () => ({
  prisma: new Proxy({}, { get: () => ((database.touched += 1), undefined) }),
}))

import { DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT } from "@/app/api/connector/route"
import { config } from "@/proxy"

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex")
const KEY = `cckc_${"Ab3_-".repeat(9).slice(0, 43)}`
const HASH = sha256(KEY)
const URL_ = "https://www.claudekenya.org/api/connector"
const VERBS = { GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS }
const MODERN = "2026-07-28"

let lines: string[] = []
/** Each test starts past every earlier rate-limit window: accepted calls all share one. */
let clock = Date.parse("2026-12-26T00:00:00Z")

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime((clock += 61_000))
  lines = []
  database.touched = 0
  vi.stubEnv("CONNECTOR_PROOF_HASH", HASH)
  vi.stubEnv("CONNECTOR_PROOF_NAME", "Test Laptop")
  for (const level of ["log", "info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      lines.push(args.map(String).join(" "))
    })
  }
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

let caller = 0

interface Call {
  verb?: keyof typeof VERBS
  auth?: string | string[]
  headers?: Record<string, string>
  body?: unknown
  url?: string
}

async function call({ verb = "POST", auth = `Bearer ${KEY}`, headers = {}, body, url = URL_ }: Call = {}) {
  const sent = new Headers({ "content-type": "application/json", "x-forwarded-for": `198.51.100.${++caller % 250}`, ...headers })
  for (const value of [auth].flat()) if (value) sent.append("authorization", value)
  const hasBody = verb === "POST" || verb === "PUT" || verb === "PATCH"
  const payload = body ?? { jsonrpc: "2.0", id: 1, method: "tools/list" }
  const res = await VERBS[verb](
    new NextRequest(url, {
      method: verb,
      headers: sent,
      body: hasBody ? (typeof payload === "string" ? payload : JSON.stringify(payload)) : undefined,
    }),
  )
  const text = await res.text()
  return { status: res.status, text, headers: res.headers, json: text ? JSON.parse(text) : null }
}

const rpc = (method: string, params?: unknown) => ({ jsonrpc: "2.0", id: 1, method, params })

const whoami = (version: string) => {
  if (version !== MODERN) {
    return call({ headers: { "mcp-protocol-version": version }, body: rpc("tools/call", { name: "whoami", arguments: {} }) })
  }
  const _meta = { "io.modelcontextprotocol/protocolVersion": MODERN, "io.modelcontextprotocol/clientCapabilities": {} }
  return call({
    headers: { "mcp-protocol-version": MODERN, "mcp-method": "tools/call", "mcp-name": "whoami" },
    body: rpc("tools/call", { name: "whoami", arguments: {}, _meta }),
  })
}

describe("rule 1: one read-only tool", () => {
  it.each([MODERN, "2025-11-25", "2025-06-18"])("answers whoami to %s without touching the database", async (version) => {
    const res = await whoami(version)
    expect(res.status).toBe(200)
    expect(res.json.result.content).toEqual([{ type: "text", text: "Connected as Test Laptop" }])
    expect(database.touched).toBe(0)
  })

  it("lists only whoami, marked read-only, with no resources or prompts", async () => {
    const list = await call()
    expect(list.json.result.tools.map((t: { name: string }) => t.name)).toEqual(["whoami"])
    expect(list.json.result.tools[0].annotations.readOnlyHint).toBe(true)
    const init = await call({ body: rpc("initialize", { protocolVersion: "2025-06-18" }) })
    expect(init.json.result.capabilities).toEqual({ tools: {} })
    for (const method of ["resources/list", "prompts/list"]) {
      expect((await call({ body: rpc(method) })).json.error.code).toBe(-32601)
    }
    const public_ = await call({ body: rpc("tools/call", { name: "about_community" }) })
    expect(public_.json.error.code).toBe(-32602)
  })

  it("marks the modern list private", async () => {
    const _meta = { "io.modelcontextprotocol/protocolVersion": MODERN, "io.modelcontextprotocol/clientCapabilities": {} }
    const res = await call({ headers: { "mcp-protocol-version": MODERN, "mcp-method": "tools/list" }, body: rpc("tools/list", { _meta }) })
    expect(res.json.result.cacheScope).toBe("private")
  })
})

describe("rule 2: absent unless both variables are well formed", () => {
  it.each([
    ["no hash", "", "Test Laptop"],
    ["no name", HASH, ""],
    ["upper-case hash", HASH.toUpperCase(), "Test Laptop"],
    ["short hash", HASH.slice(1), "Test Laptop"],
    ["long hash", `${HASH}0`, "Test Laptop"],
    ["hash with a newline", `${HASH}\n`, "Test Laptop"],
    ["the key in place of the hash", KEY, "Test Laptop"],
    ["blank name", HASH, "   "],
    ["name with a newline", HASH, "Test\nLaptop"],
    ["name too long", HASH, "a".repeat(41)],
    ["name with markup", HASH, "<b>x</b>"],
  ])("answers 404 to every method with %s", async (_label, hash, name) => {
    vi.stubEnv("CONNECTOR_PROOF_HASH", hash)
    vi.stubEnv("CONNECTOR_PROOF_NAME", name)
    for (const verb of Object.keys(VERBS) as (keyof typeof VERBS)[]) {
      const res = await call({ verb })
      expect([verb, res.status, res.text]).toEqual([verb, 404, ""])
      expect([...res.headers.keys()]).toEqual([])
    }
    expect(lines).toEqual([])
  })
})

describe("rule 3: the key", () => {
  it.each<[string, string | string[]]>([
    ["no header", ""],
    ["another key", `Bearer cckc_${"z".repeat(43)}`],
    ["one character short", `Bearer ${KEY.slice(0, -1)}`],
    ["one character long", `Bearer ${KEY}a`],
    ["upper-case key", `Bearer ${KEY.toUpperCase()}`],
    ["upper-case prefix", `Bearer CCKC_${KEY.slice(5)}`],
    ["lower-case scheme", `bearer ${KEY}`],
    ["two spaces", `Bearer  ${KEY}`],
    ["a space inside", `Bearer ${KEY.slice(0, 20)} ${KEY.slice(20)}`],
    ["no scheme", KEY],
    ["Basic", `Basic ${KEY}`],
    ["two values", [`Bearer ${KEY}`, `Bearer ${KEY}`]],
    ["a second value", [`Bearer ${KEY}`, "Bearer other"]],
    ["the hash sent as the key", `Bearer ${HASH}`],
    ["the hash behind the prefix", `Bearer cckc_${HASH.slice(0, 43)}`],
  ])("refuses %s with a bare 401", async (_label, auth) => {
    const res = await call({ auth })
    expect(res.status).toBe(401)
    expect(res.text).toBe("")
    expect(res.headers.get("www-authenticate")).toBeNull()
    expect(res.headers.get("cache-control")).toBe("no-store")
  })

  it("never reads a key from the URL", async () => {
    const res = await call({ auth: "", url: `${URL_}?key=${KEY}&access_token=${KEY}&authorization=Bearer%20${KEY}` })
    expect(res.status).toBe(401)
    expect(lines.join()).not.toContain("cckc_")
  })

  it("puts no part of a key or hash in any answer or log line", async () => {
    const answers = [
      await call(),
      await whoami(MODERN),
      await call({ auth: `Bearer ${KEY}x` }),
      await call({ verb: "GET" }),
      await call({ body: "{nope" }),
      await call({ body: rpc(KEY) }),
      await call({ headers: { "user-agent": `agent ${KEY}` } }),
      await call({ headers: { "user-agent": `agent ${HASH}` } }),
    ]
    const all = [...answers.map((a) => `${a.text}${JSON.stringify([...a.headers])}`), ...lines].join("\n")
    for (const secret of [KEY.slice(5, 20), HASH.slice(0, 16), "cckc_"]) expect(all).not.toContain(secret)
  })
})

describe("rule 4: one log line per call", () => {
  const only = () => {
    expect(lines).toHaveLength(1)
    return lines.pop() as string
  }

  it("records time, status, key state, agent and a known method", async () => {
    await call({ headers: { "user-agent": "Claude-User" }, body: rpc("tools/list") })
    expect(only()).toMatch(/^\[connector-proof\] \d{4}-\d\d-\d\dT[\d:.]+Z status=200 auth=ok method=tools\/list ua="Claude-User"$/)
  })

  it.each([
    ["absent", ""],
    ["malformed", "Bearer no"],
    ["malformed", `Basic ${KEY}`],
    ["wrong", `Bearer cckc_${"z".repeat(43)}`],
  ])("says the Authorization header was %s", async (state, auth) => {
    await call({ auth, headers: { "user-agent": "x" } })
    expect(only()).toMatch(new RegExp(`Z status=401 auth=${state} method=- ua="x"$`))
  })

  it("does not repeat an unknown method", async () => {
    await call({ body: rpc("secrets/dump\nfake line") })
    expect(only()).toContain(" method=- ")
  })

  it("cuts the agent to 120 printable characters", async () => {
    await call({ headers: { "user-agent": `a\tb\u0085${"z".repeat(300)}` } })
    expect(only()).toContain(` ua="ab${"z".repeat(118)}"`)
  })

  it("logs the status of every other reply", async () => {
    await call({ headers: { origin: "https://evil.example" } })
    expect(only()).toContain(" status=403 auth=ok ")
    await call({ verb: "GET" })
    expect(only()).toContain(" status=405 auth=ok ")
    await call({ body: "x".repeat(70_000) })
    expect(only()).toContain(" status=413 auth=ok ")
  })
})

describe("rule 5: the public endpoint's guards", () => {
  it("checks Origin when sent", async () => {
    for (const origin of ["https://www.claudekenya.org", "https://claude.ai", "https://claude.com"]) {
      expect((await call({ headers: { origin } })).status).toBe(200)
    }
    for (const origin of ["https://evil.example", "https://claude.ai.evil.example", "null"]) {
      expect((await call({ headers: { origin } })).status).toBe(403)
    }
  })

  it("caps the body, and reads none of it without a key", async () => {
    expect((await call({ body: "x".repeat(70_000) })).status).toBe(413)
    expect((await call({ auth: "", body: "x".repeat(70_000) })).status).toBe(401)
  })

  it("never lets an answer be stored", async () => {
    for (const request of [{}, { verb: "GET" as const }, { auth: "" }, { body: "x".repeat(70_000) }]) {
      expect((await call(request)).headers.get("cache-control")).toBe("no-store")
    }
  })

  it("answers other methods with 405 once the key is right", async () => {
    for (const verb of ["GET", "HEAD", "PUT", "PATCH", "DELETE", "OPTIONS"] as const) {
      const res = await call({ verb })
      expect([verb, res.status, res.headers.get("allow")]).toEqual([verb, 405, "POST"])
    }
  })

  it("limits refused calls per address, leaving the real caller's limit alone", async () => {
    const headers = { "x-forwarded-for": "203.0.113.77" }
    for (let i = 0; i < 120; i += 1) expect((await call({ auth: "", headers })).status).toBe(401)
    lines = []
    expect((await call({ auth: "", headers })).status).toBe(429)
    expect(lines.join()).toContain(" status=429 auth=absent ")
    // The same address with the key, and a bad Origin from it, are counted apart.
    expect((await call({ headers })).status).toBe(200)
    expect((await call({ headers: { ...headers, origin: "https://evil.example" } })).status).toBe(429)
  })

  it("limits accepted calls per key, whatever the address", async () => {
    for (let i = 0; i < 120; i += 1) expect((await call()).status).toBe(200)
    lines = []
    expect((await call()).status).toBe(429)
    expect(lines.join()).toContain(" status=429 auth=ok ")
    expect((await call({ auth: "" })).status).toBe(401)
  })

  it("stays off the proxy, so it gets no visitor cookie", () => {
    const covered = (path: string) => config.matcher.some((m) => new RegExp(`^${m}$`).test(path))
    expect(covered("/api/connector")).toBe(false)
    expect(covered("/api/connector-other")).toBe(true)
  })
})

describe("rule 7: the key script", () => {
  it("prints a key and its hash that the endpoint accepts", async () => {
    const out = execFileSync(process.execPath, ["scripts/connector-proof-key.mjs"], { encoding: "utf8" })
    const key = out.match(/^Bearer (cckc_[A-Za-z0-9_-]{43})$/m)?.[1]
    const hash = out.match(/^[0-9a-f]{64}$/m)?.[0]
    // Booleans only: a failure must not print the key.
    expect([Boolean(key), Boolean(hash)]).toEqual([true, true])
    expect(out.includes("Run it in your own terminal, not inside a Claude session")).toBe(true)
    expect(out.includes("if you ever paste the key into an address bar, make a new one")).toBe(true)
    vi.stubEnv("CONNECTOR_PROOF_HASH", hash as string)
    expect((await call({ auth: `Bearer ${key}` })).status).toBe(200)
  }, 30_000) // starting a node process can pass the 5 s default on a busy machine
})

describe("rule 8: the end date", () => {
  it("works to the last second of 31 January 2027 in Nairobi, then answers 404", async () => {
    vi.setSystemTime(new Date("2027-01-31T20:59:59Z"))
    expect((await call()).status).toBe(200)
    vi.setSystemTime(new Date("2027-01-31T21:00:00Z"))
    for (const verb of Object.keys(VERBS) as (keyof typeof VERBS)[]) {
      expect((await call({ verb })).status).toBe(404)
    }
  })
})
