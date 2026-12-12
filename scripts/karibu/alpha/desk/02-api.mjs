/**
 * Scenario D API steps 1-5 against cohort alpha-desk. Run after 00-setup.mjs
 * (and after 01-shots.mjs, which wants the untouched room).
 *
 *   node scripts/karibu/alpha/desk/02-api.mjs            # all steps
 *   STEPS=1,2 node scripts/karibu/alpha/desk/02-api.mjs  # a subset
 *
 * Prints a log and appends a JSON record of every call to
 * %TEMP%/alpha-desk/api.json.
 */
import fs from "node:fs"
import path from "node:path"
import { admin, api, closeDb, fakeParticipant, member, page, pool, sql, timed } from "../lib.mjs"

const OUT = path.join(process.env.TEMP, "alpha-desk")
const state = JSON.parse(fs.readFileSync(path.join(OUT, "state.json"), "utf8"))
const { cohort, domain, runIds } = state
const STEPS = (process.env.STEPS || "1,2,3,4,5").split(",").map(Number)
const record = []
const log = (...a) => console.log(...a)
function note(step, label, r, extra = {}) {
  const row = { step, label, status: r.status, ms: r.ms, body: r.json ?? r.text?.slice(0, 300), ...extra }
  record.push(row)
  log(`[${step}] ${label}: ${r.status} ${r.ms}ms`, JSON.stringify(r.json ?? r.text?.slice(0, 200))?.slice(0, 400))
  return row
}

const adm = await admin()

async function teamsOfFinal() {
  const rows = await sql(`select id, name, "isFinal", result from impact_lab_match_runs where cohort = $1 order by "createdAt"`, [cohort])
  const fin = rows.find((r) => r.isFinal)
  return { rows, fin, teams: fin?.result?.teams ?? [], unassigned: fin?.result?.unassignedIds ?? [] }
}

// ─── Step 1: CSV import ────────────────────────────────────────────────────
if (STEPS.includes(1)) {
  log("\n=== Step 1: participant import (60 rows: 53 good, 2 bad emails, 5 duplicates) ===")
  const before = await sql(`select email, "fullName", phone, "consentToMatch", "consentToShareContact", "checkedInAt", "experienceLevel" from impact_lab_participants where cohort = $1 order by email`, [cohort])
  const rows = []
  for (let i = 1; i <= 53; i++) {
    const p = fakeParticipant(i, domain)
    p.interests = [i <= 32 ? "agri" : "health"]
    p.phone = `+2547000000${String(i).padStart(2, "0")}`
    // A re-import that lies about the level: must NOT overwrite the real answer.
    p.experienceLevel = "BEGINNER"
    p.consentToMatch = false
    rows.push(p)
  }
  // Rows 54, 55: bad emails
  rows.push({ ...fakeParticipant(54, domain), email: "not-an-email" })
  rows.push({ ...fakeParticipant(55, domain), email: "alpha055@@desk.alpha.test" })
  // Rows 56-60: duplicates of people 1..5 with a different name and phone
  for (let i = 1; i <= 5; i++) {
    const p = fakeParticipant(i, domain)
    p.fullName = `DUPLICATE ROW ${i}`
    p.phone = `+254711111${String(i).padStart(3, "0")}`
    rows.push(p)
  }
  log("rows in file:", rows.length)
  const imp = await api(adm, "POST", "/api/admin/impact-lab/participants/import", { cohort, participants: rows })
  note(1, "POST participants/import", imp)
  const after = await sql(`select email, "fullName", phone, "consentToMatch", "consentToShareContact", "checkedInAt", "experienceLevel" from impact_lab_participants where cohort = $1 order by email`, [cohort])
  const count = after.length
  const nameChanged = after.filter((a) => a.fullName !== before.find((b) => b.email === a.email)?.fullName)
  const consentChanged = after.filter((a) => { const b = before.find((b) => b.email === a.email); return b && (a.consentToMatch !== b.consentToMatch || a.consentToShareContact !== b.consentToShareContact) })
  const levelChanged = after.filter((a) => a.experienceLevel !== before.find((b) => b.email === a.email)?.experienceLevel)
  const phones = Object.fromEntries(after.map((a) => [a.email, a.phone]))
  const d = imp.json?.data ?? {}
  const summary = {
    participantsAfter: count, reported: { created: d.created, updated: d.updated, unchanged: d.unchanged, failed: d.failed, errors: d.errors, dropped: d.droppedCount },
    reportedSum: (d.created ?? 0) + (d.updated ?? 0) + (d.unchanged ?? 0) + (d.failed ?? 0),
    namesChanged: nameChanged.map((a) => a.email), consentChanged: consentChanged.map((a) => a.email), levelChanged: levelChanged.map((a) => a.email),
    phone1: phones[`alpha001@${domain}`], phone6: phones[`alpha006@${domain}`], phone54: phones[`alpha054@${domain}`], phone60: phones[`alpha060@${domain}`],
  }
  log("import truth:", JSON.stringify(summary, null, 1))
  record.push({ step: 1, label: "db truth after import", ...summary })
}

// ─── Step 2: check in 40, rematch no-shows ─────────────────────────────────
if (STEPS.includes(2)) {
  log("\n=== Step 2: check in 40 of 60, rematch no-shows ===")
  const parts = await api(adm, "GET", `/api/admin/impact-lab/participants?cohort=${cohort}`)
  note(2, "GET participants", { ...parts, json: { count: parts.json?.data?.length } })
  const byEmail = new Map(parts.json.data.map((p) => [p.email, p]))
  const present = Array.from({ length: 40 }, (_, k) => byEmail.get(`alpha${String(k + 1).padStart(3, "0")}@${domain}`))
  const absentEmails = new Set(Array.from({ length: 20 }, (_, k) => `alpha${String(k + 41).padStart(3, "0")}@${domain}`))
  const checks = await pool(present, 5, (p) => api(adm, "PATCH", `/api/admin/impact-lab/participants/${p.id}/check-in`, { checkedIn: true }))
  const t = timed("check-in 40", checks)
  record.push({ step: 2, label: "PATCH check-in x40", ...t })
  for (const c of checks.filter((c) => !c.ok)) log("  check-in failure:", c.status, c.text.slice(0, 200))
  const dbChecked = await sql(`select count(*)::int as n from impact_lab_participants where cohort = $1 and "checkedInAt" is not null`, [cohort])
  log("checked in (db):", dbChecked[0].n)

  const beforeTeams = await teamsOfFinal()
  const subsBefore = await sql(`select "teamId", "teamName" from impact_lab_submissions where "runId" = $1`, [beforeTeams.fin.id])
  const dry = await api(adm, "POST", "/api/admin/impact-lab/rematch", { cohort })
  note(2, "POST rematch (dry run)", { ...dry, json: dry.json?.data ? { dryRun: dry.json.data.dryRun, teams: dry.json.data.teams.length, unassigned: dry.json.data.unassignedIds.length, summary: Object.fromEntries(Object.entries(dry.json.data.summary).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])), warnings: dry.json.data.warnings } : dry.json })
  const dbAfterDry = await teamsOfFinal()
  log("run unchanged by dry run:", JSON.stringify(dbAfterDry.teams) === JSON.stringify(beforeTeams.teams))

  const wet = await api(adm, "POST", "/api/admin/impact-lab/rematch", { cohort, write: true })
  note(2, "POST rematch (write:true)", { ...wet, json: wet.json?.data ? { dryRun: wet.json.data.dryRun, teams: wet.json.data.teams.length, unassigned: wet.json.data.unassignedIds.length, summary: Object.fromEntries(Object.entries(wet.json.data.summary).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])), warnings: wet.json.data.warnings } : wet.json })

  const after = await teamsOfFinal()
  const idToEmail = new Map(parts.json.data.map((p) => [p.id, p.email]))
  const seen = new Map()
  const problems = []
  for (const team of after.teams) {
    for (const id of team.memberIds) {
      const e = idToEmail.get(id)
      if (absentEmails.has(e)) problems.push(`absent ${e} still on ${team.name}`)
      if (seen.has(id)) problems.push(`${e} on two teams: ${seen.get(id)} and ${team.name}`)
      seen.set(id, team.name)
    }
    if (team.memberIds.length > 4) problems.push(`${team.name} has ${team.memberIds.length} members (max 4)`)
    if (team.memberIds.length < 3) problems.push(`${team.name} has ${team.memberIds.length} members (min 3)`)
  }
  for (const id of after.unassigned) if (seen.has(id)) problems.push(`${idToEmail.get(id)} both assigned and unassigned`)
  const presentOnTeam = present.filter((p) => seen.has(p.id)).length
  const unassignedPresent = present.filter((p) => !seen.has(p.id)).map((p) => p.email)
  const survivingTeamIds = new Set(after.teams.map((t) => t.id))
  const orphanedSubs = subsBefore.filter((s) => !survivingTeamIds.has(s.teamId)).map((s) => s.teamName)
  const sizes = after.teams.map((t) => t.memberIds.length)
  const summary = { teamsAfter: after.teams.length, sizes, unassignedAfter: after.unassigned.length, presentOnTeam, unassignedPresent, problems, orphanedSubmissions: orphanedSubs }
  log("rematch truth:", JSON.stringify(summary, null, 1))
  record.push({ step: 2, label: "db truth after rematch", ...summary })
}

// ─── Step 3: exports ───────────────────────────────────────────────────────
if (STEPS.includes(3)) {
  log("\n=== Step 3: CSV exports ===")
  const pe = await api(adm, "GET", `/api/admin/impact-lab/participants/export?cohort=${cohort}`)
  const pLines = pe.text.split(/\r?\n/).filter((l) => l.length > 0)
  note(3, "GET participants/export", { ...pe, json: { lines: pLines.length, dataRows: pLines.length - 1, contentType: pe.headers.get("content-type"), disposition: pe.headers.get("content-disposition"), header: pLines[0] } })
  const se = await api(adm, "GET", `/api/admin/impact-lab/submissions/export?cohort=${cohort}`)
  const sLines = se.text.split(/\r?\n/).filter((l) => l.length > 0)
  const formulaLine = sLines.find((l) => l.includes("SUM(A1:A9)"))
  // Any cell (start of line or after a comma, optionally quoted) that begins with = + - @ unescaped?
  const unescaped = []
  for (const [i, l] of sLines.entries()) {
    if (i === 0) continue
    // crude cell split that respects quotes
    const cells = []; let cur = ""; let q = false
    for (let k = 0; k < l.length; k++) { const c = l[k]; if (c === '"') { if (q && l[k + 1] === '"') { cur += '"'; k++ } else q = !q } else if (c === "," && !q) { cells.push(cur); cur = "" } else cur += c }
    cells.push(cur)
    for (const c of cells) if (/^[=+\-@]/.test(c)) unescaped.push({ row: i, cell: c.slice(0, 40) })
  }
  const dbSubs = await sql(`select count(*)::int as n from impact_lab_submissions where cohort = $1`, [cohort])
  note(3, "GET submissions/export", { ...se, json: { lines: sLines.length, dataRows: sLines.length - 1, dbSubmissions: dbSubs[0].n, contentType: se.headers.get("content-type"), header: sLines[0], formulaCellSnippet: formulaLine ? formulaLine.slice(formulaLine.indexOf("SUM") - 12, formulaLine.indexOf("SUM") + 20) : null, unescapedCells: unescaped } })
  fs.writeFileSync(path.join(OUT, "participants.csv"), pe.text)
  fs.writeFileSync(path.join(OUT, "submissions.csv"), se.text)
}

// ─── Step 4: run deletion / second final ───────────────────────────────────
if (STEPS.includes(4)) {
  log("\n=== Step 4: delete non-final, delete final, mark a second run final ===")
  const list0 = await api(adm, "GET", `/api/admin/impact-lab/runs?cohort=${cohort}`)
  note(4, "GET runs (before)", { ...list0, json: list0.json?.data?.map((r) => `${r.name}:${r.isFinal ? "FINAL" : "draft"}:${r.teamCount}t`) })
  const subsBefore = await sql(`select count(*)::int as n from impact_lab_submissions where cohort = $1`, [cohort])
  log("submissions before:", subsBefore[0].n)

  const delA = await api(adm, "DELETE", `/api/admin/impact-lab/runs/${runIds.A}`)
  note(4, "DELETE run A (not final) — expect 200", delA)

  const delB = await api(adm, "DELETE", `/api/admin/impact-lab/runs/${runIds.B}`)
  note(4, "DELETE run B (FINAL) — expect refusal", delB)
  const bRow = await sql(`select id, "isFinal" from impact_lab_match_runs where id = $1`, [runIds.B])
  const subsAfterB = await sql(`select count(*)::int as n from impact_lab_submissions where cohort = $1`, [cohort])
  log("run B still exists:", bRow.length === 1, "| submissions after:", subsAfterB[0].n)
  record.push({ step: 4, label: "db truth after DELETE final", runBExists: bRow.length === 1, submissionsBefore: subsBefore[0].n, submissionsAfter: subsAfterB[0].n })

  if (bRow.length === 1) {
    const finC = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runIds.C}`, { isFinal: true })
    note(4, "PATCH run C isFinal:true while B is final — expect refusal", { ...finC, json: finC.json?.data ? { id: finC.json.data.id, isFinal: finC.json.data.isFinal } : finC.json })
    const finals = await sql(`select id, name, "isFinal" from impact_lab_match_runs where cohort = $1 order by "createdAt"`, [cohort])
    log("runs now:", finals.map((r) => `${r.name}:${r.isFinal}`).join(" | "))
    const subsList = await api(adm, "GET", `/api/admin/impact-lab/submissions?cohort=${cohort}`)
    const stale = subsList.json?.data?.submissions?.filter((s) => s.isStale).length
    record.push({ step: 4, label: "db truth after second final", runs: finals.map((r) => `${r.name}:${r.isFinal}`), finalRunId: subsList.json?.data?.finalRunId, staleSubmissions: stale, missingTeams: subsList.json?.data?.missing?.length })
    log("admin submissions list: finalRunId", subsList.json?.data?.finalRunId, "stale", stale, "missing", subsList.json?.data?.missing?.length)
    // Put B back as final so the room is as the organiser expects it.
    const restore = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runIds.B}`, { isFinal: true })
    note(4, "PATCH run B isFinal:true (restore)", { ...restore, json: { isFinal: restore.json?.data?.isFinal } })
  } else {
    log("run B was deleted — marking C final, then trying D while C is final")
    const finC = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runIds.C}`, { isFinal: true })
    note(4, "PATCH run C isFinal:true (no final exists)", { ...finC, json: { isFinal: finC.json?.data?.isFinal } })
    const finD = await api(adm, "PATCH", `/api/admin/impact-lab/runs/${runIds.D}`, { isFinal: true })
    note(4, "PATCH run D isFinal:true while C is final — expect refusal", { ...finD, json: finD.json?.data ? { id: finD.json.data.id, isFinal: finD.json.data.isFinal } : finD.json })
    const finals = await sql(`select id, name, "isFinal" from impact_lab_match_runs where cohort = $1 order by "createdAt"`, [cohort])
    log("runs now:", finals.map((r) => `${r.name}:${r.isFinal}`).join(" | "))
    record.push({ step: 4, label: "db truth after second final", runs: finals.map((r) => `${r.name}:${r.isFinal}`) })
  }
  const list1 = await api(adm, "GET", `/api/admin/impact-lab/runs?cohort=${cohort}`)
  note(4, "GET runs (after)", { ...list1, json: list1.json?.data?.map((r) => `${r.name}:${r.isFinal ? "FINAL" : "draft"}:${r.teamCount}t`) })
}

// ─── Step 5: page timings ──────────────────────────────────────────────────
if (STEPS.includes(5)) {
  log("\n=== Step 5: /admin and /dashboard timings (3 hits each, first is cold) ===")
  const m = await member(`alpha001@${domain}`)
  const targets = [
    ["admin", adm, "/admin"],
    ["admin", adm, `/admin/impact-lab?cohort=${cohort}`],
    ["member", m, "/dashboard"],
    ["member", m, `/dashboard/impact-lab?cohort=${cohort}`],
  ]
  for (const [who, s, p] of targets) {
    const hits = []
    for (let i = 0; i < 3; i++) { const r = await page(s, p); hits.push({ status: r.status, ms: r.ms, location: r.location }) }
    log(`${who} ${p}:`, hits.map((h) => `${h.status}/${h.ms}ms`).join("  "))
    record.push({ step: 5, label: `${who} GET ${p}`, hits })
  }
}

const outFile = path.join(OUT, "api.json")
const prev = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")) : []
fs.writeFileSync(outFile, JSON.stringify([...prev, ...record], null, 2))
log("\nrecord ->", outFile)
await closeDb()
