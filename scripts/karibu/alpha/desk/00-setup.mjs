/**
 * Scenario D setup: cohort alpha-desk, 60 people, two tracks, four saved
 * runs (A draft, B final, C draft, D draft), 15 submissions (one per team
 * in run B; team 1's pitch starts with a spreadsheet formula).
 *
 *   node scripts/karibu/alpha/desk/00-setup.mjs
 *
 * Writes %TEMP%/alpha-desk/state.json for the later steps.
 */
import fs from "node:fs"
import path from "node:path"
import {
  admin, api, closeDb, ensureEvent, fakeParticipant, fakeSubmission, member, pool, signupMember, sql, timed,
} from "../lib.mjs"

const cohort = "alpha-desk"
const domain = "desk.alpha.test"
const N = 60
const OUT = path.join(process.env.TEMP, "alpha-desk")
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => console.log(...a)

const adm = await admin()
log("admin session ok")

await ensureEvent(adm, {
  cohort,
  name: "Alpha desk event",
  tracks: [
    { key: "agri", label: "Agriculture", aliases: ["farming"] },
    { key: "health", label: "Health", aliases: ["medical"] },
  ],
})
log("event ensured:", cohort)

// 32 in agri (8 teams of 4) + 28 in health (7 teams of 4) = 15 teams of 4.
const people = Array.from({ length: N }, (_, k) => {
  const i = k + 1
  const p = fakeParticipant(i, domain)
  p.interests = [i <= 32 ? "agri" : "health"]
  return p
})

// Members (accounts) — needed so each team's first member can PUT a submission.
const signups = await pool(people, 10, async (p) => {
  const t0 = performance.now()
  try { await signupMember(p); return { status: 200, ms: Math.round(performance.now() - t0) } }
  catch (e) { return { status: 500, ms: Math.round(performance.now() - t0), error: String(e) } }
})
timed("signup members", signups)
for (const s of signups.filter((s) => s.status !== 200)) log("  signup failure:", s.error)

// Participants through the admin route (idempotent: 409 = already there).
const adds = await pool(people, 10, (p) => api(adm, "POST", `/api/admin/impact-lab/participants?cohort=${cohort}`, p))
timed("add participants", adds)
for (const r of adds.filter((r) => r.status !== 201 && r.status !== 409)) log("  add failure:", r.status, r.text.slice(0, 200))

const dbCount = await sql(`select count(*)::int as n from impact_lab_participants where cohort = $1`, [cohort])
log("participants in db:", dbCount[0].n)

// Match + save four runs. Existing runs for this cohort are reused if the
// state file already names them (re-runnable setup).
const settings = { desiredTeamSize: 4, minTeamSize: 3, maxTeamSize: 4, partitionByTrack: true }
const match = await api(adm, "POST", "/api/admin/impact-lab/match", { cohort, settings })
log("match:", match.status, match.ms + "ms", "teams=", match.json?.data?.result?.teams?.length, "unassigned=", match.json?.data?.result?.unassignedIds?.length)
if (!match.ok) { log(match.text.slice(0, 500)); process.exit(1) }
const result = match.json.data.result
log("  team sizes:", result.teams.map((t) => t.memberIds.length).join(","))

const runsBefore = await api(adm, "GET", `/api/admin/impact-lab/runs?cohort=${cohort}`)
log("runs before:", runsBefore.status, (runsBefore.json?.data ?? []).length)
for (const r of runsBefore.json?.data ?? []) {
  const del = await api(adm, "DELETE", `/api/admin/impact-lab/runs/${r.id}`)
  log("  cleanup old run", r.id, r.isFinal ? "(final)" : "", "->", del.status)
}

const runIds = {}
for (const name of ["Desk run A (draft)", "Desk run B (final)", "Desk run C (draft)", "Desk run D (draft)"]) {
  const saved = await api(adm, "POST", "/api/admin/impact-lab/runs", { cohort, name, settings, result })
  log("save run:", name, saved.status, saved.ms + "ms", saved.json?.data?.id ?? saved.text.slice(0, 200))
  runIds[name[9]] = saved.json?.data?.id
}
const fin = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runIds.B}`, { isFinal: true })
log("mark B final:", fin.status, fin.ms + "ms", fin.json?.data?.isFinal)

// One submission per team, written by the team's first member.
const byId = new Map(match.json.data.participants.map((p) => [p.id, p]))
const teams = result.teams
const subs = []
for (let i = 0; i < teams.length; i++) {
  const t = teams[i]
  const first = byId.get(t.memberIds[0])
  const m = await member(first.email)
  const body = fakeSubmission(t.name, 1)
  body.track = t.track ?? ""
  if (i === 0) body.pitch = "=SUM(A1:A9) formula pitch for the CSV test"
  const r = await api(m, "PUT", `/api/impact-lab/submission?cohort=${cohort}`, body)
  subs.push({ status: r.status, ms: r.ms })
  if (!r.ok) log("  submission failure", t.name, r.status, r.text.slice(0, 200))
}
timed("create submissions", subs)

const subCount = await sql(`select count(*)::int as n from impact_lab_submissions where cohort = $1 and "runId" = $2`, [cohort, runIds.B])
log("submissions in db for run B:", subCount[0].n)

fs.writeFileSync(path.join(OUT, "state.json"), JSON.stringify({
  cohort, domain, runIds,
  teams: teams.map((t) => ({ id: t.id, name: t.name, track: t.track ?? null, members: t.memberIds.map((id) => byId.get(id)?.email) })),
}, null, 2))
log("state written to", path.join(OUT, "state.json"))
await closeDb()
