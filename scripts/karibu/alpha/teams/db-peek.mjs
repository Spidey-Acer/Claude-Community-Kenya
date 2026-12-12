/** Read-only look at what else is happening on the shared local DB (context for latency / 5xx). */
import { closeDb, sql } from "../lib.mjs"
const p = await sql(`select cohort, count(*)::int n, max("createdAt") last from impact_lab_participants group by cohort order by 3 desc`)
console.log("participants by cohort:", JSON.stringify(p))
const s = await sql(`select cohort, count(*)::int n, max("updatedAt") last from impact_lab_submissions group by cohort order by 3 desc`)
console.log("submissions by cohort:", JSON.stringify(s))
const r = await sql(`select cohort, "isFinal", "createdAt" from impact_lab_match_runs order by "createdAt" desc limit 10`)
console.log("runs:", JSON.stringify(r))
const a = await sql(`select date_trunc('minute', "createdAt") m, count(*)::int n from audit_logs where "createdAt" > now() - interval '4 hours' group by 1 order by 1 desc limit 40`)
console.log("audit per minute (last 4h):", a.map((x) => `${new Date(x.m).toISOString().slice(11, 16)}=${x.n}`).join(" "))
await closeDb()
