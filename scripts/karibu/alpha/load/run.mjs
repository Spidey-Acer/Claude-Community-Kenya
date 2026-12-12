/**
 * Scenario A: "the room" — 100 people in cohort `alpha-load`.
 * See docs/alpha/impact-lab-scenarios.md. Drives the real HTTP API.
 *
 *   node scripts/karibu/alpha/load/run.mjs            # all steps 1..8
 *   node scripts/karibu/alpha/load/run.mjs 1 2 3      # selected steps
 *
 * Sessions (cookie jars) are persisted to %TEMP%/alpha-load/sessions.json so
 * later steps (and the screenshot script) can reuse them. Per-step results go
 * to %TEMP%/alpha-load/results.json.
 */
import fs from "node:fs"
import path from "node:path"
import {
  BASE, Jar, Session, admin, api, closeDb, ensureEvent, fakeParticipant, fakeSubmission,
  MEMBER_PASSWORD, pool, signIn, sql, timed,
} from "../lib.mjs"

const COHORT = "alpha-load"
const DOMAIN = "load.alpha.test"
const N = 100
const TRACKS = [
  { key: "farm", label: "Farming", aliases: [] },
  { key: "health", label: "Health", aliases: [] },
]
const OUT = path.join(process.env.TEMP || "/tmp", "alpha-load")
fs.mkdirSync(OUT, { recursive: true })
const SESSIONS_FILE = path.join(OUT, "sessions.json")
const RESULTS_FILE = path.join(OUT, "results.json")

const steps = process.argv.slice(2).map(Number).filter(Boolean)
const want = (n) => steps.length === 0 || steps.includes(n)
const results = fs.existsSync(RESULTS_FILE) ? JSON.parse(fs.readFileSync(RESULTS_FILE, "utf8")) : {}
const save = () => fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2))
const log = (...a) => console.log(...a)

// ─── session persistence ───────────────────────────────────────────────────
const sessions = new Map() // email -> Session
function loadSessions() {
  if (!fs.existsSync(SESSIONS_FILE)) return
  for (const [email, cookies] of Object.entries(JSON.parse(fs.readFileSync(SESSIONS_FILE, "utf8")))) {
    const jar = new Jar(); for (const [k, v] of cookies) jar.cookies.set(k, v)
    sessions.set(email, new Session(email, jar))
  }
}
function saveSessions() {
  const o = {}; for (const [email, s] of sessions) o[email] = [...s.jar.cookies]
  fs.writeFileSync(SESSIONS_FILE, JSON.stringify(o))
}
loadSessions()

const people = Array.from({ length: N }, (_, k) => {
  const i = k + 1
  const p = fakeParticipant(i, DOMAIN)
  // Declare a track so partitionByTrack splits the room 50/50.
  p.interests = [TRACKS[k % 2].key]
  return p
})
const emails = people.map((p) => p.email)

function memberSession(email) {
  const s = sessions.get(email)
  if (!s) throw new Error(`no session for ${email}; run step 3 first`)
  return s
}

/** Raw signup (not the harness helper) so the status code and timing are recorded. */
async function signup(p) {
  const token = await (await fetch(`${BASE}/api/csrf-token`)).json()
  const t0 = performance.now()
  const res = await fetch(`${BASE}/api/signup`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-csrf-token": token.csrfToken },
    body: JSON.stringify({ firstName: p.firstName, lastName: p.lastName, email: p.email, password: MEMBER_PASSWORD }),
  })
  const ms = Math.round(performance.now() - t0)
  const text = await res.text()
  return { status: res.status, ms, text: text.slice(0, 200) }
}

async function timedSignIn(email) {
  const t0 = performance.now()
  try {
    const s = await signIn(email, MEMBER_PASSWORD)
    sessions.set(email, s)
    return { status: 200, ms: Math.round(performance.now() - t0) }
  } catch (e) {
    return { status: 0, ms: Math.round(performance.now() - t0), error: String(e.message) }
  }
}

const nonOk = (rs, okSet = [200]) => rs.filter((r) => !okSet.includes(r.status)).map((r) => ({ status: r.status, ms: r.ms, body: (r.text ?? JSON.stringify(r.json) ?? r.error ?? "").slice(0, 200) }))

const adm = await admin()
log("admin session:", adm.email)

// ─── Step 1: event ─────────────────────────────────────────────────────────
if (want(1)) {
  log("\n== Step 1: create event + LIVE")
  const t0 = performance.now()
  await ensureEvent(adm, { cohort: COHORT, name: "Alpha load event", tracks: TRACKS })
  const ms = Math.round(performance.now() - t0)
  const ev = await api(adm, "GET", "/api/admin/impact-lab/events")
  const mine = (ev.json?.data?.events ?? []).find((e) => e.cohort === COHORT)
  log("event:", mine?.cohort, mine?.status, "tracks:", (mine?.tracks ?? []).map((t) => t.key).join(","), `ensureEvent ${ms}ms, events GET ${ev.status} ${ev.ms}ms`)
  results.step1 = { ms, eventsGet: { status: ev.status, ms: ev.ms }, event: { cohort: mine?.cohort, status: mine?.status, tracks: mine?.tracks } }
  save()
}

// ─── Step 2: 100 signups (20 in flight), 100 participants (20 in flight) ──
if (want(2)) {
  log("\n== Step 2: signups x100 (20 in flight)")
  const su = await pool(people, 20, (p) => signup(p))
  const suT = timed("signup", su)
  log("  non-2xx/409:", JSON.stringify(nonOk(su, [200, 201, 409]).slice(0, 5)))

  log("== Step 2: admin adds participants x100 (20 in flight)")
  const pa = await pool(people, 20, (p) => api(adm, "POST", `/api/admin/impact-lab/participants?cohort=${COHORT}`, p))
  const paT = timed("participants POST", pa)
  const bad = nonOk(pa, [201, 409])
  log("  not 201/409:", JSON.stringify(bad.slice(0, 5)))
  const firstBadIdx = pa.findIndex((r) => ![201, 409].includes(r.status))
  const rows = await sql(`select count(*)::int as n, count(distinct email)::int as d from impact_lab_participants where cohort = $1`, [COHORT])
  log("  db participants:", rows[0])
  results.step2 = { signup: suT, signupNonOk: nonOk(su, [200, 201, 409]), participants: paT, participantsNonOk: bad, firstBadIdx, db: rows[0] }
  save()
}

// ─── Step 3: all sign in; fetch profile + team (25 in flight) ──────────────
if (want(3)) {
  log("\n== Step 3: sign in x100 (25 in flight)")
  const si = await pool(emails, 25, (e) => timedSignIn(e))
  const siT = timed("signIn", si)
  log("  failures:", JSON.stringify(si.filter((r) => r.status !== 200).slice(0, 5)))
  saveSessions()

  log("== Step 3: profile + team GET concurrently (25 in flight)")
  const pr = await pool(emails, 25, async (e) => {
    const s = memberSession(e)
    const [profile, team] = await Promise.all([
      api(s, "GET", `/api/impact-lab/profile?cohort=${COHORT}`),
      api(s, "GET", `/api/impact-lab/team?cohort=${COHORT}`),
    ])
    return { profile, team }
  })
  const prT = timed("profile GET", pr.map((r) => r.profile))
  const tmT = timed("team GET (pre-match)", pr.map((r) => r.team))
  const teamStates = {}; const profStates = {}
  for (const r of pr) {
    teamStates[r.team.json?.status ?? `http${r.team.status}`] = (teamStates[r.team.json?.status ?? `http${r.team.status}`] || 0) + 1
    const k = r.profile.json?.registered === true ? "registered" : `other:${r.profile.status}`
    profStates[k] = (profStates[k] || 0) + 1
  }
  log("  team states:", JSON.stringify(teamStates), " profile states:", JSON.stringify(profStates))
  results.step3 = { signIn: siT, signInFailures: si.filter((r) => r.status !== 200), profile: prT, team: tmT, teamStates, profStates,
    profileNonOk: nonOk(pr.map((r) => r.profile)), teamNonOk: nonOk(pr.map((r) => r.team)) }
  save()
}

// ─── Step 4: match + save final ─────────────────────────────────────────────
if (want(4)) {
  log("\n== Step 4: admin match + save run as final")
  const settings = { desiredTeamSize: 4, minTeamSize: 3, maxTeamSize: 4, partitionByTrack: true, allowUnassignedParticipants: true }
  const match = await api(adm, "POST", "/api/admin/impact-lab/match", { cohort: COHORT, settings })
  log("  match:", match.status, `${match.ms}ms`, match.ok ? "" : match.text.slice(0, 300))
  const result = match.json?.data?.result
  const teams = result?.teams ?? []
  const sizes = {}; for (const t of teams) sizes[t.memberIds.length] = (sizes[t.memberIds.length] || 0) + 1
  const byTrack = {}; for (const t of teams) byTrack[t.trackKey ?? "none"] = (byTrack[t.trackKey ?? "none"] || 0) + 1
  log(`  teams=${teams.length} sizes=${JSON.stringify(sizes)} byTrack=${JSON.stringify(byTrack)} unassigned=${result?.unassignedIds?.length} warnings=${result?.warnings?.length} avg=${result?.averageScore}`)
  for (const w of (result?.warnings ?? []).slice(0, 5)) log("   warn:", w)
  const tablesInMatch = teams.filter((t) => typeof t.table === "number").length

  const saved = await api(adm, "POST", "/api/admin/impact-lab/runs", { cohort: COHORT, name: "Alpha load run", notes: "Scenario A", settings, result })
  log("  save run:", saved.status, `${saved.ms}ms`, saved.ok ? saved.json.data.id : saved.text.slice(0, 300))
  const runId = saved.json?.data?.id
  let fin = null
  if (runId) {
    fin = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { isFinal: true })
    log("  mark final:", fin.status, `${fin.ms}ms`, fin.ok ? "" : fin.text.slice(0, 300))
  }
  const dbRuns = await sql(`select id, "isFinal", jsonb_array_length(result->'teams')::int as teams, (select count(*)::int from jsonb_array_elements(result->'teams') t where t ? 'table') as teams_with_table from impact_lab_match_runs where cohort = $1 order by "createdAt"`, [COHORT])
  log("  db runs:", JSON.stringify(dbRuns))
  // Consenting people with no team?
  const consenting = await sql(`select id from impact_lab_participants where cohort = $1 and "consentToMatch" = true`, [COHORT])
  const assigned = new Set(teams.flatMap((t) => t.memberIds))
  const consentingUnassigned = consenting.filter((r) => !assigned.has(r.id)).length
  log(`  consenting=${consenting.length} assigned=${assigned.size} consentingUnassigned=${consentingUnassigned}`)
  results.step4 = { match: { status: match.status, ms: match.ms }, save: { status: saved.status, ms: saved.ms }, final: fin && { status: fin.status, ms: fin.ms }, runId,
    teams: teams.length, sizes, byTrack, unassigned: result?.unassignedIds?.length, warnings: result?.warnings, tablesInMatch, dbRuns, consenting: consenting.length, assigned: assigned.size, consentingUnassigned }
  save()
}

// ─── Step 5: 100 members fetch team at once ────────────────────────────────
if (want(5)) {
  log("\n== Step 5: team GET x100, all at once")
  const tr = await pool(emails, 100, (e) => api(memberSession(e), "GET", `/api/impact-lab/team?cohort=${COHORT}`))
  const trT = timed("team GET (reveal, 100 in flight)", tr)
  const states = {}; for (const r of tr) { const k = r.json?.status ?? `http${r.status}`; states[k] = (states[k] || 0) + 1 }
  log("  states:", JSON.stringify(states))
  const teamOf = {}; for (let k = 0; k < tr.length; k++) if (tr[k].json?.team) teamOf[emails[k]] = { id: tr[k].json.team.id, name: tr[k].json.team.teamName, members: tr[k].json.team.members.map((m) => m.id), trackKey: tr[k].json.team.trackKey, table: tr[k].json.team.table }
  fs.writeFileSync(path.join(OUT, "teamOf.json"), JSON.stringify(teamOf, null, 2))
  // Also a sequential-ish baseline (10 in flight) to compare against 100 in flight
  const tr10 = await pool(emails.slice(0, 25), 5, (e) => api(memberSession(e), "GET", `/api/impact-lab/team?cohort=${COHORT}`))
  const tr10T = timed("team GET (reveal, 5 in flight, n=25)", tr10)
  results.step5 = { all: trT, states, nonOk: nonOk(tr), baseline5: tr10T, distinctTeamsSeen: new Set(Object.values(teamOf).map((t) => t.id)).size }
  save()
}

// ─── Step 6: submissions — 1 creator per team, then every other member edits ─
if (want(6)) {
  log("\n== Step 6: submissions")
  const teamOf = JSON.parse(fs.readFileSync(path.join(OUT, "teamOf.json"), "utf8"))
  const byTeam = new Map()
  for (const [email, t] of Object.entries(teamOf)) { if (!byTeam.has(t.id)) byTeam.set(t.id, { ...t, emails: [] }); byTeam.get(t.id).emails.push(email) }
  const teams = [...byTeam.values()]
  log(`  ${teams.length} teams; members with a team: ${Object.keys(teamOf).length}`)

  // Attempt 1 sent fakeSubmission() verbatim (videoUrl/screenshotUrl: null, the
  // same shape the GET returns) and every PUT was refused with 400 — see the
  // report. Attempt 2 omits null fields, which is what the dashboard form does.
  const stripNulls = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null))
  const creators = teams.map((t) => ({ team: t, email: t.emails[0], body: stripNulls(fakeSubmission(t.name, 0)) }))
  const cr = await pool(creators, 25, (c) => api(memberSession(c.email), "PUT", `/api/impact-lab/submission?cohort=${COHORT}`, c.body))
  const crT = timed("submission PUT (create, 25 in flight)", cr)
  log("  non-200:", JSON.stringify(nonOk(cr).slice(0, 5)))

  const editors = []
  for (const t of teams) t.emails.slice(1).forEach((email, j) => editors.push({ team: t, email, rev: 100 + j, body: stripNulls(fakeSubmission(t.name, 100 + j)) }))
  log(`  ${editors.length} editors`)
  const ed = await pool(editors, 25, (c) => api(memberSession(c.email), "PUT", `/api/impact-lab/submission?cohort=${COHORT}`, c.body))
  const edT = timed("submission PUT (edit, 25 in flight)", ed)
  log("  non-200:", JSON.stringify(nonOk(ed).slice(0, 5)))

  // Verify: exactly one row per team, content consistent with lastEditedByEmail.
  const runId = results.step4?.runId
  const rows = await sql(`select "teamId", "projectName", "lastEditedByEmail", "createdByEmail", "updatedAt" from impact_lab_submissions where cohort = $1`, [COHORT])
  const allRows = await sql(`select count(*)::int as n, count(distinct ("runId","teamId"))::int as d from impact_lab_submissions where cohort = $1`, [COHORT])
  log("  db submissions:", JSON.stringify(allRows[0]))
  const inconsistent = []; const lostEdits = []
  for (const t of teams) {
    const row = rows.find((r) => r.teamId === t.id)
    if (!row) { lostEdits.push({ team: t.id, reason: "no row" }); continue }
    // which request produced the stored content?
    const rev = Number((row.projectName.match(/project (\d+)$/) || [])[1])
    const expectedEditor = rev === 0 ? t.emails[0] : t.emails[1 + (rev - 100)]
    if (expectedEditor !== row.lastEditedByEmail) inconsistent.push({ team: t.id, rev, lastEditedByEmail: row.lastEditedByEmail, expectedEditor })
    // The last successful edit for this team by wall-clock response order: we
    // cannot know server order, but the stored revision must be one of the
    // successful editors' revisions (or 0 only if the team had no editors).
    const okEditorRevs = editors.filter((e, k) => e.team.id === t.id && ed[k].status === 200).map((e) => e.rev)
    if (okEditorRevs.length > 0 && !okEditorRevs.includes(rev)) lostEdits.push({ team: t.id, storedRev: rev, okEditorRevs })
  }
  log("  inconsistent (content vs lastEditedBy):", inconsistent.length, " lost edits:", lostEdits.length)
  // Each team's GET as the creator reflects the stored row
  const g = await pool(teams, 25, (t) => api(memberSession(t.emails[0]), "GET", `/api/impact-lab/submission?cohort=${COHORT}`))
  const gT = timed("submission GET (per team)", g)
  const getMismatch = teams.filter((t, k) => { const row = rows.find((r) => r.teamId === t.id); return row && g[k].json?.submission?.projectName !== row.projectName }).map((t) => t.id)
  log("  GET/DB mismatches:", getMismatch.length)
  results.step6 = { teams: teams.length, create: crT, createNonOk: nonOk(cr), editors: editors.length, edit: edT, editNonOk: nonOk(ed), db: allRows[0], runId, inconsistent, lostEdits, get: gT, getMismatch }
  save()
}

// ─── Step 7: admin lists + export ──────────────────────────────────────────
if (want(7)) {
  log("\n== Step 7: admin lists + CSV export")
  const reps = 3
  const out = {}
  for (const [label, p] of [["submissions", `/api/admin/impact-lab/submissions?cohort=${COHORT}`], ["participants", `/api/admin/impact-lab/participants?cohort=${COHORT}`], ["runs", `/api/admin/impact-lab/runs?cohort=${COHORT}`], ["export", `/api/admin/impact-lab/submissions/export?cohort=${COHORT}`]]) {
    const rs = []
    for (let k = 0; k < reps; k++) rs.push(await api(adm, "GET", p))
    const t = timed(`admin ${label} GET`, rs)
    const last = rs[rs.length - 1]
    let detail = {}
    if (label === "submissions") detail = { count: last.json?.data?.submissions?.length, teamCount: last.json?.data?.teamCount, missing: last.json?.data?.missing?.length, stale: last.json?.data?.staleRunIds?.length }
    if (label === "participants") detail = { count: last.json?.data?.length }
    if (label === "runs") detail = { count: last.json?.data?.length, final: last.json?.data?.filter((r) => r.isFinal).length, summary: last.json?.data?.[0] }
    if (label === "export") { const lines = last.text.split(/\r?\n/).filter(Boolean); detail = { lines: lines.length, contentType: last.headers.get("content-type"), header: lines[0]?.slice(0, 120) } }
    log("  ", label, JSON.stringify(detail))
    out[label] = { ...t, detail }
  }
  const pages = {}
  for (const tab of ["participants", "teams", "submissions"]) {
    const t0 = performance.now()
    const res = await fetch(`${BASE}/admin/impact-lab?tab=${tab}&cohort=${COHORT}`, { headers: { cookie: adm.jar.header() }, redirect: "manual" })
    await res.text()
    pages[tab] = { status: res.status, ms: Math.round(performance.now() - t0) }
  }
  log("  admin page SSR:", JSON.stringify(pages))
  results.step7 = { ...out, pages }
  save()
}

// ─── Step 8: reveal moment — team + submission for everyone, 50 in flight ──
if (want(8)) {
  log("\n== Step 8: team + submission GET x100 each (200 req, 50 in flight)")
  const reqs = []
  for (const e of emails) { reqs.push({ e, p: `/api/impact-lab/team?cohort=${COHORT}` }); reqs.push({ e, p: `/api/impact-lab/submission?cohort=${COHORT}` }) }
  for (let i = reqs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [reqs[i], reqs[j]] = [reqs[j], reqs[i]] }
  const t0 = performance.now()
  const rs = await pool(reqs, 50, (r) => api(memberSession(r.e), "GET", r.p))
  const wall = Math.round(performance.now() - t0)
  const all = timed("reveal (200 req, 50 in flight)", rs)
  const teamT = timed("  team GET", rs.filter((_, k) => reqs[k].p.includes("/team")))
  const subT = timed("  submission GET", rs.filter((_, k) => reqs[k].p.includes("/submission")))
  const states = {}; for (let k = 0; k < rs.length; k++) { const key = `${reqs[k].p.includes("/team") ? "team" : "sub"}:${rs[k].json?.status ?? `http${rs[k].status}`}`; states[key] = (states[key] || 0) + 1 }
  log("  wall:", wall, "ms  states:", JSON.stringify(states))
  log("  non-200:", JSON.stringify(nonOk(rs).slice(0, 10)))
  results.step8 = { wall, all, team: teamT, submission: subT, states, nonOk: nonOk(rs) }
  save()
}

// ─── DB truth ──────────────────────────────────────────────────────────────
{
  const p = await sql(`select count(*)::int as n, count(distinct email)::int as distinct_emails from impact_lab_participants where cohort = $1`, [COHORT])
  const r = await sql(`select count(*)::int as n, sum(case when "isFinal" then 1 else 0 end)::int as final from impact_lab_match_runs where cohort = $1`, [COHORT])
  const s = await sql(`select count(*)::int as n, count(distinct ("runId","teamId"))::int as distinct_keys from impact_lab_submissions where cohort = $1`, [COHORT])
  log("\nDB truth:", JSON.stringify({ participants: p[0], runs: r[0], submissions: s[0] }))
  results.db = { participants: p[0], runs: r[0], submissions: s[0], at: new Date().toISOString() }
  save()
}
saveSessions()
await closeDb()
