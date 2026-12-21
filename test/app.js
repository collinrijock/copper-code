// The desktop window itself (Electron), with a stand-in T3 and a small site of its own: real pages in tabs, opened, left, found again, and kept apart from the app.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { _electron } from "playwright";
import { fakeT3 } from "./fake-t3.js";
import { finish } from "./lib.js";

if (process.platform === "linux" && !process.env.DISPLAY) { const r = spawnSync("xvfb-run", ["-a", "-s", "-screen 0 1500x1000x24", process.execPath, fileURLToPath(import.meta.url)], { stdio: "inherit" }); process.exit(r.status ?? 1); }
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), res = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (id, pass, note = "") => { res.push(!!pass); if (!pass) console.log("FAIL", id, "::", JSON.stringify(note)?.slice(0, 500)); };
const until = async (f, ms = 8000) => { for (const t = Date.now(); ; await wait(80)) { const v = await Promise.resolve().then(f).catch(() => null); if (v) return v; if (Date.now() - t > ms) return null; } };
const hits = [], site = http.createServer((q, r) => { hits.push([q.url, q.headers["user-agent"]]); r.setHeader("Content-Type", "text/html"); const n = q.url.slice(1) || "home"; r.end(`<!doctype html><title>Page ${n}</title><body style="background:#0a7;height:3000px"><h1>${n}</h1><input id=i><a id=next href="/next">next</a> <a id=blank target=_blank href="/blank">blank</a> <button id=pop onclick="window.open('/pop','x','width=300,height=300')">pop</button><p>needle needle</p><script>document.title += typeof require + typeof process + typeof window.shell</script>`); });
await new Promise((r) => site.listen(0, "127.0.0.1", r)); const S = `127.0.0.1:${site.address().port}`;
const T = await fakeT3(), chat = T.add({ title: "Alpha" }); T.say(chat, "user_message", "hi"); T.say(chat, "assistant_message", "hello");
const home = fs.mkdtempSync(path.join(os.tmpdir(), "copper-code-app-")), env = { ...process.env, COPPER_CODE_HOME: home, COPPER_CODE_T3: T.url, PORT: "0" };
const launch = () => _electron.launch({ args: [root, ...(process.platform === "linux" ? ["--no-sandbox"] : [])], env, cwd: root });
let app, p; const errs = [];
const boot = async () => { app = await launch(); p = await app.firstWindow(); p.on("pageerror", (e) => errs.push(e.message)); p.setDefaultTimeout(6000); await p.waitForSelector("[data-row]", { state: "attached" }); };
/* what the page on screen says, asked of the page itself */
const guest = (js, match = "") => app.evaluate(async ({ webContents }, [js, match]) => { const l = webContents.getAllWebContents().filter((w) => w.getType() === "webview" && w.getURL().includes(match)); return l.length ? l[0].executeJavaScript(js, true) : null; }, [js, match]);
const count = () => app.evaluate(({ webContents }) => webContents.getAllWebContents().filter((w) => w.getType() === "webview").length);
const titles = () => p.locator("[data-row] .t").allTextContents(), go = async (u) => { await p.locator("#field").click(); await p.locator("#field").fill(u); await p.keyboard.press("Enter"); };
const key = (k, mods, match) => app.evaluate(({ webContents }, [k, mods, match]) => { const w = webContents.getAllWebContents().find((x) => x.getType() === "webview" && x.getURL().includes(match)); w.focus(); w.sendInputEvent({ type: "keyDown", keyCode: k, modifiers: mods }); w.sendInputEvent({ type: "keyUp", keyCode: k, modifiers: mods }); }, [k, mods, match]);
const M = process.platform === "darwin" ? "meta" : "control";
try {
  await boot(); ok("the app opens in a window of its own", (await p.title()).includes("Copper Code") && (await p.evaluate(() => !!window.shell)));
  await until(() => p.locator("[data-t3-on]").isVisible()); await p.locator("[data-t3-on]").click(); ok("signing in happens in its own window and comes back", await until(() => p.locator("html[data-source=t3]").count()));
  await p.waitForSelector("[data-row]"); await p.evaluate(() => import("/js/toast.js").then((m) => m.dropToast()));
  await p.evaluate(() => import("/js/create.js").then((m) => m.newTab())); await go(`http://${S}/`);
  ok("an address opens the real page, in the tab", await until(async () => (await guest("document.querySelector('h1').innerText")) === "home"));
  ok("the tab takes the page's title", await until(async () => (await titles()).some((t) => t.startsWith("Page home"))), await titles());
  ok("a page has no way into the app or the computer", (await guest("document.title")).endsWith("undefinedundefinedundefined"), await guest("document.title"));
  ok("sites see an ordinary browser", !/electron|copper/i.test(hits.find(([u]) => u === "/")[1]), hits[0]);
  const box = () => p.evaluate(() => { const a = document.querySelector("webview.on").getBoundingClientRect(), b = document.querySelector("[data-live]").getBoundingClientRect(); return [a.left - b.left, a.top - b.top, a.width - b.width, a.height - b.height, a.width > 600].join(); });
  ok("it fills the pane", (await box()) === "0,0,0,0,true", await box()); await p.locator("#sidetog").click(); await wait(400); ok("and follows it when the sidebar goes", (await box()) === "0,0,0,0,true", await box()); await p.locator("#sidetog2").click(); await wait(300);
  await guest("document.querySelector('#i').value='kept'; scrollTo(0, 500); 1"); await p.locator("[data-row]", { hasText: "Alpha" }).click(); await wait(300); await p.locator("[data-row]", { hasText: "Page home" }).click(); await wait(300);
  ok("a page you leave is as you left it", (await guest("document.querySelector('#i').value + scrollY")) === "kept500", await guest("document.querySelector('#i').value + scrollY"));
  await guest("document.querySelector('#next').click()"); ok("a link moves the tab, and the field follows", await until(async () => (await titles()).some((t) => t.startsWith("Page next"))), await titles()); await p.locator("#back").click(); ok("Back is the page's own", await until(async () => (await guest("document.querySelector('h1').innerText")) === "home"));
  await guest("document.querySelector('#blank').click()"); ok("a link to a new tab makes one, right after", await until(async () => { const t = await titles(), i = t.findIndex((x) => x.startsWith("Page home")); return t[i + 1]?.startsWith("Page blank"); }), await titles());
  const n0 = (await titles()).length; await key("K", [M], "/blank"); ok("the app's keys work from inside a page", await until(() => p.locator("#palwrap").isVisible())); ok("and what opens sits over the page", await p.evaluate(() => { const r = document.querySelector("[data-palette]").getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width - 20, r.top + 20).closest("[data-palette]"); })); await p.keyboard.press("Escape");
  await key("F", [M], "/blank"); await p.locator("#findbar input").fill("needle"); ok("find in page counts", await until(async () => /of 2/.test(await p.locator("#findbar span").innerText())), await p.locator("#findbar span").innerText().catch(() => "")); await p.keyboard.press("Escape");
  await key("W", [M], "/blank"); ok("closing the tab lets the page go", await until(async () => (await titles()).length === n0 - 1 && !(await guest("1", "/blank")))); 
  await p.locator("[data-row]", { hasText: "Page home" }).click(); await p.evaluate((s) => import("/js/chat-view.js").then((m) => { m; }), S); T.say(chat, "dynamic_tool", `{"toolName":"mcp__t3-code__preview_open","input":{"url":"http://${S}/agent"}}`); await p.locator("[data-row]", { hasText: "Alpha" }).click();
  ok("a page an agent opened is live beside its chat", await until(async () => (await guest("document.querySelector('h1').innerText", "/agent")) === "agent" && (await p.locator(".tv.split webview, .tv.split [data-live]").count())), await titles());
  await p.evaluate(() => import("/js/create.js").then((m) => m.newTab())); await go("http://127.0.0.1:1/"); ok("a page that can't open says so", await until(async () => /Couldn't open/.test(await p.locator("#main").innerText())), await p.locator("#main").innerText());
  await p.evaluate(async (s) => { const m = await import("/js/create.js"); for (let i = 0; i < 16; i++) { m.newTab(); m.navigate(`http://${s}/many${i}`, "field"); await new Promise((r) => setTimeout(r, 60)); } }, S); await wait(500); ok("only so many pages stay loaded, the tabs all stay", (await count()) <= 13 && (await titles()).filter((t) => /many|127/.test(t)).length >= 15, [await count(), (await titles()).length]);
  const evil = await p.evaluate(async () => { const w = document.createElement("webview"); w.setAttribute("webpreferences", "nodeIntegration=yes,contextIsolation=no"); w.setAttribute("preload", "file:///etc/hostname"); w.src = "file:///etc/hostname"; document.body.append(w); await new Promise((r) => setTimeout(r, 500)); let u = ""; try { u = w.getURL(); } catch (e) {} w.remove(); return u; }); ok("nothing can load a file from the computer", !evil.startsWith("file"), evil);
  await wait(500); await app.close(); await boot(); await until(async () => (await titles()).length > 10); ok("quitting and opening again brings the tabs back", (await titles()).some((t) => t.startsWith("Page home")) && (await count()) <= 2, [await titles(), await count()]);
  ok("no errors", !errs.length, errs);
  if (process.env.SHOT) { await p.locator("[data-row]", { hasText: "Alpha" }).click(); await wait(1500); await app.evaluate(async ({ BrowserWindow }, f) => { const { writeFileSync } = process.getBuiltinModule("fs"); writeFileSync(f, (await BrowserWindow.getAllWindows()[0].capturePage()).toPNG()); }, process.env.SHOT); }
} catch (e) { ok("the run", false, e.message.split("\n").slice(0, 3).join(" ")); }
await app?.close().catch(() => {}); site.close(); site.closeAllConnections(); T.close(); fs.rmSync(home, { recursive: true, force: true });
finish("app", res.filter(Boolean).length, res.length, 22);
