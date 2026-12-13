/**
 * Harness self-test. Proves the alpha harness can: sign the admin in, create
 * an organisation + LIVE event, add a participant, sign a member up, and have
 * that member read their own Impact Lab state. Run before any scenario:
 *
 *   node scripts/karibu/alpha/smoke.mjs
 */
import { admin, api, closeDb, ensureEvent, fakeParticipant, signupMember, sql } from "./lib.mjs"

const cohort = "alpha-smoke"
const domain = "smoke.alpha.test"

const adm = await admin()
console.log("admin session ok:", adm.email)

await ensureEvent(adm, { cohort, name: "Alpha smoke event", tracks: [{ key: "farm", label: "Farming", aliases: [] }] })
const events = await api(adm, "GET", "/api/admin/impact-lab/events")
console.log("events:", events.status, (events.json?.data?.events ?? []).map((e) => `${e.cohort}:${e.status}`).join(" "))

const p = fakeParticipant(1, domain)
const added = await api(adm, "POST", `/api/admin/impact-lab/participants?cohort=${cohort}`, p)
console.log("add participant:", added.status, added.json?.error ?? "ok")

const m = await signupMember(p)
console.log("member session ok:", m.email)
const team = await api(m, "GET", `/api/impact-lab/team?cohort=${cohort}`)
console.log("member team:", team.status, JSON.stringify(team.json).slice(0, 200))
const profile = await api(m, "GET", `/api/impact-lab/profile?cohort=${cohort}`)
console.log("member profile:", profile.status, JSON.stringify(profile.json).slice(0, 200))

const rows = await sql(`select count(*)::int as n from impact_lab_participants where cohort = $1`, [cohort])
console.log("participants in db:", rows[0].n)
await closeDb()
