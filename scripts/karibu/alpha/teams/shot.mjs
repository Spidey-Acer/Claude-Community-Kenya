/**
 * Headless-Chrome screenshot with a NextAuth session cookie injected over
 * CDP. Adapted from .pg/shot.mjs: port 9342, its own profile dir.
 *
 *   shoot({ token, url, name, width }) -> { title, path, height, logs, text }
 */
import { spawn } from "node:child_process"
import fs from "node:fs"

const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe"
const port = 9342
const OUT = `${process.env.TEMP}/alpha-teams`
fs.mkdirSync(OUT, { recursive: true })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export async function shoot({ token, url, name, width = 1280, settle = 6000 }) {
  const p = spawn(chrome, [
    `--remote-debugging-port=${port}`, "--headless=new", "--disable-gpu", "--no-first-run",
    `--window-size=${width},1000`, `--user-data-dir=${process.env.TEMP}/alpha-teams-chrome`, "about:blank",
  ], { stdio: "ignore" })
  try {
    let targets
    for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break } catch { await wait(250) } }
    if (!targets) throw new Error("chrome did not start")
    const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl)
    await new Promise((r) => (ws.onopen = r))
    let id = 0
    const pending = new Map()
    const logs = []
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data)
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id) }
      if (m.method === "Runtime.exceptionThrown") logs.push("EXC " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300))
      if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") logs.push("ERR " + m.params.args.map((a) => a.value || a.description || "").join(" ").slice(0, 300))
    }
    const send = (method, params = {}) => new Promise((r) => { ws.send(JSON.stringify({ id: ++id, method, params })); pending.set(id, r) })
    await send("Network.enable"); await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable")
    if (token) await send("Network.setCookie", { name: "authjs.session-token", value: token, url: "http://localhost:3000/", path: "/", httpOnly: true })
    await send("Emulation.setDeviceMetricsOverride", { width, height: 1000, deviceScaleFactor: 1, mobile: false })
    const t0 = Date.now()
    await send("Page.navigate", { url })
    await wait(settle)
    const { result } = await send("Runtime.evaluate", { expression: "document.documentElement.scrollHeight" })
    const h = Math.min(result.value || 1000, 5000)
    await send("Emulation.setDeviceMetricsOverride", { width, height: h, deviceScaleFactor: 1, mobile: false })
    await wait(800)
    const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true })
    const path = `${OUT}/${name}.png`
    fs.writeFileSync(path, Buffer.from(shot.data, "base64"))
    const t = await send("Runtime.evaluate", { expression: "document.title + ' | ' + location.pathname + location.search" })
    const text = await send("Runtime.evaluate", { expression: "document.body.innerText" })
    ws.close()
    return { title: t.result.value, path, height: h, logs, text: text.result.value, ms: Date.now() - t0 }
  } finally {
    p.kill()
  }
}
