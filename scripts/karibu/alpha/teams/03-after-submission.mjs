/**
 * Scenario B step 7: the roster edits again, AFTER a team has submitted a
 * project. Does the submission follow the team, stay editable by a moved-in
 * person, and stop being editable by the moved-out person?
 *
 *   node scripts/karibu/alpha/teams/03-after-submission.mjs
 */
import { admin, api, closeDb, fakeSubmission, sql } from "../lib.mjs"
import { COHORT, TRACK, call, expect, fail, finalRun, loadPeople, note, saveLog, signInAll, step, teamById, teamOf, verifyTruth } from "./common.mjs"

const { runId, people } = loadPeople()
const adm = await admin()
const P = await signInAll(people)
const sh = (p) => p.email.replace(/@.*/, "")
let run = await finalRun()
if (run.id !== runId) throw new Error("final run changed")

const T1 = "team-1", T2 = "team-2"
const T5 = run.result.teams.find((t) => t.id.startsWith("added-"))?.id
const m = (tid) => teamById(run.result, tid).memberIds.map((id) => P[id])
const t1 = m(T1), t2 = m(T2), t5 = m(T5)
const A = t1.find((p) => p.pid === teamById(run.result, T1).leaderId) ?? t1[0]
const P17 = t1.find((p) => /alpha017/.test(p.email))
const B = t1.find((p) => /alpha003/.test(p.email))          // checked in during 6f
const C = t1.find((p) => p !== A && p !== P17 && p !== B)
const [F, G, H, D] = t2
const E = t5.find((p) => /alpha006/.test(p.email)) ?? t5[0]
note(`T1=[${t1.map(sh)}] leader=${sh(A)} B=${sh(B)} C=${sh(C)} P17=${sh(P17)}; T2=[${t2.map(sh)}]; T5=${T5}=[${t5.map(sh)}]`)

const SUB = `/api/impact-lab/submission?cohort=${COHORT}`
const ROSTER = `/api/impact-lab/team/roster?cohort=${COHORT}`
const LEADER = `/api/impact-lab/team/leader?cohort=${COHORT}`
const TRACKR = `/api/impact-lab/team/track?cohort=${COHORT}`
const JOIN = `/api/impact-lab/team/join-request?cohort=${COHORT}`
const RUN = `/api/admin/impact-lab/runs/${runId}`
const all = (ids) => ids.map((p) => ({ session: p.session, pid: p.pid }))
const readable = (r) => typeof r.json?.error === "string" && r.json.error.length > 10
const rows = () => sql(`select "teamId", "teamName", "projectName", pitch, "lastEditedByEmail" from impact_lab_submissions where "runId" = $1 order by "teamId"`, [runId])
// The harness's fakeSubmission sends null for videoUrl/screenshotUrl; the API's optionalUrl
// accepts undefined or "" but NOT null (400) — see finding. The real form sends "".
const body = (name, i) => ({ ...fakeSubmission(name, i), track: TRACK.key, videoUrl: "", screenshotUrl: "" })

await step("7a", "Leader A creates T1's submission; teammate B edits it; every T1 member reads the last edit", async () => {
  const r = await call(A.session, "PUT", SUB, body("T1", 1))
  expect(r.status === 200, `create -> ${r.status} ${r.json?.error ?? ""}`)
  const r2 = await call(B.session, "PUT", SUB, body("T1", 2))
  expect(r2.status === 200, "B edits -> 200")
  for (const p of t1) {
    const g = await api(p.session, "GET", SUB)
    expect(g.json?.submission?.pitch === body("T1", 2).pitch && g.json?.status === "open", `${sh(p)} reads rev 2 (status ${g.json?.status})`)
  }
  const db = await rows()
  expect(db.length === 1 && db[0].teamId === T1, `1 row, teamId ${db[0]?.teamId}, lastEditedBy ${db[0]?.lastEditedByEmail}`)
})

await step("7b", "A drops P17 -> P17 loses the submission (GET no_team, PUT 403); row untouched; add back -> P17 edits again", async () => {
  const d = await call(A.session, "DELETE", ROSTER, { participantId: P17.pid })
  expect(d.status === 200, "drop")
  const g = await call(P17.session, "GET", SUB)
  expect(g.json?.status === "no_team", `P17 GET -> ${g.json?.status}`)
  const put = await call(P17.session, "PUT", SUB, body("HIJACK", 9))
  expect(put.status === 403 && readable(put), `P17 PUT -> ${put.status} ${put.json?.error}`)
  let db = await rows()
  expect(db.length === 1 && db[0].pitch === body("T1", 2).pitch, "T1 row unchanged by the dropped person")
  await verifyTruth("7b-dropped", [{ ...P17, expectTeam: null }, ...all([A])])
  const add = await call(A.session, "POST", ROSTER, { participantId: P17.pid })
  expect(add.status === 200, "add back")
  const put2 = await call(P17.session, "PUT", SUB, body("T1", 3))
  expect(put2.status === 200, "P17 PUT after re-add -> 200")
  const ga = await api(A.session, "GET", SUB)
  expect(ga.json?.submission?.pitch === body("T1", 3).pitch, "A reads P17's rev 3")
  db = await rows()
  expect(db.length === 1, "still exactly 1 row")
  await verifyTruth("7b-readded", [{ ...P17, expectTeam: T1 }])
})

await step("7c", "C moves T1 -> T2 (F drops D, adds C): C sees T2's (empty) submission, C's PUT creates T2's row, T1's row untouched", async () => {
  const d = await call(F.session, "DELETE", ROSTER, { participantId: D.pid })
  expect(d.status === 200, "F drops D")
  const mv = await call(F.session, "POST", ROSTER, { participantId: C.pid })
  expect(mv.status === 200, "F adds C (move)")
  await verifyTruth("7c-moved", [{ ...C, expectTeam: T2 }, { ...D, expectTeam: null }, ...all([A, F])])
  const g = await call(C.session, "GET", SUB)
  expect(g.json?.status === "open" && g.json?.submission === undefined && g.json?.teamName === teamById((await finalRun()).result, T2).name, `C now sees T2 (teamName "${g.json?.teamName}", submission ${g.json?.submission ? "present" : "none"})`)
  const put = await call(C.session, "PUT", SUB, body("T2", 1))
  expect(put.status === 200, "C creates T2's submission")
  const db = await rows()
  expect(db.length === 2, `2 rows (${db.map((r) => r.teamId)})`)
  expect(db.find((r) => r.teamId === T1)?.pitch === body("T1", 3).pitch, "T1 row still rev 3")
  expect(db.find((r) => r.teamId === T2)?.pitch === body("T2", 1).pitch, "T2 row is C's")
  const ga = await api(A.session, "GET", SUB)
  expect(ga.json?.submission?.pitch === body("T1", 3).pitch, "A still reads T1 rev 3")
  const gd = await call(D.session, "GET", SUB)
  expect(gd.json?.status === "no_team", `dropped D -> ${gd.json?.status}`)
  // restore: C back to T1, D back to T2
  const back = await call(A.session, "POST", ROSTER, { participantId: C.pid })
  expect(back.status === 200, "A adds C back to T1")
  const gc = await call(C.session, "GET", SUB)
  expect(gc.json?.submission?.pitch === body("T1", 3).pitch, "C sees T1's submission again")
  const dback = await call(F.session, "POST", ROSTER, { participantId: D.pid })
  expect(dback.status === 200, "F adds D back to T2")
  const gd2 = await call(D.session, "GET", SUB)
  expect(gd2.json?.submission?.pitch === body("T2", 1).pitch, "D sees T2's submission (created while D was out)")
  await verifyTruth("7c-restored", [{ ...C, expectTeam: T1 }, { ...D, expectTeam: T2 }])
})

await step("7d", "Leader handover + track switch with a submission: submission keeps working; stored teamName vs live name", async () => {
  const h = await call(A.session, "POST", LEADER, { participantId: B.pid })
  expect(h.status === 200, "A hands leader to B")
  const t = await call(B.session, "POST", TRACKR, { trackKey: "health" })
  expect(t.status === 200, `B moves team to health -> ${t.status} ${t.json?.message ?? t.json?.error}`)
  run = await finalRun()
  const live = teamById(run.result, T1)
  const g = await call(C.session, "GET", SUB)
  expect(g.json?.submission?.pitch === body("T1", 3).pitch && g.json?.teamName === live.name, `C reads submission under live name "${g.json?.teamName}"`)
  const put = await call(C.session, "PUT", SUB, body("T1", 4))
  expect(put.status === 200, "C edits after the switch -> 200")
  const db = await rows()
  const row = db.find((r) => r.teamId === T1)
  note(`submission row teamName="${row.teamName}" vs run team name="${live.name}" (trackKey ${live.trackKey}); submission.track="${(await sql(`select track from impact_lab_submissions where "runId"=$1 and "teamId"=$2`, [runId, T1]))[0].track}"`)
  const adminList = await call(adm, "GET", `/api/admin/impact-lab/submissions?cohort=${COHORT}`)
  const listData = adminList.json?.data ?? {}
  const items = Array.isArray(listData) ? listData : (listData.submissions ?? listData.items ?? listData.rows ?? [])
  note(`admin submissions list keys: ${Object.keys(listData).join(",")}`)
  const item = items.find((s) => s.teamId === T1)
  note(`admin submissions list shows teamName="${item?.teamName}" for ${T1}`)
  expect(item?.teamName === live.name, `admin list team name matches the live team name ("${item?.teamName}" vs "${live.name}")`)
  const back = await call(B.session, "POST", TRACKR, { trackKey: TRACK.key })
  expect(back.status === 200, "switch back to farm")
  const hb = await call(B.session, "POST", LEADER, { participantId: A.pid })
  expect(hb.status === 200, "B hands leader back to A")
  await verifyTruth("7d", all(t1))
})

await step("7e", "Admin moves checked-in B from T1 to T5: B loses T1's submission, can write T5's; admin moves B back", async () => {
  const mv = await call(adm, "PATCH", RUN, { move: { participantId: B.pid, toTeamId: T5 } })
  expect(mv.status === 200, "admin move B -> T5")
  await verifyTruth("7e-moved", [{ ...B, expectTeam: T5 }, ...all([A, E])])
  const g = await call(B.session, "GET", SUB)
  expect(g.json?.status === "open" && !g.json?.submission, `B sees T5 (no submission yet): ${g.json?.teamName}`)
  const put = await call(B.session, "PUT", SUB, body("T5", 1))
  expect(put.status === 200, "B writes T5's submission")
  let db = await rows()
  expect(db.find((r) => r.teamId === T1)?.pitch === body("T1", 4).pitch, "T1 row untouched")
  expect(db.length === 3, `3 rows (${db.map((r) => r.teamId)})`)
  const back = await call(adm, "PATCH", RUN, { move: { participantId: B.pid, toTeamId: T1 } })
  expect(back.status === 200, "admin moves B back")
  const g2 = await call(B.session, "GET", SUB)
  expect(g2.json?.submission?.pitch === body("T1", 4).pitch, "B reads T1 rev 4 again")
  const ge = await call(E.session, "GET", SUB)
  expect(ge.json?.submission?.pitch === body("T5", 1).pitch, "E (T5) keeps the row B wrote while there")
  await verifyTruth("7e-back", [{ ...B, expectTeam: T1 }])
})

await step("7f", "Lock, join request, accept — with a submission: accepted P17 can edit; while out, cannot", async () => {
  const d = await call(A.session, "DELETE", ROSTER, { participantId: P17.pid })
  expect(d.status === 200, "A drops P17 (unlocked)")
  const lock = await call(adm, "PATCH", RUN, { lockRoster: true })
  expect(lock.status === 200, "locked")
  const put0 = await call(P17.session, "PUT", SUB, body("HIJACK", 9))
  expect(put0.status === 403, `P17 (out) PUT -> ${put0.status}`)
  const jr = await call(P17.session, "POST", JOIN, { note: "back again" })
  expect(jr.status === 200, `join request -> ${jr.status}`)
  const acc = await call(A.session, "POST", `/api/impact-lab/team/join-request/${jr.json?.request?.id}/accept?cohort=${COHORT}`)
  expect(acc.status === 200, `accept -> ${acc.status} ${acc.json?.message ?? acc.json?.error}`)
  await verifyTruth("7f", [{ ...P17, expectTeam: T1 }])
  const put = await call(P17.session, "PUT", SUB, body("T1", 5))
  expect(put.status === 200, "P17 edits after accept -> 200")
  const ga = await api(A.session, "GET", SUB)
  expect(ga.json?.submission?.pitch === body("T1", 5).pitch, "A reads rev 5")
  const unlock = await call(adm, "PATCH", RUN, { lockRoster: false })
  expect(unlock.status === 200, "unlocked")
})

await step("7g", "Final: submission rows keyed on live team ids only; counts", async () => {
  run = await finalRun()
  const db = await rows()
  const ids = new Set(run.result.teams.map((t) => t.id))
  expect(db.every((r) => ids.has(r.teamId)), `every row's teamId exists in the run (${db.map((r) => r.teamId)})`)
  expect(db.length === 3, `3 rows (T1, T2, T5), have ${db.length}`)
  const dup = await sql(`select "teamId", count(*)::int n from impact_lab_submissions where "runId"=$1 group by "teamId" having count(*) > 1`, [runId])
  expect(dup.length === 0, "no duplicate (runId, teamId) rows")
  for (const r of db) {
    const live = teamById(run.result, r.teamId)
    note(`${r.teamId}: row teamName="${r.teamName}" live="${live.name}" ${r.teamName === live.name ? "" : "<-- STALE"}`)
  }
  note(`END: ${run.result.teams.map((t) => `${t.id}="${t.name}"[${t.memberIds.map((id) => sh(P[id])).join(",")}]${t.leaderId ? " leader=" + sh(P[t.leaderId]) : ""}`).join("; ")} unassigned=[${run.result.unassignedIds.map((id) => sh(P[id]))}] locked=${run.result.rosterLocked}`)
})

saveLog("03-after-submission")
await closeDb()
