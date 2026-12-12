/**
 * Alpha-test harness for the Impact Lab.
 *
 * Drives the REAL app through its HTTP API (the same routes the browser
 * calls) against the local embedded Postgres, so a scenario script behaves
 * exactly like a room full of people on the site. Nothing here is mocked.
 *
 * Needs: `npm run db:local` running, `npm run dev` on BASE (default
 * http://localhost:3000), `.env.local` with DATABASE_URL and
 * SEED_ADMIN_PASSWORD (the seeded super-admin).
 *
 * Usage from a scenario script:
 *   import { admin, member, signupMember, api, sql, pool, timed } from "./lib.mjs"
 *
 * Every API call returns { status, ok, json, ms } and never throws on a
 * non-2xx response — scenarios assert on status codes on purpose, because
 * the wrong status code IS the bug we are hunting.
 */

import { config } from "dotenv"
import pg from "pg"

config({ path: [".env.local", ".env"], quiet: true })

export const BASE = process.env.ALPHA_BASE_URL || "http://localhost:3000"
export const ADMIN_EMAIL = process.env.ALPHA_ADMIN_EMAIL || "claudecommunitykenya@gmail.com"
export const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || ""
export const MEMBER_PASSWORD = "AlphaTester-2026!"

// ─── Cookies ────────────────────────────────────────────────────────────────

/** Minimal cookie jar: keeps the last value of every Set-Cookie name. */
export class Jar {
  constructor() { this.cookies = new Map() }
  absorb(res) {
    const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : []
    for (const line of raw) {
      const [pair] = line.split(";")
      const i = pair.indexOf("=")
      if (i > 0) this.cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim())
    }
  }
  header() { return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") }
}

// ─── Sessions ───────────────────────────────────────────────────────────────

/** Sign in with NextAuth credentials. Returns a Session usable with api(). */
export async function signIn(email, password) {
  const jar = new Jar()
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`)
  jar.absorb(csrfRes)
  const { csrfToken } = await csrfRes.json()
  const body = new URLSearchParams({ csrfToken, email, password })
  const res = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", cookie: jar.header() },
    body,
    redirect: "manual",
  })
  jar.absorb(res)
  const location = res.headers.get("location") || ""
  if (!jar.cookies.has("authjs.session-token") || location.includes("error=")) {
    throw new Error(`sign-in failed for ${email}: ${res.status} ${location}`)
  }
  return new Session(email, jar)
}

export class Session {
  constructor(email, jar) { this.email = email; this.jar = jar; this.csrf = null }
  async csrfToken() {
    if (this.csrf) return this.csrf
    const res = await fetch(`${BASE}/api/csrf-token`, { headers: { cookie: this.jar.header() } })
    this.csrf = (await res.json()).csrfToken
    return this.csrf
  }
}

/** Seeded super-admin session. */
export async function admin() { return signIn(ADMIN_EMAIL, ADMIN_PASSWORD) }

/** Sign a member in (they must already exist — see signupMember). */
export async function member(email, password = MEMBER_PASSWORD) { return signIn(email, password) }

/**
 * Create a member account through the public signup API (email verification
 * is off locally, so the account is usable at once) and sign it in.
 * Idempotent: an account that already exists is just signed in.
 */
export async function signupMember({ email, firstName, lastName, password = MEMBER_PASSWORD }) {
  const token = await (await fetch(`${BASE}/api/csrf-token`)).json()
  const res = await fetch(`${BASE}/api/signup`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-csrf-token": token.csrfToken },
    body: JSON.stringify({ firstName, lastName, email, password }),
  })
  if (!res.ok && res.status !== 409) {
    const text = await res.text()
    if (!/already/i.test(text)) throw new Error(`signup ${email}: ${res.status} ${text.slice(0, 200)}`)
  }
  return signIn(email, password)
}

// ─── API calls ──────────────────────────────────────────────────────────────

/**
 * Call an API route as a session. `path` is relative to BASE and may carry a
 * query string. Writes get the CSRF header automatically.
 * Returns { status, ok, json, text, ms, headers } — never throws on 4xx/5xx.
 */
export async function api(session, method, path, body) {
  const headers = { cookie: session.jar.header() }
  if (body !== undefined) {
    headers["content-type"] = "application/json"
  }
  if (method !== "GET" && method !== "HEAD") headers["x-csrf-token"] = await session.csrfToken()
  const t0 = performance.now()
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  const ms = Math.round(performance.now() - t0)
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch { /* HTML or empty */ }
  return { status: res.status, ok: res.ok, json, text, ms, headers: res.headers }
}

/** GET a page as a session; returns { status, ms, html }. For "does the page render" checks. */
export async function page(session, path) {
  const t0 = performance.now()
  const res = await fetch(`${BASE}${path}`, { headers: { cookie: session ? session.jar.header() : "" }, redirect: "manual" })
  const html = await res.text()
  return { status: res.status, ms: Math.round(performance.now() - t0), html, location: res.headers.get("location") }
}

// ─── Database (read, and the few writes the API has no route for) ──────────

let client = null
export async function sql(text, params = []) {
  if (!client) {
    client = new pg.Client({ connectionString: process.env.DATABASE_URL })
    await client.connect()
  }
  return (await client.query(text, params)).rows
}
export async function closeDb() { if (client) { await client.end(); client = null } }

/** The platform has no organisation API yet; events need one. */
export async function ensureOrganisation(slug = "alpha-org", name = "Alpha Test Org") {
  const rows = await sql(`select id from organisations where slug = $1`, [slug])
  if (rows[0]) return rows[0].id
  const id = `org_${slug.replace(/[^a-z0-9]/g, "")}_${Date.now().toString(36)}`
  await sql(
    `insert into organisations (id, slug, name, "createdAt", "updatedAt") values ($1, $2, $3, now(), now())`,
    [id, slug, name],
  )
  return id
}

/**
 * Create (or reuse) an Impact Lab event through the admin API and put it in
 * the given status. Returns the cohort slug.
 */
export async function ensureEvent(adm, { cohort, name, tracks, status = "LIVE" }) {
  const organisationId = await ensureOrganisation()
  const existing = await api(adm, "GET", `/api/admin/impact-lab/events`)
  const list = existing.json?.data?.events ?? []
  const found = Array.isArray(list) ? list.find((e) => e.cohort === cohort) : null
  if (!found) {
    const created = await api(adm, "POST", `/api/admin/impact-lab/events`, {
      organisationId,
      cohort,
      name,
      titleLead: "Impact Lab",
      titleAccent: name,
      dates: "12 December 2026",
      location: "Nairobi (alpha test)",
      formatNote: "One-day build sprint used for alpha testing.",
      tracks,
    })
    if (!created.ok) throw new Error(`create event ${cohort}: ${created.status} ${created.text.slice(0, 300)}`)
  }
  if ((found?.status ?? "DRAFT") !== status) {
    const moved = await api(adm, "PATCH", `/api/admin/impact-lab/events`, { cohort, status })
    if (!moved.ok) throw new Error(`event ${cohort} → ${status}: ${moved.status} ${moved.text.slice(0, 300)}`)
  }
  return cohort
}

// ─── Concurrency + timing ───────────────────────────────────────────────────

/** Run fn over items with at most n in flight. Returns results in order. */
export async function pool(items, n, fn) {
  const out = new Array(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker))
  return out
}

/** Summarise a list of { ms, status } results. */
export function timed(label, results) {
  const ms = results.map((r) => r.ms).sort((a, b) => a - b)
  const p = (q) => ms[Math.min(ms.length - 1, Math.floor(q * ms.length))] ?? 0
  const byStatus = {}
  for (const r of results) byStatus[r.status] = (byStatus[r.status] || 0) + 1
  const line = `${label}: n=${results.length} p50=${p(0.5)}ms p95=${p(0.95)}ms max=${ms[ms.length - 1] ?? 0}ms statuses=${JSON.stringify(byStatus)}`
  console.log(line)
  return { label, n: results.length, p50: p(0.5), p95: p(0.95), max: ms[ms.length - 1] ?? 0, byStatus, line }
}

/** Deterministic fake participant profile #i for a cohort. */
export function fakeParticipant(i, domain) {
  const roles = ["Frontend developer", "Backend developer", "Designer", "Data scientist", "Product manager", "Mobile developer"]
  const skills = [["react", "nextjs"], ["python", "fastapi"], ["figma", "ux"], ["pandas", "sql"], ["notion", "roadmaps"], ["flutter", "dart"]]
  const levels = ["BEGINNER", "INTERMEDIATE", "ADVANCED"]
  const n = String(i).padStart(3, "0")
  return {
    fullName: `Alpha Tester ${n}`,
    firstName: "Alpha",
    lastName: `Tester ${n}`,
    email: `alpha${n}@${domain}`,
    phone: null,
    institution: i % 3 === 0 ? "University of Nairobi" : i % 3 === 1 ? "Strathmore" : "Moringa",
    experienceLevel: levels[i % 3],
    primaryRole: roles[i % roles.length],
    secondaryRoles: [],
    technicalSkills: skills[i % skills.length],
    interests: [],
    availability: ["full-day"],
    projectIdeas: null,
    preferredTeammates: [],
    blockedTeammates: [],
    consentToMatch: true,
    consentToShareContact: i % 2 === 0,
  }
}

/** A plausible submission body. */
export function fakeSubmission(teamName, i = 0) {
  return {
    projectName: `${teamName} project ${i}`,
    pitch: `A one-line pitch for ${teamName}, revision ${i}.`,
    description: "What it does, how it was built, who it is for. Long enough to count as a description.",
    worksVsMocked: "The API and the UI work; payments are mocked.",
    claudeUsage: "Claude Code wrote the scaffolding and the tests.",
    track: "",
    problemTackled: "Farmers cannot get price information quickly.",
    repoUrl: "https://github.com/example/alpha",
    demoUrl: "https://example.com/demo",
    videoUrl: null,
    slidesUrl: "https://docs.google.com/presentation/d/alpha",
    screenshotUrl: null,
  }
}
