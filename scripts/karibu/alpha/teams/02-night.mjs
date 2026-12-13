/**
 * Scenario B steps 2-6: member roster self-service, leader, track switch,
 * admin move/add team, finalize (lock) + join request + unlock.
 *
 *   node scripts/karibu/alpha/teams/02-night.mjs
 *
 * Naming: T1 = the first team in the final run, members A,B,C,D; T2 = the
 * second, members E,F,G,H. P17/P18 are the late registrants on no team.
 */
import { admin, api, closeDb, sql } from "../lib.mjs"
import { COHORT, TRACK, call, expect, fail, finalRun, loadPeople, note, saveLog, signInAll, step, teamById, teamOf, verifyTruth } from "./common.mjs"

const { runId, people } = loadPeople()
const adm = await admin()
const P = await signInAll(people)
const byEmail = (n) => Object.values(P).find((p) => p.email.startsWith(`alpha${String(n).padStart(3, "0")}@`))
const sh = (p) => p.email.replace(/@.*/, "")

let run = await finalRun()
if (!run || run.id !== runId) throw new Error(`final run mismatch: people.json says ${runId}, DB has ${run?.id}`)
const [T1, T2, T3, T4] = run.result.teams.map((t) => t.id)
const members = (tid) => teamById(run.result, tid).memberIds.map((id) => P[id])
const [A, B, C, D] = members(T1)
const [E, F, G, H] = members(T2)
const P17 = byEmail(17), P18 = byEmail(18)
note(`T1=${T1} [${[A, B, C, D].map(sh)}]  T2=${T2} [${[E, F, G, H].map(sh)}]  late: ${sh(P17)}, ${sh(P18)}`)
const ROSTER = `/api/impact-lab/team/roster?cohort=${COHORT}`
const TEAM = `/api/impact-lab/team?cohort=${COHORT}`
const LEADER = `/api/impact-lab/team/leader?cohort=${COHORT}`
const TRACKR = `/api/impact-lab/team/track?cohort=${COHORT}`
const JOIN = `/api/impact-lab/team/join-request?cohort=${COHORT}`
const RUN = `/api/admin/impact-lab/runs/${runId}`
const all = (ids) => ids.map((p) => ({ session: p.session, pid: p.pid }))
const readable = (r) => typeof r.json?.error === "string" && r.json.error.length > 10

// ─── Step 2: member self-service roster ─────────────────────────────────────

await step("2a", "A drops teammate D (DELETE) -> D becomes unassigned", async () => {
  const r = await call(A.session, "DELETE", ROSTER, { participantId: D.pid })
  expect(r.status === 200, "drop returns 200")
  await verifyTruth("2a", [{ ...A, expectTeam: T1 }, { ...D, expectTeam: null }, ...all([B, C])])
  run = await finalRun()
  expect(run.result.unassignedIds.includes(D.pid), "D is listed in unassignedIds")
})

await step("2b", "A adds D back (POST) -> D returns to T1", async () => {
  const r = await call(A.session, "POST", ROSTER, { participantId: D.pid })
  expect(r.status === 200, "add returns 200")
  await verifyTruth("2b", [{ ...A, expectTeam: T1 }, { ...D, expectTeam: T1 }])
  run = await finalRun()
  expect(!run.result.unassignedIds.includes(D.pid), "D no longer in unassignedIds")
})

await step("2c", "A (full team of 4) tries to add E from T2 -> must be refused, no 5-person team, E stays on T2", async () => {
  const r = await call(A.session, "POST", ROSTER, { participantId: E.pid })
  expect(r.status === 400, `refused with 400 (got ${r.status})`)
  expect(readable(r), `human-readable error: ${JSON.stringify(r.json?.error)}`)
  await verifyTruth("2c", [{ ...A, expectTeam: T1 }, { ...E, expectTeam: T2 }, ...all([F])])
})

await step("2d", "A drops D, then adds E who is on T2 -> E MOVES to T1, both teams consistent", async () => {
  const d = await call(A.session, "DELETE", ROSTER, { participantId: D.pid })
  expect(d.status === 200, "drop D returns 200")
  const r = await call(A.session, "POST", ROSTER, { participantId: E.pid })
  expect(r.status === 200, "add E returns 200 (move)")
  await verifyTruth("2d", [{ ...A, expectTeam: T1 }, { ...E, expectTeam: T1 }, { ...F, expectTeam: T2 }, { ...D, expectTeam: null }, ...all([G, H, B, C])])
  run = await finalRun()
  expect(teamById(run.result, T2).memberIds.length === 3, "T2 now has 3")
  expect(teamById(run.result, T1).memberIds.length === 4, "T1 has 4")
})

await step("2e", "Dropped person D calls their own team endpoint -> 'unassigned', not a stale team", async () => {
  const r = await call(D.session, "GET", TEAM)
  expect(r.status === 200 && r.json?.status === "unassigned", `D sees status=${r.json?.status}`)
  const rs = await call(D.session, "GET", `/api/impact-lab/submission?cohort=${COHORT}`)
  expect(rs.json?.status === "no_team", `D's submission GET says ${rs.json?.status}`)
})

await step("2f", "Edge cases: unassigned D cannot add; A cannot remove self; add unknown id; add own member again (idempotent)", async () => {
  const r1 = await call(D.session, "POST", ROSTER, { participantId: A.pid })
  expect(r1.status === 403 && readable(r1), `D (no team) adding -> ${r1.status} ${r1.json?.error}`)
  const r2 = await call(A.session, "DELETE", ROSTER, { participantId: A.pid })
  expect(r2.status === 400 && readable(r2), `A removing self -> ${r2.status} ${r2.json?.error}`)
  const r3 = await call(A.session, "POST", ROSTER, { participantId: "does-not-exist" })
  expect(r3.status === 404 && readable(r3), `unknown id -> ${r3.status} ${r3.json?.error}`)
  const r4 = await call(A.session, "POST", ROSTER, { participantId: B.pid })
  expect(r4.status === 200, `re-adding own member -> ${r4.status} (idempotent)`)
  const r5 = await call(A.session, "POST", ROSTER, {})
  expect(r5.status === 400 && readable(r5), `empty body -> ${r5.status} ${r5.json?.error}`)
  await verifyTruth("2f", all([A, B, D]))
})

await step("2g", "Restore: F (T2, 3 people) adds unassigned D -> T1=[A,B,C,E], T2=[F,G,H,D]", async () => {
  const r = await call(F.session, "POST", ROSTER, { participantId: D.pid })
  expect(r.status === 200, "add returns 200")
  await verifyTruth("2g", [{ ...D, expectTeam: T2 }, { ...F, expectTeam: T2 }, { ...E, expectTeam: T1 }])
})

await step("2h", "Concurrency: two members of full teams add the same unassigned person at the same instant", async () => {
  // Make room: A drops C (T1 -> 3), F drops G (T2 -> 3); then A and F both add C at once.
  await call(A.session, "DELETE", ROSTER, { participantId: C.pid })
  await call(F.session, "DELETE", ROSTER, { participantId: G.pid })
  const [ra, rf] = await Promise.all([
    api(A.session, "POST", ROSTER, { participantId: C.pid }),
    api(F.session, "POST", ROSTER, { participantId: C.pid }),
  ])
  note(`A add C -> ${ra.status} ${JSON.stringify(ra.json)}; F add C -> ${rf.status} ${JSON.stringify(rf.json)}`)
  expect(ra.status === 200 && rf.status === 200, "both adds return 200 (the second is a move — last write wins)")
  const { run: fresh } = await verifyTruth("2h", all([A, F, C, G]))
  expect(teamOf(fresh.result, C.pid) !== null, "C ended up on exactly one team")
  // put things back: C to T1, G to T2
  if (teamOf(fresh.result, C.pid)?.id !== T1) await call(A.session, "POST", ROSTER, { participantId: C.pid })
  await call(F.session, "POST", ROSTER, { participantId: G.pid })
  await verifyTruth("2h-restored", [{ ...C, expectTeam: T1 }, { ...G, expectTeam: T2 }])
})

// ─── Step 3: leader ─────────────────────────────────────────────────────────

await step("3a", "A claims leader; B's claim is refused; non-member D(T2) claim ignored for T1", async () => {
  const r = await call(A.session, "POST", LEADER)
  expect(r.status === 200 && r.json?.leaderId === A.pid, "A is leader")
  const r2 = await call(B.session, "POST", LEADER)
  expect(r2.status === 409 && readable(r2), `B's claim -> ${r2.status} ${r2.json?.error}`)
  const r3 = await call(B.session, "POST", LEADER, { participantId: B.pid })
  expect(r3.status === 409, `B's 'handover to self' -> ${r3.status}`)
  await verifyTruth("3a", all([A, B, C, E]))
  run = await finalRun()
  expect(teamById(run.result, T1).leaderId === A.pid, "DB leaderId is A")
})

await step("3b", "Leader A hands over to named teammate B; A can no longer act as leader", async () => {
  const bad = await call(A.session, "POST", LEADER, { participantId: F.pid })
  expect(bad.status === 400 && readable(bad), `handover to non-member F -> ${bad.status} ${bad.json?.error}`)
  const r = await call(A.session, "POST", LEADER, { participantId: B.pid })
  expect(r.status === 200 && r.json?.leaderId === B.pid, "B is now leader")
  const r2 = await call(A.session, "POST", LEADER, { participantId: C.pid })
  expect(r2.status === 409 && readable(r2), `old leader A handing to C -> ${r2.status} ${r2.json?.error}`)
  const r3 = await call(A.session, "POST", LEADER)
  expect(r3.status === 409, `old leader A re-claiming -> ${r3.status}`)
  const r4 = await call(A.session, "POST", TRACKR, { trackKey: TRACK.key })
  expect(r4.status === 403 && readable(r4), `old leader A changing track -> ${r4.status} ${r4.json?.error}`)
  await verifyTruth("3b", all([A, B, C, E]))
})

await step("3c", "Leader leaves the team (dropped by a teammate) -> leaderId cleared, team can claim again", async () => {
  const d = await call(A.session, "DELETE", ROSTER, { participantId: B.pid })
  expect(d.status === 200, "A drops leader B")
  run = await finalRun()
  expect(teamById(run.result, T1).leaderId === undefined, `leaderId cleared (is ${teamById(run.result, T1).leaderId})`)
  const r = await call(C.session, "POST", LEADER)
  expect(r.status === 200 && r.json?.leaderId === C.pid, "C can claim")
  await call(A.session, "POST", ROSTER, { participantId: B.pid })
  const h = await call(C.session, "POST", LEADER, { participantId: A.pid })
  expect(h.status === 200, "C hands to A (A is leader of T1 from here)")
  await verifyTruth("3c", all([A, B, C, E]))
})

// ─── Step 4: track switch ───────────────────────────────────────────────────

await step("4a", "Non-leader B track switch refused; T2 (no leader) told to claim first; unknown track refused", async () => {
  const r = await call(B.session, "POST", TRACKR, { trackKey: TRACK.key })
  expect(r.status === 403 && readable(r), `non-leader -> ${r.status} ${r.json?.error}`)
  const r2 = await call(F.session, "POST", TRACKR, { trackKey: TRACK.key })
  expect(r2.status === 409 && readable(r2), `leaderless team -> ${r2.status} ${r2.json?.error}`)
  const r3 = await call(A.session, "POST", TRACKR, { trackKey: "nope" })
  expect(r3.status === 400 && readable(r3), `unknown track -> ${r3.status} ${r3.json?.error}`)
})

await step("4b", "Organiser adds a second track to the event (cohort is one-track; needed to exercise a real move)", async () => {
  const r = await call(adm, "PATCH", "/api/admin/impact-lab/events", { cohort: COHORT, tracks: [TRACK, { key: "health", label: "Health", aliases: [] }] })
  expect(r.status === 200, "event now has two tracks")
  note("Deviation from the one-track brief: the switch route needs a destination track; the run's own settings.tracks still list only 'farm'.")
})

await step("4c", "Leader A moves the whole team to 'health'; every member sees new track + name", async () => {
  const before = teamById((await finalRun()).result, T1)
  const r = await call(A.session, "POST", TRACKR, { trackKey: "health" })
  expect(r.status === 200 && r.json?.team?.trackKey === "health", `switch -> ${r.status} ${JSON.stringify(r.json)}`)
  run = await finalRun()
  const after = teamById(run.result, T1)
  note(`team name "${before.name}" (${before.trackKey}) -> "${after.name}" (${after.trackKey})`)
  expect(after.trackKey === "health", "DB trackKey is health")
  for (const p of [A, B, C, E]) {
    const t = await call(p.session, "GET", TEAM)
    expect(t.json?.team?.trackKey === "health" && t.json?.team?.teamName === after.name, `${sh(p)} sees ${t.json?.team?.trackKey} "${t.json?.team?.teamName}"`)
  }
  await verifyTruth("4c", all([A, B, C, E, F]))
  const prof = await call(A.session, "GET", `/api/impact-lab/profile?cohort=${COHORT}`)
  note(`A's own interests after switch: ${JSON.stringify(prof.json?.profile?.interests)}; B's: ${JSON.stringify((await api(B.session, "GET", `/api/impact-lab/profile?cohort=${COHORT}`)).json?.profile?.interests)}`)
})

await step("4d", "Leader moves the team back to 'farm' (name numbering must not collide with other farm teams)", async () => {
  const r = await call(A.session, "POST", TRACKR, { trackKey: TRACK.key })
  expect(r.status === 200, "switch back -> 200")
  run = await finalRun()
  const t = teamById(run.result, T1)
  note(`T1 now "${t.name}" (${t.trackKey}); all names: ${run.result.teams.map((x) => `"${x.name}"`).join(", ")}`)
  await verifyTruth("4d", all([A, B, C, E]))
})

// ─── Step 5: admin desk ─────────────────────────────────────────────────────

await step("5a", "Admin moves D (T2) onto full T1 -> what happens? (members cannot; organisers may override)", async () => {
  const r = await call(adm, "PATCH", RUN, { move: { participantId: D.pid, toTeamId: T1 } })
  note(`admin move onto full team -> ${r.status} warning=${JSON.stringify(r.json?.data?.warning)} error=${JSON.stringify(r.json?.error)}`)
  run = await finalRun()
  const size = teamById(run.result, T1).memberIds.length
  note(`T1 size after admin move: ${size} (maxTeamSize 4). Documented behaviour: admin may exceed max with a warning up to the hard cap 8.`)
  if (r.status === 200) {
    const t = await call(D.session, "GET", TEAM)
    expect(t.json?.team?.id === T1, "D sees T1 on next GET")
    const t2 = await call(F.session, "GET", TEAM)
    expect(!t2.json?.team?.members.some((m) => m.id === D.pid), "F no longer sees D on T2")
    // the invariant checker will flag size 5 > max; record and move D back
    const back = await call(adm, "PATCH", RUN, { move: { participantId: D.pid, toTeamId: T2 } })
    expect(back.status === 200, "admin moves D back to T2")
  }
  await verifyTruth("5a", all([A, D, F]))
})

await step("5b", "Admin unassigns E from T1 (toTeamId null) -> E sees 'unassigned'; T1 has room (3)", async () => {
  const r = await call(adm, "PATCH", RUN, { move: { participantId: E.pid, toTeamId: null } })
  expect(r.status === 200, "unassign -> 200")
  await verifyTruth("5b", [{ ...E, expectTeam: null }, { ...A, expectTeam: T1 }])
  const bad = await call(adm, "PATCH", RUN, { move: { participantId: E.pid, toTeamId: "team-does-not-exist" } })
  expect(bad.status === 400 && readable(bad), `move to unknown team -> ${bad.status} ${bad.json?.error}`)
  const bad2 = await call(adm, "PATCH", RUN, { move: { participantId: "nope", toTeamId: T1 } })
  expect(bad2.status === 404 && readable(bad2), `move unknown participant -> ${bad2.status} ${bad2.json?.error}`)
})

let T5 = null
await step("5c", "Admin adds a team 'Late arrivals' [E, P18]; refuses a team containing someone already placed", async () => {
  const dup = await call(adm, "PATCH", RUN, { addTeam: { name: "Late arrivals", memberIds: [E.pid, A.pid], trackKey: TRACK.key } })
  expect(dup.status === 409 && readable(dup), `addTeam with A (already on T1) -> ${dup.status} ${dup.json?.error}`)
  const r = await call(adm, "PATCH", RUN, { addTeam: { name: "Late arrivals", memberIds: [E.pid, P18.pid], trackKey: TRACK.key } })
  expect(r.status === 200, "addTeam -> 200")
  run = await finalRun()
  T5 = teamOf(run.result, E.pid)?.id ?? null
  expect(T5 && T5 !== T1 && T5 !== T2, `new team id ${T5}`)
  expect(!run.result.unassignedIds.includes(E.pid), "E removed from unassignedIds")
  await verifyTruth("5c", [{ ...E, expectTeam: T5 }, { ...P18, expectTeam: T5 }, { ...A, expectTeam: T1 }])
  const dupName = await call(adm, "PATCH", RUN, { addTeam: { name: "late arrivals", memberIds: [P17.pid], trackKey: TRACK.key } })
  expect(dupName.status === 409 && readable(dupName), `duplicate name -> ${dupName.status} ${dupName.json?.error}`)
  const noTrack = await call(adm, "PATCH", RUN, { addTeam: { name: "No track", memberIds: [P17.pid] } })
  expect(noTrack.status === 400 && readable(noTrack), `tracked run, no trackKey -> ${noTrack.status} ${noTrack.json?.error}`)
})

// ─── Step 6: finalize / join request / unlock ───────────────────────────────

await step("6a", "Admin 'Finalize teams' (lockRoster) -> member add/drop return 423 with readable error; API shows rosterLocked", async () => {
  const r = await call(adm, "PATCH", RUN, { lockRoster: true })
  expect(r.status === 200 && r.json?.data?.result?.rosterLocked === true, "locked")
  const add = await call(A.session, "POST", ROSTER, { participantId: P17.pid })
  expect(add.status === 423 && readable(add), `add while locked -> ${add.status} ${add.json?.error}`)
  const drop = await call(A.session, "DELETE", ROSTER, { participantId: B.pid })
  expect(drop.status === 423 && readable(drop), `drop while locked -> ${drop.status} ${drop.json?.error}`)
  const t = await call(A.session, "GET", TEAM)
  expect(t.json?.team?.rosterLocked === true, "A's GET shows rosterLocked=true")
  const lead = await call(C.session, "POST", LEADER)
  note(`leader claim while locked (C, A is leader) -> ${lead.status} (lock is about membership only)`)
  const trk = await call(A.session, "POST", TRACKR, { trackKey: "health" })
  note(`leader track switch while locked -> ${trk.status} (documented: lock does not block track); switching back…`)
  if (trk.status === 200) await call(A.session, "POST", TRACKR, { trackKey: TRACK.key })
  await verifyTruth("6a", all([A, B, P17]))
})

let reqId = null
await step("6b", "Late person P17 raises a join request; T1 (3 people) sees it in its inbox; a full team does not", async () => {
  const onTeam = await call(A.session, "POST", JOIN, { note: "I am on a team" })
  expect(onTeam.status === 409 && readable(onTeam), `request from someone on a team -> ${onTeam.status} ${onTeam.json?.error}`)
  const r = await call(P17.session, "POST", JOIN, { note: "Arrived late, can do backend." })
  expect(r.status === 200 && r.json?.request?.status === "open", `request -> ${r.status}`)
  reqId = r.json?.request?.id
  note(`teamsReached=${r.json?.teamsReached} (T1 has 3, T5 has 2 -> expect 2)`)
  expect(r.json?.teamsReached === 2, "teamsReached is 2")
  const mine = await call(P17.session, "GET", JOIN)
  expect(mine.json?.onTeam === false && mine.json?.myRequest?.id === reqId, "P17 sees own open request")
  const inbox = await call(A.session, "GET", JOIN)
  expect(inbox.json?.onTeam === true && inbox.json?.requests?.some((q) => q.id === reqId), "T1 inbox lists P17's request")
  const full = await call(F.session, "GET", JOIN)
  expect(full.json?.onTeam === true && (full.json?.requests ?? []).length === 0, `full T2 inbox empty (size ${full.json?.myTeamSize}/${full.json?.maxTeamSize})`)
})

await step("6c", "T1 member B (not leader) accepts P17 while locked -> P17 is in; a second accept is a clean 409", async () => {
  const r = await call(B.session, "POST", `/api/impact-lab/team/join-request/${reqId}/accept?cohort=${COHORT}`)
  expect(r.status === 200, `accept -> ${r.status} ${r.json?.message ?? r.json?.error}`)
  await verifyTruth("6c", [{ ...P17, expectTeam: T1 }, { ...A, expectTeam: T1 }, { ...B, expectTeam: T1 }, ...all([E, P18])])
  const again = await call(E.session, "POST", `/api/impact-lab/team/join-request/${reqId}/accept?cohort=${COHORT}`)
  expect(again.status === 409 && readable(again), `second accept by T5 -> ${again.status} ${again.json?.error}`)
  const inbox = await call(E.session, "GET", JOIN)
  expect((inbox.json?.requests ?? []).every((q) => q.id !== reqId), "accepted request gone from T5 inbox")
  const mine = await call(P17.session, "GET", JOIN)
  expect(mine.json?.onTeam === true, "P17's GET join-request now says onTeam")
})

await step("6d", "Accept onto a FULL team while locked is refused; P18 cannot be 'accepted' off their team", async () => {
  // P18 leaves T5 via admin unassign (T5 -> [E]) then asks; T2 (full) tries to accept.
  await call(adm, "PATCH", RUN, { move: { participantId: P18.pid, toTeamId: null } })
  const r = await call(P18.session, "POST", JOIN, {})
  expect(r.status === 200, `P18 request -> ${r.status}`)
  const id = r.json?.request?.id
  const full = await call(F.session, "POST", `/api/impact-lab/team/join-request/${id}/accept?cohort=${COHORT}`)
  expect(full.status === 400 && readable(full), `full T2 accepting -> ${full.status} ${full.json?.error}`)
  const ok = await call(E.session, "POST", `/api/impact-lab/team/join-request/${id}/accept?cohort=${COHORT}`)
  expect(ok.status === 200, `T5 (E alone) accepting -> ${ok.status}`)
  await verifyTruth("6d", [{ ...P18, expectTeam: T5 }, { ...F, expectTeam: T2 }])
  const withdraw = await call(P18.session, "DELETE", JOIN)
  expect(withdraw.status === 200, "withdraw on no open request is a 200 no-op")
})

await step("6e", "Admin unlocks -> member add/drop works again", async () => {
  const r = await call(adm, "PATCH", RUN, { lockRoster: false })
  expect(r.status === 200 && r.json?.data?.result?.rosterLocked === false, "unlocked")
  const drop = await call(A.session, "DELETE", ROSTER, { participantId: P17.pid })
  expect(drop.status === 200, "drop P17 -> 200")
  const add = await call(A.session, "POST", ROSTER, { participantId: P17.pid })
  expect(add.status === 200, "add P17 back -> 200")
  await verifyTruth("6e", [{ ...P17, expectTeam: T1 }, { ...A, expectTeam: T1 }])
})

await step("6f", "Checked-in member cannot be dropped by a teammate (403), admin still can move them", async () => {
  const ci = await call(adm, "PATCH", `/api/admin/impact-lab/participants/${B.pid}/check-in?cohort=${COHORT}`, { checkedIn: true })
  note(`check-in B -> ${ci.status}`)
  const drop = await call(A.session, "DELETE", ROSTER, { participantId: B.pid })
  expect(drop.status === 403 && readable(drop), `drop checked-in B -> ${drop.status} ${drop.json?.error}`)
  await verifyTruth("6f", [{ ...B, expectTeam: T1 }])
})

run = await finalRun()
note(`END state: ${run.result.teams.map((t) => `${t.id}="${t.name}"[${t.memberIds.map((id) => sh(P[id])).join(",")}]${t.leaderId ? " leader=" + sh(P[t.leaderId]) : ""}`).join("; ")} unassigned=[${run.result.unassignedIds.map((id) => sh(P[id]))}]`)
saveLog("02-night")
await closeDb()
