/**
 * Scenario B step 1: setup as in A steps 1-4 with 16 people, one track,
 * matching settings min 4 / max 4. Then two late registrants (017, 018) are
 * added AFTER the match so they are on no team (needed for steps 5 and 6).
 *
 *   node scripts/karibu/alpha/teams/01-setup.mjs [--reset]
 *
 * --reset deletes this cohort's runs, submissions and scores first (never
 * any other cohort) so the scenario can be rerun from scratch.
 */
import { admin, api, closeDb, ensureEvent, fakeParticipant, pool, signupMember, sql } from "../lib.mjs"
import { COHORT, DOMAIN, TRACK, call, expect, fail, finalRun, note, savePeople, saveLog, step, verifyTruth } from "./common.mjs"

const reset = process.argv.includes("--reset")
const adm = await admin()

if (reset) {
  const runs = await sql(`select id from impact_lab_match_runs where cohort = $1`, [COHORT])
  for (const t of ["impact_lab_scores", "impact_lab_team_reviews", "impact_lab_submissions"]) {
    try { await sql(`delete from ${t} where "runId" = any($1)`, [runs.map((r) => r.id)]) } catch (e) { console.log(`reset ${t}:`, e.message) }
  }
  await sql(`delete from impact_lab_match_runs where cohort = $1`, [COHORT])
  console.log(`reset: removed ${runs.length} run(s) for ${COHORT}`)
}

let settings = { desiredTeamSize: 4, minTeamSize: 4, maxTeamSize: 4 }
let people = []

await step("1a", "Admin creates the event (one track) and sets it LIVE", async () => {
  await ensureEvent(adm, { cohort: COHORT, name: "Alpha teams event", tracks: [TRACK] })
  const ev = await call(adm, "GET", "/api/admin/impact-lab/events")
  const mine = (ev.json?.data?.events ?? []).find((e) => e.cohort === COHORT)
  expect(mine?.status === "LIVE", `event ${COHORT} is LIVE`)
  expect((mine?.tracks ?? []).length === 1, `event has exactly one track (${JSON.stringify(mine?.tracks?.map((t) => t.key))})`)
})

await step("1b", "16 member accounts sign up; 16 participants added via admin route", async () => {
  const specs = Array.from({ length: 16 }, (_, i) => fakeParticipant(i + 1, DOMAIN))
  const signups = await pool(specs, 8, async (p) => {
    try { await signupMember(p); return { ok: true } } catch (e) { return { ok: false, err: e.message } }
  })
  expect(signups.every((s) => s.ok), `16 signups ok (${signups.filter((s) => !s.ok).map((s) => s.err).join("; ") || "no errors"})`)
  const adds = await pool(specs, 8, (p) => api(adm, "POST", `/api/admin/impact-lab/participants?cohort=${COHORT}`, p))
  const bad = adds.filter((a) => a.status !== 201 && a.status !== 409)
  expect(bad.length === 0, `participants added: ${adds.filter((a) => a.status === 201).length} created, ${adds.filter((a) => a.status === 409).length} already present, ${bad.length} failed`)
  const list = await call(adm, "GET", `/api/admin/impact-lab/participants?cohort=${COHORT}`)
  const rows = list.json?.data ?? []
  const sixteen = rows.filter((r) => /^alpha0(0[1-9]|1[0-6])@/.test(r.email))
  expect(sixteen.length === 16, `16 participant rows in ${COHORT} (have ${sixteen.length})`)
  people = sixteen.map((r) => ({ pid: r.id, email: r.email, fullName: r.fullName }))
})

let runId = null
await step("1c", "Admin runs matching (min 4 / max 4) and saves the run as final", async () => {
  const existing = await finalRun()
  if (existing) {
    note(`a final run already exists (${existing.id}); reusing it. Pass --reset to start over.`)
    runId = existing.id
    return
  }
  const m = await call(adm, "POST", "/api/admin/impact-lab/match", { cohort: COHORT, settings })
  expect(m.status === 200, "match returns 200")
  const result = m.json?.data?.result
  const sizes = (result?.teams ?? []).map((t) => t.memberIds.length)
  note(`match produced ${sizes.length} teams with sizes [${sizes.join(",")}], unassigned=${result?.unassignedIds?.length ?? "?"}, warnings=${JSON.stringify(result?.warnings ?? []).slice(0, 300)}`)
  expect(sizes.length === 4 && sizes.every((s) => s === 4), "4 teams of 4")
  expect((result?.unassignedIds ?? []).length === 0, "nobody unassigned")

  const save = await call(adm, "POST", "/api/admin/impact-lab/runs", { cohort: COHORT, name: "Alpha teams run", settings, result })
  expect(save.status === 201, "run saved (201)")
  runId = save.json?.data?.id
  const fin = await call(adm, "PATCH", `/api/admin/impact-lab/runs/${runId}`, { isFinal: true })
  expect(fin.status === 200 && fin.json?.data?.isFinal === true, "run marked final")
  const saved = await finalRun()
  expect(saved?.settings?.maxTeamSize === 4 && saved?.settings?.minTeamSize === 4, `saved run settings carry min/max 4 (have ${saved?.settings?.minTeamSize}/${saved?.settings?.maxTeamSize})`)
})

await step("1d", "Two late registrants (017, 018) added after the match — on no team", async () => {
  for (const i of [17, 18]) {
    const p = fakeParticipant(i, DOMAIN)
    await signupMember(p)
    const r = await call(adm, "POST", `/api/admin/impact-lab/participants?cohort=${COHORT}`, p)
    expect(r.status === 201 || r.status === 409, `participant ${p.email} present`)
  }
  const list = await api(adm, "GET", `/api/admin/impact-lab/participants?cohort=${COHORT}`)
  for (const r of list.json.data) {
    if (/^alpha01[78]@/.test(r.email)) people.push({ pid: r.id, email: r.email, fullName: r.fullName })
  }
  expect(people.length === 18, `18 people recorded (have ${people.length})`)
})

await step("1e", "Every member sees their team; late people are on no team", async () => {
  const run = await finalRun()
  const { member } = await import("../lib.mjs")
  const checks = []
  for (const p of people) {
    const session = await member(p.email)
    const late = /^alpha01[78]@/.test(p.email)
    checks.push({ session, pid: p.pid, expectTeam: late ? null : undefined })
    p.teamId = run.result.teams.find((t) => t.memberIds.includes(p.pid))?.id ?? null
  }
  const { problems } = await verifyTruth("after-setup", checks)
  expect(problems.length === 0, "all 18 agree with the run JSON")
  const sixteen = people.filter((p) => !/^alpha01[78]@/.test(p.email))
  expect(sixteen.every((p) => p.teamId), "all 16 matched people are on a team")
  note(`teams: ${run.result.teams.map((t) => `${t.id}="${t.name}" [${t.memberIds.map((id) => people.find((p) => p.pid === id)?.email.replace(/@.*/, "")).join(",")}]`).join("; ")}`)
  savePeople({ runId: run.id, people })
})

saveLog("01-setup")
await closeDb()
