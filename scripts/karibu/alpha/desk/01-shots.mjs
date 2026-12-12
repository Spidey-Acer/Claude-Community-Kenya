/**
 * Headless-Chrome capture of admin Impact Lab tabs (or any page) signed in
 * via cookie injection, with console error/exception capture and timing.
 *
 *   node scripts/karibu/alpha/desk/01-shots.mjs                 # all admin tabs
 *   node scripts/karibu/alpha/desk/01-shots.mjs admin=/admin    # named pages as admin
 *   node scripts/karibu/alpha/desk/01-shots.mjs --member alpha001@desk.alpha.test dash=/dashboard
 *
 * Each page is loaded twice: cold (dev server compiles on first hit; waits
 * SHOT_WAIT ms, default 10000) and warm (waits WARM_WAIT ms, default 4000).
 * Both are screenshotted; timings are reported for both. Results are
 * appended as JSON to %TEMP%/alpha-desk/shots.json.
 */
import fs from "node:fs"
import path from "node:path"
import { spawn } from "node:child_process"
import { admin, member, BASE } from "../lib.mjs"

const argv = process.argv.slice(2)
let who = "admin"
let memberEmail = null
const pages = []
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--member") { who = "member"; memberEmail = argv[++i]; continue }
  const eq = argv[i].indexOf("=")
  pages.push({ name: argv[i].slice(0, eq), url: argv[i].slice(eq + 1) })
}
const cohort = "alpha-desk"
const TABS = ["events", "participants", "matching", "runs", "teams", "submissions", "checkin", "rubric", "leaderboard", "judges", "results", "cards"]
if (pages.length === 0) for (const t of TABS) pages.push({ name: `tab-${t}`, url: `/admin/impact-lab?tab=${t}&cohort=${cohort}` })

const OUT = path.join(process.env.TEMP, "alpha-desk")
fs.mkdirSync(OUT, { recursive: true })
const W = +(process.env.SHOT_WIDTH || 1440)
const COLD = +(process.env.SHOT_WAIT || 10000)
const WARM = +(process.env.WARM_WAIT || 4000)

const session = who === "admin" ? await admin() : await member(memberEmail)
const token = session.jar.cookies.get("authjs.session-token")

const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe"
const port = 9344
const proc = spawn(chrome, [
  `--remote-debugging-port=${port}`, "--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
  `--window-size=${W},1000`, "--user-data-dir=" + process.env.TEMP + "/alpha-desk-chrome", "about:blank",
], { stdio: "ignore" })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let targets
for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break } catch { await wait(250) } }
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0
const pending = new Map()
let logs = []
let apiCalls = []
let navStart = 0
let loadAt = 0
ws.onmessage = (e) => {
  const m = JSON.parse(e.data)
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return }
  if (m.method === "Runtime.exceptionThrown") logs.push("EXC " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, +(process.env.EXC_LEN || 400)))
  if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning"))
    logs.push((m.params.type === "error" ? "ERR " : "WARN ") + m.params.args.map((a) => a.value || a.description || "").join(" ").slice(0, 400))
  if (m.method === "Log.entryAdded" && m.params.entry.level === "error") logs.push("LOG " + (m.params.entry.text || "").slice(0, 300) + " " + (m.params.entry.url || ""))
  if (m.method === "Network.responseReceived") {
    const u = m.params.response.url
    if (u.includes("/api/")) apiCalls.push({ url: u.replace(BASE, ""), status: m.params.response.status, at: Math.round(performance.now() - navStart) })
  }
  if (m.method === "Page.loadEventFired") loadAt = Math.round(performance.now() - navStart)
}
const send = (method, params = {}) => new Promise((r) => { ws.send(JSON.stringify({ id: ++id, method, params })); pending.set(id, r) })
await send("Network.enable"); await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable")
await send("Network.setCookie", { name: "authjs.session-token", value: token, url: "http://localhost:3000/", path: "/", httpOnly: true })
await send("Emulation.setDeviceMetricsOverride", { width: W, height: 1000, deviceScaleFactor: 1, mobile: false })

const results = []
async function capture(p, phase, waitMs) {
  logs = []; apiCalls = []; loadAt = 0
  navStart = performance.now()
  const navRes = await send("Page.navigate", { url: BASE + p.url })
  if (navRes?.errorText || navRes?.message) console.log("   NAVIGATE", JSON.stringify(navRes))
  await wait(waitMs)
  const nav = await send("Runtime.evaluate", { expression: "JSON.stringify((performance.getEntriesByType('navigation')[0]||{}))", returnByValue: true })
  const navEntry = JSON.parse(nav.result?.value || "{}")
  const { result } = await send("Runtime.evaluate", { expression: "document.documentElement.scrollHeight" })
  const h = Math.min(result.value || 1000, 4000)
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: h, deviceScaleFactor: 1, mobile: false })
  await wait(600)
  // CLIP_Y/CLIP_H: capture only a horizontal band of a very tall page so it stays legible.
  const clip = process.env.CLIP_H ? { clip: { x: 0, y: +(process.env.CLIP_Y || 0), width: W, height: +process.env.CLIP_H, scale: 1 } } : {}
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, ...clip })
  const file = path.join(OUT, `${p.name}-${phase}.png`)
  fs.writeFileSync(file, Buffer.from(shot.data, "base64"))
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: 1000, deviceScaleFactor: 1, mobile: false })
  const t = await send("Runtime.evaluate", { expression: "document.title + ' | ' + location.pathname + location.search" })
  // Hardcoded terminal green anywhere in the rendered page?
  const green = await send("Runtime.evaluate", { expression: `(() => { const hits = []; for (const el of document.querySelectorAll('*')) { const cs = getComputedStyle(el); for (const k of ['color','borderColor','backgroundColor']) { const v = cs[k]; if (v === 'rgb(0, 255, 65)' || v.startsWith('rgba(0, 255, 65')) hits.push(el.tagName + '.' + (el.className||'').toString().slice(0,40) + ' ' + k + ' "' + (el.textContent||'').trim().slice(0,30) + '"') } } return hits.slice(0, 20) })()`, returnByValue: true })
  const lastApi = apiCalls.length ? Math.max(...apiCalls.map((a) => a.at)) : null
  const row = {
    name: p.name, phase, url: p.url, title: t.result?.value, scrollHeight: result.value, file,
    loadEventMs: loadAt || null, navDurationMs: Math.round(navEntry.duration || 0), domContentLoadedMs: Math.round(navEntry.domContentLoadedEventEnd || 0),
    lastApiResponseMs: lastApi, apiCalls, logs, greenHits: green.result?.value ?? [],
  }
  results.push(row)
  console.log(`${p.name} [${phase}] load=${row.loadEventMs}ms nav=${row.navDurationMs}ms lastApi=${lastApi}ms h=${result.value} title=${row.title}`)
  for (const a of apiCalls) if (a.status >= 400) console.log("   API", a.status, a.url)
  for (const l of logs.slice(0, 8)) console.log("   ", l)
  for (const g of row.greenHits.slice(0, 5)) console.log("    GREEN", g)
}

for (const p of pages) {
  await capture(p, "cold", COLD)
  await capture(p, "warm", WARM)
}
const outFile = path.join(OUT, "shots.json")
const prev = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")) : []
fs.writeFileSync(outFile, JSON.stringify([...prev, ...results], null, 2))
ws.close(); proc.kill()
console.log("done ->", outFile)
