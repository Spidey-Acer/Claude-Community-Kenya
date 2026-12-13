/**
 * Create the 15 submissions for alpha-desk (one per team in the final run),
 * as the first member of each team. Split out of 00-setup.mjs because the
 * harness's fakeSubmission() sends `videoUrl: null`, which the PUT schema
 * refuses (optional URL fields accept undefined or "" but not null); here
 * the two nullable links are sent as "" like the real form does.
 *
 *   node scripts/karibu/alpha/desk/00b-submissions.mjs
 */
import fs from "node:fs"
import path from "node:path"
import { api, closeDb, fakeSubmission, member, sql, timed } from "../lib.mjs"

const OUT = path.join(process.env.TEMP, "alpha-desk")
const state = JSON.parse(fs.readFileSync(path.join(OUT, "state.json"), "utf8"))
const { cohort, runIds, teams } = state

const subs = []
for (let i = 0; i < teams.length; i++) {
  const t = teams[i]
  const m = await member(t.members[0])
  const body = fakeSubmission(t.name, 1)
  body.track = t.track ?? ""
  body.videoUrl = ""
  body.screenshotUrl = ""
  if (i === 0) body.pitch = "=SUM(A1:A9) formula pitch for the CSV test"
  const r = await api(m, "PUT", `/api/impact-lab/submission?cohort=${cohort}`, body)
  subs.push({ status: r.status, ms: r.ms })
  if (!r.ok) console.log("  submission failure", t.name, r.status, r.text.slice(0, 200))
  else console.log("  ok", t.name, r.status, r.ms + "ms", "by", t.members[0])
}
timed("create submissions", subs)
const n = await sql(`select count(*)::int as n from impact_lab_submissions where cohort = $1 and "runId" = $2`, [cohort, runIds.B])
console.log("submissions in db for run B:", n[0].n)
await closeDb()
