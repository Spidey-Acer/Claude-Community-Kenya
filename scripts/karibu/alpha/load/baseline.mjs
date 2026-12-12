/** Sequential (1 in flight) latencies on an idle server, to compare with the concurrent runs. */
import fs from "node:fs"; import path from "node:path"
import { api, closeDb, Jar, Session, signIn, MEMBER_PASSWORD, timed } from "../lib.mjs"
const COHORT = "alpha-load"
const OUT = path.join(process.env.TEMP || "/tmp", "alpha-load")
const stored = JSON.parse(fs.readFileSync(path.join(OUT, "sessions.json"), "utf8"))
const emails = Object.keys(stored).slice(0, 10)
const sess = (e) => { const j = new Jar(); for (const [k, v] of stored[e]) j.cookies.set(k, v); return new Session(e, j) }
const out = {}
const team = []; for (const e of emails) team.push(await api(sess(e), "GET", `/api/impact-lab/team?cohort=${COHORT}`))
out.team = timed("team GET sequential (n=10)", team)
const sub = []; for (const e of emails) sub.push(await api(sess(e), "GET", `/api/impact-lab/submission?cohort=${COHORT}`))
out.submission = timed("submission GET sequential (n=10)", sub)
const prof = []; for (const e of emails.slice(0, 5)) prof.push(await api(sess(e), "GET", `/api/impact-lab/profile?cohort=${COHORT}`))
out.profile = timed("profile GET sequential (n=5)", prof)
const login = []
for (const e of emails.slice(0, 3)) { const t0 = performance.now(); await signIn(e, MEMBER_PASSWORD); login.push({ status: 200, ms: Math.round(performance.now() - t0) }) }
out.signIn = timed("signIn sequential (n=3)", login)
fs.writeFileSync(path.join(OUT, "baseline.json"), JSON.stringify(out, null, 2))
await closeDb()
