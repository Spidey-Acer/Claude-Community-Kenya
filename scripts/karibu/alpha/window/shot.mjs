// Headless-Chrome screenshot with session-cookie injection (adapted from .pg/shot.mjs).
// usage: node scripts/karibu/alpha/window/shot.mjs <sessionToken|-> <outDir> <url> <name> [width]
const [tok, out, url, name, w = "1280"] = process.argv.slice(2);
const { spawn } = await import("node:child_process"); const fs = await import("node:fs");
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const port = 9343;
const profile = (process.env.TEMP || "/tmp").replace(/\\/g, "/") + "/alpha-window-chrome";
const p = spawn(chrome, [`--remote-debugging-port=${port}`, "--headless=new", "--disable-gpu", "--no-first-run", `--window-size=${w},1000`, "--user-data-dir=" + profile, "about:blank"], { stdio: "ignore" });
const wait = ms => new Promise(r => setTimeout(r, ms));
let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break } catch { await wait(250) } }
const ws = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map();
const logs = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id) }
  if (m.method === "Runtime.exceptionThrown") logs.push("EXC " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") logs.push("ERR " + m.params.args.map(a => a.value || a.description || "").join(" ").slice(0, 300));
};
const send = (method, params = {}) => new Promise(r => { ws.send(JSON.stringify({ id: ++id, method, params })); pending.set(id, r) });
await send("Network.enable"); await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable");
if (tok !== "-") await send("Network.setCookie", { name: "authjs.session-token", value: tok, url: "http://localhost:3000/", path: "/", httpOnly: true });
await send("Emulation.setDeviceMetricsOverride", { width: +w, height: 1000, deviceScaleFactor: 1, mobile: +w < 600 });
await send("Page.navigate", { url });
// Poll until the client has finished its own fetches (dev mode can take 10-30 s) instead of a fixed sleep.
const deadline = Date.now() + +(process.env.SHOT_WAIT || 45000);
let settled = false;
while (Date.now() < deadline) {
  await wait(1000);
  const r = await send("Runtime.evaluate", { expression: "/Loading your|Loading\\u2026/i.test(document.body ? document.body.innerText : '') ? 'loading' : 'ready'" });
  if (r.result && r.result.value === "ready") { settled = true; break }
}
await wait(1500);
const { result } = await send("Runtime.evaluate", { expression: "document.documentElement.scrollHeight" });
const h = Math.min(result.value || 1000, 4000);
await send("Emulation.setDeviceMetricsOverride", { width: +w, height: h, deviceScaleFactor: 1, mobile: +w < 600 }); await wait(800);
const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(`${out}/${name}.png`, Buffer.from(shot.data, "base64"));
// Text probe: what the submission card actually says, so the report can quote the UI.
const probe = await send("Runtime.evaluate", { expression: `(() => {
  const forms = [...document.querySelectorAll('form')].length;
  const editable = [...document.querySelectorAll('input:not([type=hidden]), textarea, select')].filter(e => !e.disabled && !e.readOnly).length;
  const saveBtn = [...document.querySelectorAll('button')].filter(b => /save|submit/i.test(b.textContent||'')).map(b => (b.textContent||'').trim() + (b.disabled ? ' [disabled]' : '')).join(' | ');
  const closedTxt = [...document.querySelectorAll('*')].filter(e => e.children.length === 0 && /closed/i.test(e.textContent||'')).map(e => (e.textContent||'').trim()).slice(0,6).join(' || ');
  return JSON.stringify({ settled: ${settled}, forms, editable, saveBtn, closedTxt, title: document.title, path: location.pathname + location.search });
})()` });
console.log(name, "->", probe.result.value, "h=" + h); for (const l of logs.slice(0, 6)) console.log("  ", l);
ws.close(); p.kill();
