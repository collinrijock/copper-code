// The desktop window: Copper Code's screen, its helper running inside, and real web pages in its tabs. Pages are guests: sandboxed, with no way into the app.
import { app, BrowserWindow, dialog, ipcMain, Menu, screen, session, shell } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { start } from "../server/index.js";
import { defaultHome, Home } from "../server/home.js";

const here = path.dirname(fileURLToPath(import.meta.url)), MAC = process.platform === "darwin", PAGES = "persist:pages";
const home = new Home(defaultHome());
let win = null, url = "", server = null;

app.setName("Copper Code");
if (process.env.COPPER_CODE_HOME) app.setPath("userData", path.join(process.env.COPPER_CODE_HOME, "app"));
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => show());
/* sites see the browser this is, without the app's own name: some refuse sign-ins from anything they don't know */
app.userAgentFallback = app.userAgentFallback.replace(/ (Electron|Copper[ -]?Code)\/[\d.]+/gi, "");

const web = (u) => /^https?:\/\//i.test(u);
const ours = (u) => { try { return new URL(u).origin === url; } catch (e) { return false; } };
function show() { if (!win) return open(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
const tell = (type, data) => win?.webContents.send("shell", type, data);

/* the helper: one already running on the port is used as it is, so the app and `npm start` can live side by side */
async function helper() {
  const port = Number(process.env.PORT ?? 4317);
  try { ({ server, url } = await start({ port, home: home.dir })); }
  catch (e) {
    if (e.code !== "EADDRINUSE") throw e;
    const at = `http://127.0.0.1:${port}`, ok = await fetch(at + "/api/health").then((r) => r.json()).then((d) => d.ok).catch(() => false);
    if (!ok) throw new Error(`Something else on this computer is using port ${port}. Close it, or start Copper Code with another PORT.`);
    url = at;
  }
}

function open() {
  const saved = home.read("window.json") || {}, area = saved.width && screen.getDisplayMatching(saved).workArea;
  const fits = area && saved.x < area.x + area.width - 80 && saved.x + saved.width > area.x + 80 && saved.y >= area.y - 10 && saved.y < area.y + area.height - 60;
  win = new BrowserWindow({
    width: saved.width || 1360, height: saved.height || 880, ...(fits ? { x: saved.x, y: saved.y } : {}), minWidth: 420, minHeight: 420, show: false, title: "Copper Code",
    ...(MAC ? { titleBarStyle: "hidden", trafficLightPosition: { x: 14, y: 17 } } : { autoHideMenuBar: true }), backgroundColor: "#1b1918",
    webPreferences: { preload: path.join(here, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: true, spellcheck: true },
  });
  if (saved.max) win.maximize();
  win.once("ready-to-show", () => win.show());
  const keep = () => { try { home.write("window.json", { ...win.getNormalBounds(), max: win.isMaximized() }); } catch (e) {} };
  win.on("close", keep); win.on("closed", () => (win = null));
  for (const ev of ["enter-full-screen", "leave-full-screen"]) win.on(ev, () => tell("full", win.isFullScreen()));
  /* the screen itself never leaves the app: a link in it opens as a tab */
  win.webContents.on("will-navigate", (e) => { if (!ours(e.url)) { e.preventDefault(); if (web(e.url)) tell("open", { url: e.url }); } });
  win.webContents.setWindowOpenHandler(({ url: u, disposition }) => { if (web(u)) tell("open", { url: u, back: disposition === "background-tab" }); return { action: "deny" }; });
  win.webContents.on("will-attach-webview", (e, prefs, params) => {
    delete prefs.preload; Object.assign(prefs, { nodeIntegration: false, nodeIntegrationInSubFrames: false, contextIsolation: true, sandbox: true, webSecurity: true, webviewTag: false }); params.partition = PAGES; params.allowpopups = "true";
    if (params.src && params.src !== "about:blank" && !web(params.src)) e.preventDefault();
  });
  win.webContents.on("did-attach-webview", (e, guest) => page(guest));
  win.loadURL(url);
}

const KEYS = "twklj1234567890[]\\d,"; // the app's own keys, while a page has the focus
function page(guest) {
  guest.on("before-input-event", (e, i) => {
    if (i.type !== "keyDown") return;
    const mod = MAC ? i.meta && !i.control : i.control && !i.meta, k = i.key.toLowerCase();
    if ((mod && !i.alt && (KEYS.includes(k) || k === "enter" || k === "f")) || (mod && i.shift && (k === "t" || k === "l")) || (i.alt && i.code === "Space")) { e.preventDefault(); tell("key", { key: i.key, code: i.code, meta: i.meta, ctrl: i.control, shift: i.shift, alt: i.alt, down: true }); }
  });
  guest.on("will-navigate", (e) => { if (!web(e.url)) { e.preventDefault(); outside(e.url); } });
  guest.on("will-frame-navigate", (e) => { if (!e.isMainFrame && !web(e.url) && !/^(about|blob|data):/.test(e.url)) { e.preventDefault(); outside(e.url); } });
  /* a link that wants a new tab gets one; a sign-in window that must report back to its page stays a window */
  guest.setWindowOpenHandler(({ url: u, disposition, features }) => {
    if (disposition === "new-window" && (web(u) || u === "about:blank") && /width|height|popup/.test(features)) return { action: "allow", overrideBrowserWindowOptions: { width: 520, height: 680, parent: win, webPreferences: { partition: PAGES, sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false } } };
    if (web(u)) tell("open", { url: u, from: guest.id, back: disposition === "background-tab" }); else outside(u);
    return { action: "deny" };
  });
  guest.on("did-create-window", (w) => { w.setMenuBarVisibility(false); w.webContents.setWindowOpenHandler(({ url: u }) => { if (web(u)) tell("open", { url: u }); return { action: "deny" }; }); });
  guest.on("context-menu", (e, p) => {
    const l = [], add = (label, click, more) => l.push({ label, click, ...more }), sep = () => l.length && l.at(-1).type !== "separator" && l.push({ type: "separator" });
    if (web(p.linkURL)) { add("Open Link in New Tab", () => tell("open", { url: p.linkURL, from: guest.id, back: true })); l.push({ label: "Copy Link", click: () => tell("copy", p.linkURL) }); }
    if (p.mediaType === "image" && web(p.srcURL)) { sep(); add("Open Image in New Tab", () => tell("open", { url: p.srcURL, from: guest.id })); add("Save Image…", () => guest.downloadURL(p.srcURL)); add("Copy Image", () => guest.copyImageAt(p.x, p.y)); }
    if (p.isEditable) { sep(); for (const s of (p.dictionarySuggestions || []).slice(0, 4)) add(s, () => guest.replaceMisspelling(s)); sep(); l.push({ role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" }); }
    else if (p.selectionText.trim()) { sep(); l.push({ role: "copy" }); add(`Ask About “${p.selectionText.trim().slice(0, 24)}${p.selectionText.trim().length > 24 ? "…" : ""}”`, () => tell("ask", { from: guest.id, text: p.selectionText.trim().slice(0, 4000) })); }
    if (!l.length) { add("Back", () => guest.navigationHistory.goBack(), { enabled: guest.navigationHistory.canGoBack() }); add("Forward", () => guest.navigationHistory.goForward(), { enabled: guest.navigationHistory.canGoForward() }); add("Reload", () => guest.reload()); }
    sep(); add("Inspect", () => guest.inspectElement(p.x, p.y)); Menu.buildFromTemplate(l).popup({ window: win });
  });
}
/* mailto:, zoommtg: and the like: only when you say so */
async function outside(u) {
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u) || /^(javascript|file|data|blob|about|chrome|devtools):/i.test(u)) return;
  const { response } = await dialog.showMessageBox(win, { type: "question", buttons: ["Open", "Cancel"], defaultId: 1, cancelId: 1, message: "Open this in another app?", detail: u.slice(0, 200) });
  if (response === 0) shell.openExternal(u);
}
/* what a page may do without asking, what it must ask for, and nothing else */
const FREE = ["fullscreen", "clipboard-sanitized-write", "pointerLock"], ASK = { media: "use your camera or microphone", geolocation: "know your location", notifications: "send you notifications", "clipboard-read": "read your clipboard" };
const said = new Map();
function permissions() {
  const s = session.fromPartition(PAGES);
  s.setPermissionRequestHandler(async (wc, what, done, d) => {
    if (FREE.includes(what)) return done(true); if (!ASK[what] || !win) return done(false);
    let host; try { host = new URL(d.requestingUrl || wc.getURL()).host; } catch (e) { return done(false); }
    const k = `${host} ${what}`; if (!said.has(k)) said.set(k, dialog.showMessageBox(win, { type: "question", buttons: ["Allow", "Don't Allow"], defaultId: 1, cancelId: 1, message: `${host} wants to ${ASK[what]}` }).then((r) => r.response === 0));
    done(await said.get(k));
  });
  s.setPermissionCheckHandler((wc, what) => FREE.includes(what));
  session.defaultSession.setPermissionRequestHandler((wc, what, done) => done(ours(wc.getURL()) && ["media", "clipboard-sanitized-write", "fullscreen"].includes(what)));
}
/* signing in to T3 Code: its approval page in a window of its own, which closes when T3 sends you back */
ipcMain.handle("signIn", (e, go) => new Promise((done) => {
  if (e.sender !== win?.webContents || !web(go)) return done("");
  const w = new BrowserWindow({ parent: win, width: 560, height: 760, title: "Connect T3 Code", autoHideMenuBar: true, webPreferences: { partition: PAGES, sandbox: true, contextIsolation: true, nodeIntegration: false } });
  let end = null; const back = (ev) => { if (ours(ev.url) && new URL(ev.url).pathname === "/api/connect/callback") { ev.preventDefault(); end = ev.url; w.close(); } };
  w.webContents.on("will-redirect", back); w.webContents.on("will-navigate", back);
  w.webContents.setWindowOpenHandler(({ url: u }) => { if (web(u)) shell.openExternal(u); return { action: "deny" }; });
  w.on("closed", () => done(end || "")); w.loadURL(go).catch(() => {});
}));

function menu() {
  const to = (what) => () => tell("menu", what);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(MAC ? [{ role: "appMenu" }] : []),
    { label: "File", submenu: [{ label: "New Tab", accelerator: "CmdOrCtrl+T", registerAccelerator: false, click: to("newtab") }, { label: "New Chat", accelerator: "CmdOrCtrl+N", click: to("newchat") }, ...(MAC ? [] : [{ role: "quit" }])] },
    { role: "editMenu" },
    { label: "View", submenu: [{ label: "Reload Page", accelerator: "CmdOrCtrl+R", click: to("reload") }, { label: "Find in Page", accelerator: "CmdOrCtrl+F", click: to("find") }, { type: "separator" }, { label: "Zoom In", accelerator: "CmdOrCtrl+=", click: to("in") }, { label: "Zoom Out", accelerator: "CmdOrCtrl+-", click: to("out") }, { label: "Actual Size", accelerator: "CmdOrCtrl+0", click: to("actual") }, { type: "separator" }, { role: "togglefullscreen" }, { label: "Reload Copper Code", accelerator: "CmdOrCtrl+Alt+R", click: () => win?.webContents.reload() }, { role: "toggleDevTools" }] },
    { label: "Window", submenu: [{ role: "minimize" }, { role: "zoom" }, ...(MAC ? [{ type: "separator" }, { role: "front" }] : [])] },
  ]));
}

app.whenReady().then(async () => {
  try { await helper(); } catch (e) { dialog.showErrorBox("Copper Code couldn't start", e.message); app.exit(1); return; }
  permissions(); menu(); open();
  app.on("activate", show);
});
app.on("window-all-closed", () => { if (!MAC) app.quit(); });
app.on("before-quit", () => { server?.close(); server?.closeAllConnections(); });
