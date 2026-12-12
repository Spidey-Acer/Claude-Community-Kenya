/**
 * Shared helpers for Scenario B ("the night", team edits).
 *
 * Every API call is logged with who / method / path / status / ms and the
 * response body, and every step ends with a verdict. `verifyTruth` is the
 * three-angle check run after each roster change: the acting member's GET,
 * the affected people's GETs, and the final run's result JSON in Postgres.
 */
import fs from "node:fs"
import { api, member, sql } from "../lib.mjs"

export const COHORT = "alpha-teams"
export const DOMAIN = "teams.alpha.test"
export const TRACK = { key: "farm", label: "Farming", aliases: [] }
export const OUT = `${process.env.TEMP}/alpha-teams`
fs.mkdirSync(OUT, { recursive: true })

export const log = { phase: "", steps: [] }
let current = null

export async function step(id, label, fn) {
  current = { id, label, calls: [], notes: [], verdict: "pass" }
  log.steps.push(current)
  console.log(`\n[${id}] ${label}`)
  try {
    await fn(current)
  } catch (e) {
    current.verdict = "ERROR"
    current.notes.push(`threw: ${e.stack ?? e.message}`)
    console.log("    THREW:", e.message)
  }
  console.log(`    => ${current.verdict}`)
}

const short = (s) => s.email.replace(/@.*/, "")

/** Logged API call. Never throws on 4xx/5xx. */
export async function call(session, method, path, body) {
  const r = await api(session, method, path, body)
  const resp = r.json ?? (r.text ?? "").slice(0, 200)
  const entry = { who: short(session), method, path, body, status: r.status, ms: r.ms, resp }
  current?.calls.push(entry)
  const shown = JSON.stringify(resp)
  console.log(
    `    ${short(session)} ${method} ${path}${body !== undefined ? " " + JSON.stringify(body) : ""} -> ${r.status} (${r.ms}ms) ${shown.length > 220 ? shown.slice(0, 220) + "…" : shown}`
  )
  if (r.status >= 500) fail(`5xx from ${method} ${path}: ${r.status}`)
  return r
}

export function expect(cond, msg) {
  if (cond) {
    current.notes.push(`ok: ${msg}`)
    console.log(`    ok: ${msg}`)
  } else fail(msg)
  return cond
}
export function fail(msg) {
  current.verdict = "FAIL"
  current.notes.push(`FAIL: ${msg}`)
  console.log(`    FAIL: ${msg}`)
}
export function note(msg) {
  current?.notes.push(msg)
  console.log(`    note: ${msg}`)
}

export async function finalRun() {
  const rows = await sql(
    `select id, result, settings, "submissionsCloseAt" from impact_lab_match_runs where cohort = $1 and "isFinal"`,
    [COHORT]
  )
  return rows[0] ?? null
}
export const teamOf = (result, pid) => result.teams.find((t) => t.memberIds.includes(pid)) ?? null
export const teamById = (result, id) => result.teams.find((t) => t.id === id) ?? null

/** Structural invariants of the final run's result JSON. Returns problems. */
export function checkInvariants(run) {
  const problems = []
  const result = run.result
  const max = run.settings?.maxTeamSize ?? 5
  const seen = new Map()
  for (const t of result.teams) {
    for (const id of t.memberIds) {
      if (seen.has(id)) problems.push(`${id} is in two teams: ${seen.get(id)} and ${t.id}`)
      seen.set(id, t.id)
    }
    if (t.memberIds.length > max) problems.push(`${t.id} (${t.name}) has ${t.memberIds.length} members > maxTeamSize ${max}`)
    if (t.leaderId && !t.memberIds.includes(t.leaderId)) problems.push(`${t.id} leaderId ${t.leaderId} is not a member`)
  }
  for (const id of result.unassignedIds ?? []) {
    if (seen.has(id)) problems.push(`${id} is both in unassignedIds and on team ${seen.get(id)}`)
  }
  const names = new Map()
  for (const t of result.teams) {
    const k = t.name.trim().toLowerCase()
    if (names.has(k)) problems.push(`duplicate team name "${t.name}" (${names.get(k)}, ${t.id})`)
    names.set(k, t.id)
  }
  return problems
}

/**
 * Three angles after a roster change: (a)+(b) each listed person's own GET
 * /team, (c) the run JSON. `people` is [{ session, pid, expectTeam }] where
 * expectTeam is a team id, null for "must be on no team", or undefined for
 * "whatever the DB says". Also reports people registered but on no team and
 * not in unassignedIds (informational — late registrants land there).
 */
export async function verifyTruth(label, people) {
  const run = await finalRun()
  const result = run.result
  const problems = checkInvariants(run)
  for (const { session, pid, expectTeam } of people) {
    const r = await api(session, "GET", `/api/impact-lab/team?cohort=${COHORT}`)
    const db = teamOf(result, pid)
    if (expectTeam !== undefined) {
      if (expectTeam === null && db) problems.push(`${short(session)} expected on no team, DB has them on ${db.id}`)
      if (expectTeam && db?.id !== expectTeam) problems.push(`${short(session)} expected on ${expectTeam}, DB has ${db?.id ?? "no team"}`)
    }
    if (r.status !== 200) {
      problems.push(`${short(session)} GET /team -> ${r.status}`)
      continue
    }
    const j = r.json
    if (db) {
      if (j.status !== "revealed" || j.team?.id !== db.id) {
        problems.push(`${short(session)} API says ${j.status}/${j.team?.id ?? "-"} but DB has them on ${db.id}`)
        continue
      }
      const apiIds = j.team.members.map((m) => m.id).sort().join(",")
      const dbIds = [...db.memberIds].sort().join(",")
      if (apiIds !== dbIds) problems.push(`${short(session)} API members [${apiIds}] != DB [${dbIds}]`)
      if (j.team.teamName !== db.name) problems.push(`${short(session)} API teamName "${j.team.teamName}" != DB "${db.name}"`)
      if ((j.team.trackKey ?? null) !== (db.trackKey ?? null)) problems.push(`${short(session)} API trackKey ${j.team.trackKey} != DB ${db.trackKey}`)
      const apiLeader = j.team.members.find((m) => m.isLeader)?.id ?? null
      if (apiLeader !== (db.leaderId ?? null)) problems.push(`${short(session)} API leader ${apiLeader} != DB ${db.leaderId ?? null}`)
      if (j.team.rosterLocked !== (result.rosterLocked === true)) problems.push(`${short(session)} API rosterLocked ${j.team.rosterLocked} != DB ${result.rosterLocked === true}`)
    } else if (j.status !== "unassigned") {
      problems.push(`${short(session)} API says ${j.status} (team ${j.team?.id ?? "-"}) but DB has them on no team`)
    }
  }
  const sizes = result.teams.map((t) => `${t.id}:${t.memberIds.length}`).join(" ")
  const line = `truth[${label}] teams ${sizes} unassigned=[${(result.unassignedIds ?? []).join(",")}] locked=${result.rosterLocked === true}`
  console.log(`    ${line}`)
  current?.notes.push(line)
  if (problems.length) for (const p of problems) fail(`truth[${label}]: ${p}`)
  else {
    current?.notes.push(`ok: truth[${label}] three angles agree for ${people.length} people`)
    console.log(`    ok: truth[${label}] three angles agree (${people.length} people checked)`)
  }
  return { run, problems }
}

/** People file written by setup, read by the later phases. */
export const PEOPLE_FILE = `${OUT}/people.json`
export function savePeople(people) { fs.writeFileSync(PEOPLE_FILE, JSON.stringify(people, null, 2)) }
export function loadPeople() { return JSON.parse(fs.readFileSync(PEOPLE_FILE, "utf8")) }

/** Sign everyone in. Returns map pid -> { session, pid, email, fullName }. */
export async function signInAll(people) {
  const out = {}
  for (const p of people) out[p.pid] = { ...p, session: await member(p.email) }
  return out
}

export function saveLog(phase) {
  log.phase = phase
  const file = `${OUT}/log-${phase}.json`
  fs.writeFileSync(file, JSON.stringify(log, null, 2))
  console.log(`\nlog written to ${file}`)
  const table = log.steps.map((s) => `${s.verdict.padEnd(5)} ${s.id} ${s.label}`).join("\n")
  console.log(table)
}
