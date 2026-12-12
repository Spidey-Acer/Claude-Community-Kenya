/**
 * Headless-Chrome screenshots for Scenario A, signed in as the seeded admin
 * (session cookie injected over CDP). Adapted from .pg/shot.mjs; uses its own
 * debugging port (9341) and profile dir so it does not collide with other
 * testers.
 *
 *   node scripts/karibu/alpha/load/shot.mjs            # the three admin tabs
 *   node scripts/karibu/alpha/load/shot.mjs <url> <name> [width]
 *
 * Output: %TEMP%/alpha-load/<name>.png plus console errors / exceptions.
 */
import { spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { admin, BASE } from "../lib.mjs"

const COHORT = "alpha-load"
const OUT = path.join(process.env.TEMP || "/tmp", "alpha-load")
fs.mkdirSync(OUT, { recursive: true })
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe"
const port = 9341
const profile = path.join(process.env.TEMP || "/tmp", "alpha-load-chrome")
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const adm = await admin()
const tok = adm.jar.cookies.get("authjs.session-token")

const shots = process.argv[2]
  ? [{ url: process.argv[2], name: process.argv[3] || "shot", w: +(process.argv[4] || 1440) }]
  : ["participants", "teams", "submissions"].map((tab) => ({ url: `${BASE}/admin/impact-lab?tab=${tab}&cohort=${COHORT}`, name: `admin-${tab}`, w: 1440 }))

const p = spawn(chrome, [`--remote-debugging-port=${port}`, "--headless=new", "--disable-gpu", "--no-first-run", "--window-size=1440,1000", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" })
let targets
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break } catch { await wait(250) } }
if (!targets) { p.kill(); throw new Error("chrome did not come up") }
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0; const pending = new Map(); const logs = []
ws.onmessage = (e) => {
  const m = JSON.parse(e.data)
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); return }
  if (m.method === "Runtime.exceptionThrown") logs.push("EXC " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 20000))
  if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning")) logs.push(m.params.type.toUpperCase() + " " + m.params.args.map((a) => a.value || a.description || "").join(" ").slice(0, 20000))
  if (m.method === "Network.responseReceived" && m.params.response.status >= 400) logs.push(`HTTP ${m.params.response.status} ${m.params.response.url.slice(0, 160)}`)
}
const send = (method, params = {}) => new Promise((r) => { ws.send(JSON.stringify({ id: ++id, method, params })); pending.set(id, r) })
await send("Network.enable"); await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable")
await send("Network.setCookie", { name: "authjs.session-token", value: tok, url: `${BASE}/`, path: "/", httpOnly: true })

const summary = []
for (const s of shots) {
  logs.length = 0
  await send("Emulation.setDeviceMetricsOverride", { width: s.w, height: 1000, deviceScaleFactor: 1, mobile: s.w < 600 })
  const t0 = performance.now()
  await send("Page.navigate", { url: s.url })
  await wait(+(process.env.SHOT_WAIT || 6000))
  const { result } = await send("Runtime.evaluate", { expression: "document.documentElement.scrollHeight" })
  const h = Math.min(result.value || 1000, 6000)
  await send("Emulation.setDeviceMetricsOverride", { width: s.w, height: h, deviceScaleFactor: 1, mobile: s.w < 600 })
  await wait(1000)
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true })
  fs.writeFileSync(path.join(OUT, `${s.name}.png`), Buffer.from(shot.data, "base64"))
  const t = await send("Runtime.evaluate", { expression: "document.title + ' | ' + location.pathname + location.search" })
  const line = `${s.name} -> ${t.result.value} h=${h} (${Math.round(performance.now() - t0)}ms incl. wait)`
  console.log(line); for (const l of logs.slice(0, 12)) console.log("   ", l)
  summary.push({ name: s.name, title: t.result.value, h, logs: [...logs] })
}
fs.writeFileSync(path.join(OUT, "shots.json"), JSON.stringify(summary, null, 2))
ws.close(); p.kill()
