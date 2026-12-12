/**
 * Scenario C — the clock (submission window + immutability).
 * Cohort alpha-window, 8 people, one track, two teams of 4.
 *
 *   node scripts/karibu/alpha/window/scenario-c.mjs
 *
 * Writes %TEMP%/alpha-window/log.jsonl (one row per call) and screenshots.
 * Nothing is fixed here; refusals that should have happened are recorded as
 * findings in the log (verdict FAIL) and the run keeps going.
 */
import fs from "node:fs"
import { spawnSync } from "node:child_process"
import {
  admin, api as api0, closeDb, ensureEvent, fakeParticipant, fakeSubmission, member, signupMember, sql, pool, BASE,
} from "../lib.mjs"

const cohort = "alpha-window"
const domain = "window.alpha.test"
const Q = `?cohort=${cohort}`
const OUT = (process.env.TEMP || "/tmp").replace(/\\/g, "/") + "/alpha-window"
fs.mkdirSync(OUT, { recursive: true })
const LOG = `${OUT}/log.jsonl`
fs.writeFileSync(LOG, "")
const ts = () => new Date().toISOString()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const START = Number(process.env.START || 1)
const findings = []
/** fakeSubmission sends null for optional links; the API refuses null (see finding), so send "" as the form does. */
const sub = (name, i) => ({ ...fakeSubmission(name, i), videoUrl: "", screenshotUrl: "" })
/** api() with a retry on transport errors (ECONNRESET from the dev server) so one hiccup does not abort a 5-minute run. */
async function api(...a) {
  for (let k = 0; k < 3; k++) {
    try { return await api0(...a) } catch (e) { console.log(`[${ts()}] NETWORK ${e.cause?.code ?? e.message} on ${a[1]} ${a[2]} — retry ${k + 1}`); await sleep(1500) }
  }
  return { status: 0, ok: false, json: null, text: "network error after 3 attempts", ms: 0 }
}

function rec(step, label, r, verdict = "", note = "") {
  const row = { t: ts(), step, label, status: r?.status ?? null, ms: r?.ms ?? null, body: (r?.text ?? "").slice(0, 400), verdict, note }
  fs.appendFileSync(LOG, JSON.stringify(row) + "\n")
  console.log(`[${row.t}] S${step} ${label} -> ${row.status ?? "-"} ${row.ms != null ? row.ms + "ms" : ""} ${verdict} ${note}`.trim())
  if (verdict === "FAIL") findings.push(row)
  return row
}
function expect(step, label, r, want, extra = "") {
  const ok = typeof want === "function" ? want(r) : r.status === want
  return rec(step, label, r, ok ? "PASS" : "FAIL", ok ? extra : `expected ${typeof want === "function" ? "predicate" : want}; got ${r.status} ${(r.text || "").slice(0, 200)} ${extra}`)
}
function shot(session, name, path = `/dashboard/impact-lab${Q}&intro=off`) {
  const tok = session.jar.cookies.get("authjs.session-token")
  const res = spawnSync(process.execPath, ["scripts/karibu/alpha/window/shot.mjs", tok, OUT, `${BASE}${path}`, name, "1280"], { encoding: "utf8", timeout: 150000 })
  const line = (res.stdout || "").trim() + (res.stderr ? " STDERR " + res.stderr.trim().slice(0, 300) : "")
  rec("shot", name, null, "", line)
  return line
}
async function snapshotText(runId) {
  const r = await sql(`select "resultsSnapshot"::text as s, "resultsPublishedAt"::text as p, "judgingClosedAt"::text as j, "submissionsCloseAt"::text as c from impact_lab_match_runs where id = $1`, [runId])
  return r[0]
}

// ─── Step 1: setup ─────────────────────────────────────────────────────────
console.log(`== Scenario C start ${ts()} base=${BASE}`)
const adm = await admin()
await ensureEvent(adm, { cohort, name: "Alpha window event", tracks: [{ key: "farm", label: "Farming", aliases: [] }] })
const ev0 = await api(adm, "GET", "/api/admin/impact-lab/events")
const evRow = (ev0.json?.data?.events ?? []).find((e) => e.cohort === cohort)
rec(1, "event", ev0, evRow?.status === "LIVE" ? "PASS" : "FAIL", `status=${evRow?.status}`)

const people = Array.from({ length: 8 }, (_, i) => fakeParticipant(i + 1, domain))
const signups = await pool(people, 4, (p) => signupMember(p))
rec(1, "signup x8", { status: 200, ms: 0, text: signups.map((s) => s.email).join(",") }, "PASS")
const adds = await pool(people, 4, (p) => api(adm, "POST", `/api/admin/impact-lab/participants${Q}`, p))
rec(1, "add participants x8", { status: adds.every((a) => a.ok || a.status === 409) ? 200 : 500, ms: Math.max(...adds.map((a) => a.ms)), text: adds.map((a) => a.status).join(",") }, adds.every((a) => a.ok || a.status === 409) ? "PASS" : "FAIL")

const settings = { minTeamSize: 4, maxTeamSize: 4 }
const matched = await api(adm, "POST", "/api/admin/impact-lab/match", { cohort, settings })
expect(1, "POST match", matched, 200, `teams=${matched.json?.data?.result?.teams?.length} unassigned=${matched.json?.data?.result?.unassignedIds?.length}`)
let runId
const existingFinal = await sql(`select id from impact_lab_match_runs where cohort = $1 and "isFinal"`, [cohort])
if (existingFinal[0]) {
  runId = existingFinal[0].id
  rec(1, "reuse final run", null, "", runId)
} else {
  const saved = await api(adm, "POST", "/api/admin/impact-lab/runs", { cohort, name: "Alpha window run", settings, result: matched.json.data.result })
  expect(1, "POST runs (save)", saved, 201)
  runId = saved.json?.data?.id
  const fin = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { isFinal: true })
  expect(1, "PATCH run isFinal", fin, 200, `submissionsCloseAt=${fin.json?.data?.submissionsCloseAt}`)
}
console.log("RUN ID:", runId)
const runRow = await sql(`select result from impact_lab_match_runs where id = $1`, [runId])
const teams = runRow[0].result.teams
rec(1, "teams in final run", null, teams.length === 2 && teams.every((t) => t.memberIds.length === 4) ? "PASS" : "FAIL", teams.map((t) => `${t.id}:${t.name}:${t.memberIds.length}`).join(" | "))

// pick a member of team A and one of team B
const partRows = await sql(`select id, email from impact_lab_participants where cohort = $1`, [cohort])
const emailById = new Map(partRows.map((r) => [r.id, r.email]))
const teamA = teams[0], teamB = teams[1]
const mA = await member(emailById.get(teamA.memberIds[0]))
const mA2 = await member(emailById.get(teamA.memberIds[1]))
const mB = await member(emailById.get(teamB.memberIds[0]))
console.log("member A:", mA.email, "team", teamA.name, "| member B:", mB.email, "team", teamB.name)

// ─── Step 2: open, create + edit twice ─────────────────────────────────────
let submissionId
if (START <= 5) {
const g0 = await api(mA, "GET", `/api/impact-lab/submission${Q}`)
expect(2, "GET submission (none yet)", g0, (r) => r.status === 200 && r.json?.status === "open" && r.json?.closeAt === null, `status=${g0.json?.status} closeAt=${g0.json?.closeAt}`)
const body0 = sub(teamA.name, 0)
const p0 = await api(mA, "PUT", `/api/impact-lab/submission${Q}`, body0)
expect(2, "PUT create rev0", p0, 200)
for (const i of [1, 2]) {
  const b = sub(teamA.name, i)
  const p = await api(mA, "PUT", `/api/impact-lab/submission${Q}`, b)
  expect(2, `PUT edit rev${i}`, p, 200)
  const g = await api(mA, "GET", `/api/impact-lab/submission${Q}`)
  expect(2, `GET after rev${i}`, g, (r) => r.status === 200 && r.json?.status === "open" && r.json?.submission?.projectName === b.projectName, `status=${g.json?.status} projectName=${g.json?.submission?.projectName}`)
}
const subRow = await sql(`select id, "projectName", status from impact_lab_submissions where "runId" = $1 and "teamId" = $2`, [runId, teamA.id])
submissionId = subRow[0]?.id
rec(2, "submission row", null, subRow.length === 1 ? "PASS" : "FAIL", JSON.stringify(subRow[0]))
shot(mA, "01-open-state")

// ─── Step 3: set the deadline 90 s out via the run PATCH ────────────────────
const closeAt1 = new Date(Date.now() + 90_000)
const setDl = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { submissionsCloseAt: closeAt1.toISOString() })
expect(3, "PATCH run submissionsCloseAt (+90s)", setDl, (r) => r.status === 200 && new Date(r.json?.data?.submissionsCloseAt).getTime() === closeAt1.getTime(), `stored=${setDl.json?.data?.submissionsCloseAt}`)
// Side probes: offset-less datetime must be refused (documented), null clears.
const noOffset = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { submissionsCloseAt: "2026-12-12T23:59:00" })
expect(3, "PATCH run offset-less datetime", noOffset, 400, `error=${noOffset.json?.error}`)
const g3 = await api(mA, "GET", `/api/impact-lab/submission${Q}`)
expect(3, "GET sees closeAt", g3, (r) => r.status === 200 && r.json?.status === "open" && r.json?.closeAt === closeAt1.toISOString(), `status=${g3.json?.status} closeAt=${g3.json?.closeAt} serverNow=${g3.json?.serverNow}`)

// ─── Step 4: poll every 15 s until the deadline ─────────────────────────────
let rev = 3
while (true) {
  const now = Date.now()
  const left = closeAt1.getTime() - now
  if (left <= 0) break
  const b = sub(teamA.name, rev)
  const p = await api(mA, "PUT", `/api/impact-lab/submission${Q}`, b)
  expect(4, `PUT rev${rev} (T-${Math.round(left / 1000)}s)`, p, 200)
  rev++
  const g = await api(mA, "GET", `/api/impact-lab/submission${Q}`)
  const serverLeft = new Date(g.json?.closeAt).getTime() - new Date(g.json?.serverNow).getTime()
  expect(4, `GET poll (T-${Math.round(left / 1000)}s)`, g, (r) => r.status === 200 && r.json?.status === (serverLeft > 0 ? "open" : "closed"), `status=${g.json?.status} serverNow=${g.json?.serverNow} serverLeft=${serverLeft}ms`)
  const waitMs = Math.min(15_000, closeAt1.getTime() - Date.now() + 300)
  if (waitMs > 0) await sleep(waitMs)
}
await sleep(200)
const lastSaved = sub(teamA.name, rev - 1)
const pClosed = await api(mA, "PUT", `/api/impact-lab/submission${Q}`, sub(teamA.name, 99))
expect(4, "PUT after deadline", pClosed, (r) => r.status === 403 && /Submissions are closed/.test(r.json?.error ?? ""), `error="${pClosed.json?.error}" code=${pClosed.json?.code}`)
const gClosed = await api(mA, "GET", `/api/impact-lab/submission${Q}`)
expect(4, "GET after deadline", gClosed, (r) => r.status === 200 && r.json?.status === "closed" && r.json?.submission?.projectName === lastSaved.projectName, `status=${gClosed.json?.status} projectName=${gClosed.json?.submission?.projectName} serverNow=${gClosed.json?.serverNow} closeAt=${gClosed.json?.closeAt}`)
const gClosedB = await api(mB, "GET", `/api/impact-lab/submission${Q}`)
expect(4, "GET after deadline (team B, no submission)", gClosedB, (r) => r.status === 200 && r.json?.status === "closed", `status=${gClosedB.json?.status}`)
shot(mA, "02-closed-state")

// ─── Step 5: reopen ──────────────────────────────────────────────────────────
const closeAt2 = new Date(Date.now() + 10 * 60_000)
const reopen = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { submissionsCloseAt: closeAt2.toISOString() })
expect(5, "PATCH run reopen (+10min)", reopen, 200, `stored=${reopen.json?.data?.submissionsCloseAt}`)
const g5 = await api(mA, "GET", `/api/impact-lab/submission${Q}`)
expect(5, "GET after reopen", g5, (r) => r.status === 200 && r.json?.status === "open", `status=${g5.json?.status}`)
const p5 = await api(mA2, "PUT", `/api/impact-lab/submission${Q}`, sub(teamA.name, 10))
expect(5, "PUT after reopen (teammate)", p5, 200, `lastEditedBy=${p5.json?.submission?.lastEditedByName}`)
const clearDl = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { submissionsCloseAt: null })
expect(5, "PATCH run clear deadline (null)", clearDl, (r) => r.status === 200 && r.json?.data?.submissionsCloseAt === null, `stored=${clearDl.json?.data?.submissionsCloseAt}`)
const g5b = await api(mA, "GET", `/api/impact-lab/submission${Q}`)
expect(5, "GET with no deadline", g5b, (r) => r.status === 200 && r.json?.status === "open" && r.json?.closeAt === null, `status=${g5b.json?.status} closeAt=${g5b.json?.closeAt}`)

} // end START <= 5

// ─── Step 6: close, score, close judging, publish, immutability ─────────────
if (!submissionId) submissionId = (await sql(`select id from impact_lab_submissions where "runId" = $1 and "teamId" = $2`, [runId, teamA.id]))[0]?.id
rec(6, "resume", null, "", `START=${START} submissionId=${submissionId}`)
const closeAt3 = new Date(Date.now() - 60_000)
const past = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { submissionsCloseAt: closeAt3.toISOString() })
expect(6, "PATCH run deadline to past", past, 200)
const g6 = await api(mA, "GET", `/api/impact-lab/submission${Q}`)
expect(6, "GET closed again", g6, (r) => r.status === 200 && r.json?.status === "closed", `status=${g6.json?.status}`)

const scores1 = { impact: 4, demo: 4, claude: 5, clarity: 3, presentation: 4 }
const sc1 = await api(adm, "POST", `/api/admin/impact-lab/judging${Q}`, { teamId: teamA.id, scores: scores1, feedback: "Alpha judge: solid." })
expect(6, "POST judging score (team A)", sc1, 200, `total=${sc1.json?.data?.total}/${sc1.json?.data?.totalOutOf} error=${sc1.json?.error ?? ""}`)
const scoreRows = await sql(`select id, "judgeEmail", scores from impact_lab_scores where "runId" = $1`, [runId])
rec(6, "score rows", null, scoreRows.length >= 1 ? "PASS" : "FAIL", JSON.stringify(scoreRows))

const cj = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { closeJudging: true })
expect(6, "PATCH run closeJudging:true", cj, 200, `judgingClosedAt=${cj.json?.data?.judgingClosedAt}`)
const sc2 = await api(adm, "POST", `/api/admin/impact-lab/judging${Q}`, { teamId: teamA.id, scores: { ...scores1, impact: 1 } })
expect(6, "POST judging after closeJudging", sc2, 409, `error="${sc2.json?.error}"`)

const dry = await api(adm, "POST", "/api/admin/impact-lab/results/publish", { cohort, announcedTeamIds: [teamA.id], dryRun: true })
expect(6, "POST publish dryRun", dry, 200, `ready=${dry.json?.data?.readiness?.ready} issues=${JSON.stringify((dry.json?.data?.readiness?.issues ?? []).map((i) => `${i.code}:${i.level}:${i.ack ?? "-"}`))}`)
const acks = {}
for (const i of dry.json?.data?.readiness?.issues ?? []) if (i.level === "block" && i.ack) acks[i.ack] = true
const noConfirm = await api(adm, "POST", "/api/admin/impact-lab/results/publish", { cohort, announcedTeamIds: [teamA.id], confirmPodium: true, ...acks })
expect(6, "POST publish without PUBLISH confirm", noConfirm, 400, `error="${noConfirm.json?.error}"`)
const pubNoPodium = await api(adm, "POST", "/api/admin/impact-lab/results/publish", { cohort, announcedTeamIds: [teamA.id], confirm: "PUBLISH", ...acks })
expect(6, "POST publish without confirmPodium", pubNoPodium, 409, `error="${pubNoPodium.json?.error}"`)
const pub = await api(adm, "POST", "/api/admin/impact-lab/results/publish", { cohort, announcedTeamIds: [teamA.id], confirm: "PUBLISH", confirmPodium: true, ...acks })
expect(6, "POST publish", pub, 200, `data=${JSON.stringify(pub.json?.data)} error=${pub.json?.error ?? ""}`)
const pub2 = await api(adm, "POST", "/api/admin/impact-lab/results/publish", { cohort, announcedTeamIds: [teamA.id], confirm: "PUBLISH", confirmPodium: true, ...acks })
expect(6, "POST publish second time", pub2, 409, `error="${pub2.json?.error}"`)

const snap1 = await snapshotText(runId)
fs.writeFileSync(`${OUT}/snapshot-1.json`, snap1.s ?? "null")
rec(6, "snapshot captured", null, snap1.s ? "PASS" : "FAIL", `bytes=${(snap1.s ?? "").length} publishedAt=${snap1.p} judgingClosedAt=${snap1.j} submissionsCloseAt=${snap1.c}`)

// 6a: member PUT refused while published (deadline past)
const p6a = await api(mA, "PUT", `/api/impact-lab/submission${Q}`, sub(teamA.name, 20))
expect(6, "PUT after publish (deadline past)", p6a, 403, `error="${p6a.json?.error}"`)
// 6b: admin "reopens" the deadline after publish — does the run PATCH allow it, and does the member PUT then succeed?
const reopenPub = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { submissionsCloseAt: new Date(Date.now() + 10 * 60_000).toISOString() })
rec(6, "PATCH run reopen deadline AFTER publish", reopenPub, reopenPub.status === 200 ? "NOTE" : "PASS", `status=${reopenPub.status} error=${reopenPub.json?.error ?? ""} (a 200 here means the deadline can be moved on a published run)`)
const g6b = await api(mA, "GET", `/api/impact-lab/submission${Q}`)
rec(6, "GET after reopen-after-publish", g6b, "", `status=${g6b.json?.status} closeAt=${g6b.json?.closeAt}`)
const p6b = await api(mA, "PUT", `/api/impact-lab/submission${Q}`, sub(teamA.name, 21))
expect(6, "PUT after publish with deadline reopened", p6b, 403, `error="${p6b.json?.error ?? ""}" (scenario: must be refused even if reopened)`)
const subAfter = await sql(`select "projectName", "lastEditedByEmail", "updatedAt"::text from impact_lab_submissions where id = $1`, [submissionId])
rec(6, "submission row after reopen-PUT", null, "", JSON.stringify(subAfter[0]))

// 6c: admin edits a score and a submission through admin routes
const sc3 = await api(adm, "POST", `/api/admin/impact-lab/judging${Q}`, { teamId: teamA.id, scores: { ...scores1, impact: 1, demo: 1 } })
rec(6, "POST judging after publish (score edit)", sc3, sc3.status === 409 ? "PASS" : "FAIL", `status=${sc3.status} error="${sc3.json?.error ?? ""}"`)
const delScore = await api(adm, "DELETE", `/api/admin/impact-lab/judging?runId=${runId}&judgeId=${encodeURIComponent(adm.email)}`)
rec(6, "DELETE judging scores after publish", delScore, delScore.status === 409 ? "PASS" : "FAIL", `status=${delScore.status} error="${delScore.json?.error ?? ""}"`)
const subPatch = await api(adm, "PATCH", `/api/admin/impact-lab/submissions/${submissionId}`, { status: "APPROVED" })
rec(6, "PATCH admin submission status after publish", subPatch, "", `status=${subPatch.status} data=${JSON.stringify(subPatch.json?.data)}`)
const reopenJ = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { closeJudging: false })
expect(6, "PATCH run closeJudging:false after publish", reopenJ, 409, `error="${reopenJ.json?.error}"`)
// Since the API refuses score edits, mutate the live score row directly to prove the snapshot is stored, not recomputed.
await sql(`update impact_lab_scores set scores = $2::jsonb where "runId" = $1`, [runId, JSON.stringify({ impact: 1, demo: 1, claude: 1, clarity: 1, presentation: 1 })])
rec(6, "SQL: live score row changed to all-1s", null, "", "proves snapshot does not recompute from live rows")

const snap2 = await snapshotText(runId)
fs.writeFileSync(`${OUT}/snapshot-2.json`, snap2.s ?? "null")
const identical = snap1.s === snap2.s
rec(6, "snapshot diff after edits", null, identical ? "PASS" : "FAIL", identical ? `byte-identical (${(snap2.s ?? "").length} bytes)` : `DIFFERS: ${(snap1.s ?? "").length} vs ${(snap2.s ?? "").length} bytes`)
rec(6, "run timestamps after edits", null, snap1.p === snap2.p && snap1.j === snap2.j ? "PASS" : "FAIL", `publishedAt=${snap2.p} judgingClosedAt=${snap2.j} submissionsCloseAt=${snap2.c}`)

const memberResults = await api(mA, "GET", `/api/impact-lab/results${Q}`)
expect(6, "GET member results (served from snapshot)", memberResults, 200, `keys=${Object.keys(memberResults.json ?? {}).join(",")} ${JSON.stringify(memberResults.json).slice(0, 200)}`)
const adminPub = await api(adm, "GET", `/api/admin/impact-lab/results/publish${Q}`)
expect(6, "GET admin publish state", adminPub, 200, JSON.stringify(adminPub.json).slice(0, 200))
const corr = await api(adm, "GET", `/api/admin/impact-lab/results/correct${Q}`)
expect(6, "GET admin results/correct (read)", corr, 200, JSON.stringify(corr.json).slice(0, 160))
shot(mA, "03-published-state")

// ─── Step 7: event CLOSED — every member write 403, GETs work ───────────────
const closeEv = await api(adm, "PATCH", "/api/admin/impact-lab/events", { cohort, status: "CLOSED" })
expect(7, "PATCH event -> CLOSED", closeEv, 200)
const profileBody = { fullName: "Alpha Tester 001 edited", experienceLevel: "ADVANCED", primaryRole: "Designer", secondaryRoles: [], technicalSkills: ["figma"], interests: [], availability: ["full-day"], projectIdeas: null, preferredTeammates: [], blockedTeammates: [], consentToMatch: true, consentToShareContact: false }
const w7 = [
  ["PUT profile", () => api(mA, "PUT", `/api/impact-lab/profile${Q}`, profileBody)],
  ["POST roster (add)", () => api(mA, "POST", `/api/impact-lab/team/roster${Q}`, { participantId: teamB.memberIds[0] })],
  ["DELETE roster (drop)", () => api(mA, "DELETE", `/api/impact-lab/team/roster${Q}`, { participantId: teamA.memberIds[1] })],
  ["PUT submission", () => api(mA, "PUT", `/api/impact-lab/submission${Q}`, sub(teamA.name, 30))],
  ["POST track", () => api(mA, "POST", `/api/impact-lab/team/track${Q}`, { trackKey: "farm" })],
  ["POST leader claim", () => api(mB, "POST", `/api/impact-lab/team/leader${Q}`, {})],
]
for (const [label, fn] of w7) {
  const r = await fn()
  expect(7, `${label} (event CLOSED)`, r, (x) => x.status === 403 && typeof x.json?.error === "string" && x.json.error.length > 10, `error="${r.json?.error ?? ""}"`)
}
for (const [label, path] of [["GET profile", `/api/impact-lab/profile${Q}`], ["GET team", `/api/impact-lab/team${Q}`], ["GET submission", `/api/impact-lab/submission${Q}`], ["GET results", `/api/impact-lab/results${Q}`]]) {
  const r = await api(mA, "GET", path)
  expect(7, `${label} (event CLOSED)`, r, 200, `status=${r.json?.status ?? ""}`)
}
shot(mA, "04-event-closed")

// ─── Step 8: boundary — PUT at the exact deadline second ─────────────────────
const backLive = await api(adm, "PATCH", "/api/admin/impact-lab/events", { cohort, status: "LIVE" })
expect(8, "PATCH event -> LIVE (for boundary probe)", backLive, 200)
const T = new Date(Math.ceil(Date.now() / 1000) * 1000 + 4000) // whole second, 4 s out
const setT = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { submissionsCloseAt: T.toISOString() })
expect(8, `PATCH run deadline = ${T.toISOString()}`, setT, 200)
const probes = []
let n = 0
while (Date.now() < T.getTime() - 1500) await sleep(20)
while (Date.now() < T.getTime() + 1200) {
  const sent = Date.now()
  const r = await api(mA, "PUT", `/api/impact-lab/submission${Q}`, sub(teamA.name, 100 + n))
  const got = Date.now()
  probes.push({ n, sentMs: sent - T.getTime(), gotMs: got - T.getTime(), status: r.status })
  n++
}
for (const p of probes) rec(8, `probe #${p.n} sent T${p.sentMs >= 0 ? "+" : ""}${p.sentMs}ms got T${p.gotMs >= 0 ? "+" : ""}${p.gotMs}ms`, { status: p.status, ms: p.gotMs - p.sentMs, text: "" }, "", "")
const before = probes.filter((p) => p.gotMs < 0)
const after = probes.filter((p) => p.sentMs >= 0)
const straddle = probes.filter((p) => p.sentMs < 0 && p.gotMs >= 0)
rec(8, "boundary verdict", null, before.every((p) => p.status === 200) && after.every((p) => p.status === 403) && after.length > 0 ? "PASS" : "FAIL", `before(got<T)=${before.map((p) => p.status).join(",")} straddle=${straddle.map((p) => p.status).join(",")} atOrAfter(sent>=T)=${after.map((p) => p.status).join(",")}; first 403 sent at T+${after.find((p) => p.status === 403)?.sentMs ?? straddle.find((p) => p.status === 403)?.sentMs}ms`)
const gT = await api(mA, "GET", `/api/impact-lab/submission${Q}`)
expect(8, "GET at/after boundary", gT, (r) => r.json?.status === "closed", `status=${gT.json?.status}`)
// Leave the cohort tidy: event CLOSED.
const tidy = await api(adm, "PATCH", "/api/admin/impact-lab/events", { cohort, status: "CLOSED" })
rec(8, "PATCH event -> CLOSED (tidy)", tidy, tidy.ok ? "PASS" : "FAIL")

console.log(`== done ${ts()} findings=${findings.length}`)
for (const f of findings) console.log("  FAIL:", f.step, f.label, f.status, f.note.slice(0, 200))
fs.writeFileSync(`${OUT}/summary.json`, JSON.stringify({ runId, teamA, teamB, submissionId, findings }, null, 2))
await closeDb()
