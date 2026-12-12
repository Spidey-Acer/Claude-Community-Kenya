/**
 * Alpha fix re-check (2026-12-12). Drives the real app against a fresh
 * cohort `alpha-recheck` and asserts the behaviour each alpha finding asked
 * for. Every step prints PASS/FAIL; the exit code is the number of failures.
 *
 *   node scripts/karibu/alpha/recheck.mjs
 */
import { admin, api, closeDb, ensureEvent, fakeParticipant, fakeSubmission, member, pool, signupMember, sql } from "./lib.mjs"

const cohort = "alpha-recheck"
const domain = "recheck.alpha.test"
const Q = `?cohort=${cohort}`
const TRACKS = [
  { key: "farm", label: "Farming", aliases: [] },
  { key: "health", label: "Health", aliases: [] },
]
let failures = 0
function check(id, label, ok, detail = "") {
  if (!ok) failures++
  console.log(`${ok ? "PASS" : "FAIL"} [${id}] ${label}${detail ? " — " + detail : ""}`)
  return ok
}
const short = (r) => JSON.stringify(r.json ?? r.text?.slice(0, 160)).slice(0, 220)

const adm = await admin()

// ─── reset the cohort so the script is re-runnable ──────────────────────────
const oldRuns = await sql(`select id from impact_lab_match_runs where cohort = $1`, [cohort])
for (const t of ["impact_lab_scores", "impact_lab_team_reviews", "impact_lab_submissions"]) {
  try { await sql(`delete from ${t} where "runId" = any($1)`, [oldRuns.map((r) => r.id)]) } catch { /* table may not exist */ }
}
await sql(`delete from impact_lab_match_runs where cohort = $1`, [cohort])
await sql(`update impact_lab_participants set "checkedInAt" = null where cohort = $1`, [cohort])
await ensureEvent(adm, { cohort, name: "Alpha recheck event", tracks: TRACKS, status: "LIVE" })

// 12 people, all in "farm" so matching gives 3 teams of 4.
const people = Array.from({ length: 12 }, (_, i) => ({ ...fakeParticipant(i + 1, domain), interests: ["farm"] }))
await pool(people, 6, (p) => signupMember(p))
await pool(people, 6, (p) => api(adm, "POST", `/api/admin/impact-lab/participants${Q}`, p))
const rows = await sql(`select id, email from impact_lab_participants where cohort = $1`, [cohort])
const idByEmail = new Map(rows.map((r) => [r.email, r.id]))
const emailById = new Map(rows.map((r) => [r.id, r.email]))
check("setup", "12 participants", rows.length === 12, `have ${rows.length}`)

const settings = { desiredTeamSize: 4, minTeamSize: 4, maxTeamSize: 4 }
const matched = await api(adm, "POST", "/api/admin/impact-lab/match", { cohort, settings })
const result = matched.json?.data?.result
check("setup", "match → 3 teams of 4", result?.teams?.length === 3 && result.teams.every((t) => t.memberIds.length === 4), short(matched))

// ─── A-F4: table numbers survive a run save ─────────────────────────────────
const withTables = { ...result, teams: result.teams.map((t, i) => ({ ...t, table: i + 1 })) }
const saved = await api(adm, "POST", "/api/admin/impact-lab/runs", { cohort, name: "Recheck run 1", settings, result: withTables })
check("A-F4", "run save accepts `table` on teams (201)", saved.status === 201, short(saved))
const run1 = saved.json?.data?.id
const run1Row = await sql(`select result from impact_lab_match_runs where id = $1`, [run1])
check("A-F4", "saved result keeps table numbers", run1Row[0]?.result?.teams?.every((t, i) => t.table === i + 1), JSON.stringify(run1Row[0]?.result?.teams?.map((t) => t.table)))

const fin1 = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run1}`, { isFinal: true })
check("setup", "run 1 marked final", fin1.status === 200 && fin1.json?.data?.isFinal === true, short(fin1))
const teams = run1Row[0].result.teams
const [teamA, teamB, teamC] = teams
const sessionFor = async (teamIdx, memberIdx) => member(emailById.get(teams[teamIdx].memberIds[memberIdx]))
const a0 = await sessionFor(0, 0), a1 = await sessionFor(0, 1), b0 = await sessionFor(1, 0), c0 = await sessionFor(2, 0), c1 = await sessionFor(2, 1)

// ─── A-F5: a LIVE event is "live" even when another LIVE event exists ───────
const cohorts = await api(adm, "GET", "/api/admin/impact-lab/cohorts")
const list = cohorts.json?.data ?? []
const liveWrong = list.filter((c) => c.status === "LIVE" && !c.isActive).map((c) => c.cohort)
const mine = list.find((c) => c.cohort === cohort)
check("A-F5", "every LIVE event reports isActive", mine?.isActive === true && liveWrong.length === 0, `live-but-inactive=[${liveWrong}] mine=${JSON.stringify(mine)}`)

// ─── A-F1: null optional links accepted ────────────────────────────────────
const put1 = await api(a0, "PUT", `/api/impact-lab/submission${Q}`, fakeSubmission(teamA.name, 1)) // videoUrl: null, screenshotUrl: null
check("A-F1", "PUT submission with null optional links → 200", put1.status === 200, short(put1))

// ─── B-F7: handover on a leaderless team is refused ─────────────────────────
const handover = await api(c0, "POST", `/api/impact-lab/team/leader${Q}`, { participantId: teamC.memberIds[1] })
check("B-F7", "non-leader handover on leaderless team → 409 NO_LEADER", handover.status === 409 && handover.json?.code === "NO_LEADER", short(handover))
const claimC = await api(c0, "POST", `/api/impact-lab/team/leader${Q}`, {})
check("B-F7", "self-claim still works (200)", claimC.status === 200, short(claimC))
const handover2 = await api(c0, "POST", `/api/impact-lab/team/leader${Q}`, { participantId: teamC.memberIds[1] })
check("B-F7", "leader handover works after claim (200)", handover2.status === 200, short(handover2))

// ─── B-F3: a track switch renames the team and the submission follows ──────
await api(a0, "POST", `/api/impact-lab/team/leader${Q}`, {})
const sw = await api(a0, "POST", `/api/impact-lab/team/track${Q}`, { trackKey: "health" })
check("B-F3", "leader switches team A to Health (200)", sw.status === 200, short(sw))
const newName = sw.json?.team?.name
const subRow = await sql(`select "teamName" from impact_lab_submissions where "runId" = $1 and "teamId" = $2`, [run1, teamA.id])
check("B-F3", "submission teamName follows the rename", newName && subRow[0]?.teamName === newName, `team="${newName}" submission="${subRow[0]?.teamName}"`)

// ─── B-F2: a checked-in person cannot be pulled away by another team ───────
const ci = await api(adm, "PATCH", `/api/admin/impact-lab/participants/${teamB.memberIds[1]}/check-in${Q}`, { checkedIn: true })
check("setup", "check in B[1]", ci.status === 200, short(ci))
// team C drops its 4th so it has room, then tries to pull B[1]
const dropC = await api(c0, "DELETE", `/api/impact-lab/team/roster${Q}`, { participantId: teamC.memberIds[3] })
check("setup", "team C drops a (not checked-in) member", dropC.status === 200, short(dropC))
const pull = await api(c0, "POST", `/api/impact-lab/team/roster${Q}`, { participantId: teamB.memberIds[1] })
check("B-F2", "pulling a checked-in member off another team → 403 CHECKED_IN", pull.status === 403 && pull.json?.code === "CHECKED_IN", short(pull))
const pullFree = await api(c0, "POST", `/api/impact-lab/team/roster${Q}`, { participantId: teamC.memberIds[3] })
check("B-F2", "adding a free (not checked-in) person still works (200)", pullFree.status === 200, short(pullFree))

// ─── B-F6: over-max warning names the cohort's own max ─────────────────────
const unassign = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run1}`, { move: { participantId: teamB.memberIds[3], toTeamId: null } })
check("setup", "admin unassigns B[3]", unassign.status === 200, short(unassign))
const over = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run1}`, { move: { participantId: teamB.memberIds[3], toTeamId: teamA.id } })
check("B-F6", "admin move to a 5th seat warns 'over four' (max 4)", over.status === 200 && /over four/.test(over.json?.data?.warning ?? ""), `warning="${over.json?.data?.warning}"`)
await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run1}`, { move: { participantId: teamB.memberIds[3], toTeamId: teamB.id } })

// ─── B-F1: parallel lock writers never 5xx ─────────────────────────────────
const burst = await pool(Array.from({ length: 12 }, (_, i) => i), 12, (i) => api(adm, "PATCH", `/api/admin/impact-lab/runs/${run1}`, { lockRoster: i % 2 === 0 }))
const statuses = burst.map((r) => r.status)
check("B-F1", "12 concurrent lockRoster PATCHes → only 200/503", statuses.every((s) => s === 200 || s === 503), `statuses=${statuses.join(",")} slowest=${Math.max(...burst.map((r) => r.ms))}ms`)
await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run1}`, { lockRoster: false })

// ─── C-F6: readable deadline validation error ──────────────────────────────
const badDl = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run1}`, { submissionsCloseAt: "2026-12-12T23:59:00" })
check("C-F6", "offset-less deadline → 400 with a sentence", badDl.status === 400 && /timezone offset/.test(badDl.json?.error ?? ""), `error="${badDl.json?.error}"`)

// ─── D-F10: import reports in-file duplicates ──────────────────────────────
const impRows = [1, 2, 3].map((i) => ({ ...fakeParticipant(i, domain), interests: ["farm"] }))
impRows.push({ ...fakeParticipant(1, domain), fullName: "DUPLICATE ROW", interests: ["farm"] })
impRows.push({ ...fakeParticipant(2, domain), fullName: "DUPLICATE ROW", interests: ["farm"] })
const imp = await api(adm, "POST", "/api/admin/impact-lab/participants/import", { cohort, participants: impRows })
check("D-F10", "import reports duplicateCount 2 with rows", imp.json?.data?.duplicateCount === 2 && imp.json?.data?.duplicates?.map((d) => d.row).join(",") === "4,5", short(imp))

// ─── D-F2 / D-F1: second run, mark final, delete guards ────────────────────
const saved2 = await api(adm, "POST", "/api/admin/impact-lab/runs", { cohort, name: "Recheck run 2", settings, result })
const run2 = saved2.json?.data?.id
const fin2 = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run2}`, { isFinal: true })
check("D-F2", "marking a second run final → 409 FINAL_EXISTS naming submissions", fin2.status === 409 && fin2.json?.code === "FINAL_EXISTS" && fin2.json?.currentFinal?.submissionCount === 1, short(fin2))
const stillFinal = await sql(`select id from impact_lab_match_runs where cohort = $1 and "isFinal"`, [cohort])
check("D-F2", "run 1 is still the final after the refusal", stillFinal.length === 1 && stillFinal[0].id === run1)
const fin2b = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run2}`, { isFinal: true, replaceFinal: true })
check("D-F2", "with replaceFinal:true → 200 and run 2 is final", fin2b.status === 200 && fin2b.json?.data?.isFinal === true, short(fin2b))

const delFinal = await api(adm, "DELETE", `/api/admin/impact-lab/runs/${run2}`)
check("D-F1", "DELETE the final run → 409 FINAL_RUN", delFinal.status === 409 && delFinal.json?.code === "FINAL_RUN", short(delFinal))
const delWork = await api(adm, "DELETE", `/api/admin/impact-lab/runs/${run1}`)
check("D-F1", "DELETE a draft that has a submission → 409 RUN_HAS_WORK", delWork.status === 409 && delWork.json?.code === "RUN_HAS_WORK" && delWork.json?.submissionCount === 1, short(delWork))
const subsStill = await sql(`select count(*)::int as n from impact_lab_submissions where "runId" = $1`, [run1])
check("D-F1", "submission untouched after the refusals", subsStill[0].n === 1)
// put run 1 back as final (it carries the submission), then run 2 is an empty draft
const back = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run1}`, { isFinal: true, replaceFinal: true })
check("setup", "run 1 final again", back.status === 200 && back.json?.data?.isFinal === true, short(back))
const delEmpty = await api(adm, "DELETE", `/api/admin/impact-lab/runs/${run2}`)
check("D-F1", "DELETE an empty draft → 200", delEmpty.status === 200, short(delEmpty))
const saved3 = await api(adm, "POST", "/api/admin/impact-lab/runs", { cohort, name: "Recheck run 3", settings, result })
const run3 = saved3.json?.data?.id
await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run3}`, { isFinal: true, replaceFinal: true })
const put3 = await api(b0, "PUT", `/api/impact-lab/submission${Q}`, fakeSubmission(teamB.name, 3))
check("setup", "submission on run 3 by team B", put3.status === 200, short(put3))
await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run1}`, { isFinal: true, replaceFinal: true })
const delCascade = await api(adm, "DELETE", `/api/admin/impact-lab/runs/${run3}?confirm=cascade`)
check("D-F1", "DELETE draft-with-work with ?confirm=cascade → 200", delCascade.status === 200, short(delCascade))

// ─── D-F4: rematch names the submissions it would detach (dry run) ─────────
const subsNow = await api(adm, "GET", `/api/admin/impact-lab/submissions${Q}`)
check("D-F4", "admin submissions carry teamMissing:false while teams exist", subsNow.json?.data?.submissions?.every((s) => s.teamMissing === false), short(subsNow))
const dry = await api(adm, "POST", "/api/admin/impact-lab/rematch", { cohort, write: false, onlyCheckedIn: true })
const d = dry.json?.data
check("D-F4", "rematch dry run (only B[1] checked in) lists detached submissions + warning", dry.status === 200 && (d?.summary?.collapsedTeamIds?.length ?? 0) > 0 && d?.detachedSubmissions?.length >= 1 && d?.warnings?.some((w) => /dissolves/.test(w)), `collapsed=${JSON.stringify(d?.summary?.collapsedTeamIds)} detached=${JSON.stringify(d?.detachedSubmissions)} warnings=${JSON.stringify(d?.warnings)}`)
const run1Still = await sql(`select result from impact_lab_match_runs where id = $1`, [run1])
check("D-F4", "dry run wrote nothing", run1Still[0].result.teams.length === 3)

// ─── C-F3: judging-closed message before publish ───────────────────────────
const scores = { impact: 4, demo: 4, claude: 5, clarity: 3, presentation: 4 }
const sc = await api(adm, "POST", `/api/admin/impact-lab/judging${Q}`, { teamId: teamA.id, scores, feedback: "recheck" })
check("setup", "score team A", sc.status === 200, short(sc))
await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run1}`, { closeJudging: true })
const scClosed = await api(adm, "POST", `/api/admin/impact-lab/judging${Q}`, { teamId: teamA.id, scores })
check("C-F3", "score after closeJudging (unpublished) → 409 without 'published'", scClosed.status === 409 && /Judging is closed/.test(scClosed.json?.error ?? "") && !/published/.test(scClosed.json?.error ?? ""), `error="${scClosed.json?.error}"`)

// ─── C-F1 / C-F2: publish freezes the deadline and the submission ──────────
const dryPub = await api(adm, "POST", "/api/admin/impact-lab/results/publish", { cohort, announcedTeamIds: [teamA.id], dryRun: true })
const acks = {}
for (const i of dryPub.json?.data?.readiness?.issues ?? []) if (i.level === "block" && i.ack) acks[i.ack] = true
const pub = await api(adm, "POST", "/api/admin/impact-lab/results/publish", { cohort, announcedTeamIds: [teamA.id], confirm: "PUBLISH", confirmPodium: true, ...acks })
check("setup", "results published", pub.status === 200, short(pub))
const scPub = await api(adm, "POST", `/api/admin/impact-lab/judging${Q}`, { teamId: teamA.id, scores })
check("C-F3", "score after publish → 409 mentioning published", scPub.status === 409 && /published/.test(scPub.json?.error ?? ""), `error="${scPub.json?.error}"`)
const reopen = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${run1}`, { submissionsCloseAt: new Date(Date.now() + 600_000).toISOString() })
check("C-F1", "deadline change on a published run → 409 RESULTS_PUBLISHED", reopen.status === 409 && reopen.json?.code === "RESULTS_PUBLISHED", short(reopen))
const gPub = await api(a0, "GET", `/api/impact-lab/submission${Q}`)
check("C-F2", "member GET says closed once published (no deadline set)", gPub.status === 200 && gPub.json?.status === "closed", `status=${gPub.json?.status} closeAt=${gPub.json?.closeAt}`)
const pPub = await api(a1, "PUT", `/api/impact-lab/submission${Q}`, fakeSubmission(teamA.name, 9))
check("C-F1", "member PUT after publish → 403 RESULTS_PUBLISHED", pPub.status === 403 && pPub.json?.code === "RESULTS_PUBLISHED", short(pPub))

// ─── C-F2: event CLOSED → GET says closed ──────────────────────────────────
await api(adm, "PATCH", "/api/admin/impact-lab/events", { cohort, status: "CLOSED" })
const gClosed = await api(b0, "GET", `/api/impact-lab/submission${Q}`)
check("C-F2", "member GET says closed when the event is CLOSED", gClosed.status === 200 && gClosed.json?.status === "closed", `status=${gClosed.json?.status}`)

console.log(`\n${failures === 0 ? "ALL PASS" : failures + " FAILURE(S)"}`)
await closeDb()
process.exit(failures)
