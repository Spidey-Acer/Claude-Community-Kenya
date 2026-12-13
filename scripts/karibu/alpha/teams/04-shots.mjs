/**
 * Scenario B step 8: screenshot /dashboard/impact-lab as two members and
 * check the team card against the API.
 *
 *   node scripts/karibu/alpha/teams/04-shots.mjs
 */
import { api, closeDb, member } from "../lib.mjs"
import { COHORT, finalRun, loadPeople, teamById } from "./common.mjs"
import { shoot } from "./shot.mjs"

const { people } = loadPeople()
const run = await finalRun()
const nameOf = (pid) => people.find((p) => p.pid === pid)?.fullName ?? pid
const picks = [
  people.find((p) => /alpha002/.test(p.email)),   // A, leader of team-1, team has a submission
  people.find((p) => /alpha018/.test(p.email)),   // late registrant on the hand-added team
  people.find((p) => /alpha006/.test(p.email)),   // moved by admin into the added team
]
for (const [i, p] of picks.entries()) {
  const s = await member(p.email)
  const team = await api(s, "GET", `/api/impact-lab/team?cohort=${COHORT}`)
  const token = s.jar.cookies.get("authjs.session-token")
  const shot = await shoot({ token, url: `http://localhost:3000/dashboard/impact-lab?cohort=${COHORT}&intro=off`, name: `dashboard-${i + 1}-${p.email.replace(/@.*/, "")}` })
  const t = team.json?.team
  const db = teamById(run.result, t?.id)
  const text = shot.text ?? ""
  const expectNames = (t?.members ?? []).map((m) => m.fullName)
  const missing = expectNames.filter((n) => !text.includes(n))
  const otherTeamNames = run.result.teams.filter((x) => x.id !== t?.id).map((x) => x.name).filter((n) => text.includes(n))
  console.log(`\n${p.email}: API status=${team.json?.status} team="${t?.teamName}" (${t?.id}) members=[${expectNames.join(", ")}] leader=${t?.members?.find((m) => m.isLeader)?.fullName ?? "-"} locked=${t?.rosterLocked}`)
  console.log(`  DB: "${db?.name}" [${db?.memberIds.map(nameOf).join(", ")}]`)
  console.log(`  page: ${shot.title} ${shot.ms}ms h=${shot.height} -> ${shot.path}`)
  console.log(`  team name on page: ${t && text.includes(t.teamName)}; members missing from page: [${missing.join(", ")}]; other teams' names leaking: [${otherTeamNames.join(", ")}]`)
  for (const l of shot.logs.slice(0, 8)) console.log("  console:", l)
}
await closeDb()
