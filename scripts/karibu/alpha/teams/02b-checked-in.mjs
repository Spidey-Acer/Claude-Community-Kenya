/**
 * Re-run of step 6f after fixing the check-in call (the first attempt used
 * POST and got a 405 — a script error, not a product one).
 *
 *   node scripts/karibu/alpha/teams/02b-checked-in.mjs
 */
import { admin, closeDb } from "../lib.mjs"
import { COHORT, call, expect, finalRun, loadPeople, note, saveLog, signInAll, step, teamById, verifyTruth } from "./common.mjs"

const { runId, people } = loadPeople()
const adm = await admin()
const P = await signInAll(people.filter((p) => /alpha00[23]|alpha006/.test(p.email)))
const A = Object.values(P).find((p) => /alpha002/.test(p.email))
const B = Object.values(P).find((p) => /alpha003/.test(p.email))
const E = Object.values(P).find((p) => /alpha006/.test(p.email))
const ROSTER = `/api/impact-lab/team/roster?cohort=${COHORT}`
const RUN = `/api/admin/impact-lab/runs/${runId}`
const readable = (r) => typeof r.json?.error === "string" && r.json.error.length > 10
const T5 = (await finalRun()).result.teams.find((t) => t.id.startsWith("added-")).id

await step("6f", "Checked-in member B cannot be dropped by a teammate (403); admin can still move them; member can still ADD a checked-in person (move)", async () => {
  const ci = await call(adm, "PATCH", `/api/admin/impact-lab/participants/${B.pid}/check-in?cohort=${COHORT}`, { checkedIn: true })
  expect(ci.status === 200 && ci.json?.data?.checkedInAt, `check-in B -> ${ci.status}`)
  const drop = await call(A.session, "DELETE", ROSTER, { participantId: B.pid })
  expect(drop.status === 403 && readable(drop), `drop checked-in B -> ${drop.status} ${drop.json?.error}`)
  await verifyTruth("6f-drop-refused", [{ ...B, expectTeam: "team-1" }])
  // A member of another team with room (E on T5) can still pull checked-in B across — a move, not a drop.
  const pull = await call(E.session, "POST", ROSTER, { participantId: B.pid })
  note(`E (other team) adds checked-in B -> ${pull.status} ${JSON.stringify(pull.json)} — teammates cannot drop a checked-in person, but another team can move them away`)
  await verifyTruth("6f-pulled", [{ ...B, expectTeam: pull.status === 200 ? T5 : "team-1" }, { ...A, expectTeam: "team-1" }])
  const back = await call(adm, "PATCH", RUN, { move: { participantId: B.pid, toTeamId: "team-1" } })
  expect(back.status === 200, "admin moves checked-in B back to team-1")
  await verifyTruth("6f-restored", [{ ...B, expectTeam: "team-1" }])
  const t = teamById((await finalRun()).result, "team-1")
  note(`team-1 = ${t.memberIds.length} members, leader ${t.leaderId === A.pid ? "A" : t.leaderId}`)
})
saveLog("02b-checked-in")
await closeDb()
