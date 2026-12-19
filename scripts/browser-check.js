// Visual check in headless Chromium (no Playwright needed): loads the page, screenshots, optionally acts.
// Start the app first (`bun dev`), then:
//   bun scripts/browser-check.js "<query>" <out-prefix> [spin|fling|switch]
//   e.g. bun scripts/browser-check.js "?i=A,B*h,C*s&t=club" /tmp/club spin
// Env: W/H viewport (default 1600x900; setting them also emulates mobile), TOUCH=1 for touch/coarse pointer,
// URL (default http://localhost:3000). Writes <prefix>-idle.png, -fly/-reveal/-reveal2/-after.png on spin.
// Logs page exceptions and console warnings (shader compile errors show up here).
import { tmpdir } from "node:os";

const [query = "", prefix = "shot", action] = process.argv.slice(2);
const W = +(process.env.W || 1600), H = +(process.env.H || 900), BASE = process.env.URL || "http://localhost:3000";
const proc = Bun.spawn(["/Applications/Chromium.app/Contents/MacOS/Chromium", "--headless=new", "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader", "--remote-debugging-port=9333", `--user-data-dir=${tmpdir()}/wheel-check-profile`, "about:blank"],
  { stderr: "ignore" });
await Bun.sleep(1500);
const targets = await (await fetch("http://127.0.0.1:9333/json")).json();
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = {};
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending[m.id]) pending[m.id](m);
  else if (m.method === "Runtime.exceptionThrown") console.log("EXC:", JSON.stringify(m.params.exceptionDetails).slice(0, 600));
  else if (m.method === "Runtime.consoleAPICalled" && m.params.type !== "info") console.log("LOG:", JSON.stringify(m.params.args).slice(0, 300));
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result.result?.value;
const shot = async (f) => Bun.write(f, Buffer.from((await send("Page.captureScreenshot")).result.data, "base64"));

await send("Runtime.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: !!process.env.W });
if (process.env.TOUCH === "1") await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await send("Page.navigate", { url: BASE + "/" + query });
await Bun.sleep(3500);
await shot(`${prefix}-idle.png`);
console.log("url:", await ev("location.search"), "body:", await ev("document.body.className"));

if (action === "switch") { // theme switch away and back must fully reset
  await ev("(() => { const s = document.querySelector('#theme'); s.value = 'neon'; s.dispatchEvent(new Event('change')); })()");
  await Bun.sleep(1200);
  await shot(`${prefix}-switched.png`);
}
if (action === "fling") {
  // shortcut: hard-coded wheel centre for the default 1600x900 desktop layout; compute it if other sizes need it
  const cx = 610, cy = 420, R = 200;
  const mouse = (type, a) => send("Input.dispatchMouseEvent", { type, x: cx + R * Math.cos(a), y: cy - R * Math.sin(a), button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
  await mouse("mousePressed", 0.6);
  for (let i = 1; i <= 12; i++) { await mouse("mouseMoved", 0.6 - i * 0.25); await Bun.sleep(8); }
  await mouse("mouseReleased", 0.6 - 12 * 0.25);
  await Bun.sleep(50);
  console.log("counted as a spin:", await ev("document.querySelector('[data-spin=light]').disabled"));
}
if (action === "spin" || action === "fling") {
  if (action === "spin") await ev("document.querySelector('[data-spin=strong]').click()");
  const t0 = Date.now();
  while (Date.now() - t0 < 40000 && !(await ev("document.querySelector('#reveal').classList.contains('show')"))) await Bun.sleep(100);
  console.log("reveal after", (Date.now() - t0) / 1000, "s", await ev("document.querySelector('#winner').textContent"));
  await Bun.sleep(500); await shot(`${prefix}-fly.png`);
  await Bun.sleep(1500); await shot(`${prefix}-reveal.png`);
  await Bun.sleep(1400); await shot(`${prefix}-reveal2.png`);
  await ev("document.querySelector('#reveal').click()");
  await Bun.sleep(800); await shot(`${prefix}-after.png`);
  console.log("after dismiss:", await ev("location.search"));
}
proc.kill();
process.exit(0);
