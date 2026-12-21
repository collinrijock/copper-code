import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Engine } from "./engine.js";
import { readCopper } from "./copper.js";
import { defaultHome, findT3, Home } from "./home.js";
import { beginSignIn, finishSignIn, Says, serverUrl, signOut } from "./mcp.js";

const HOST = "127.0.0.1";
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "app");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

/* only this app's own files run or load, whatever a message or a page title holds */
const SAFE = {
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
/* the helper answers this machine only, and only its own screen: a website that points its domain at 127.0.0.1 is refused, and so is a request another site sends */
function ours(req) {
  const port = req.socket.localPort, hosts = [`127.0.0.1:${port}`, `localhost:${port}`], { host, origin } = req.headers;
  return hosts.includes(host) && (origin === undefined || hosts.some((h) => origin === `http://${h}`)) && (req.headers["sec-fetch-site"] !== "cross-site" || req.headers["sec-fetch-mode"] === "navigate");
}
function send(res, status, type, body) {
  res.writeHead(status, { ...SAFE, "Content-Type": type, "Content-Length": Buffer.byteLength(body), "Cache-Control": "no-cache" });
  res.end(body);
}
const text = (res, status, body) => send(res, status, "text/plain; charset=utf-8", body);
const json = (res, status, body) => send(res, status, "application/json; charset=utf-8", JSON.stringify(body));

const MAX = 32 * 1024 * 1024;
function body(req) {
  return new Promise((resolve, reject) => {
    if (!/^application\/json\b/.test(req.headers["content-type"] || "")) return reject(new Says("Send JSON.", { status: 415 }));
    let n = 0; const parts = [];
    req.on("data", (c) => { n += c.length; if (n > MAX) { reject(new Says("Too large.", { status: 413 })); req.destroy(); } else parts.push(c); });
    req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(parts).toString() || "{}")); } catch (e) { reject(new Says("Send JSON.", { status: 400 })); } });
    req.on("error", reject);
  });
}

/* what the screen asks of the helper. `home` is where it keeps things; without one (the tests) it only serves the demo */
class Api {
  constructor(home) {
    this.home = home ? new Home(home) : null; this.pending = null; this.engine = null; this.windows = new Set();
    this.conn = this.home?.read("connection.json") || null; if (this.conn) this.connect();
  }
  connect() {
    this.engine?.rest();
    this.engine = new Engine({ conn: this.conn, links: this.home.read("links.json") || {}, saveLinks: (l) => this.home.write("links.json", l), emit: (type, data) => this.tell(type, data) });
  }
  tell(type, data, to = this.windows) { for (const w of to) w.res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`); }
  /* the layout belongs to one window at a time: the newest. An older one is told, and its saves are refused, so two windows never write over each other */
  events(req, res, id) {
    res.writeHead(200, { ...SAFE, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store" }); res.write("retry: 1500\n\n");
    const w = { id, res }; this.tell("elsewhere", {}, [...this.windows].filter((x) => x.id !== id)); this.windows.add(w); this.owner = id; this.engine?.run();
    if (this.engine?.away) this.tell("engine", { ok: false, says: this.engine.away }, [w]);
    const beat = setInterval(() => res.write(": \n\n"), 25000);
    res.on("close", () => { clearInterval(beat); this.windows.delete(w); if (!this.windows.size) this.engine?.rest(); });
  }
  async handle(req, res, pathname, query) {
    const { method } = req, at = `${method} ${pathname}`, e = this.engine;
    if (at === "GET /api/health") return json(res, 200, { ok: true, source: e ? "t3" : "demo" });
    if (!this.home) return json(res, 404, { ok: false, error: "Not found" });
    if (at === "GET /api/connect") return json(res, 200, { url: this.conn?.url || this.home.read("config.json")?.t3 || findT3(), connected: !!e });
    if (at === "POST /api/connect") {
      const { url } = await body(req), { url: go, pending } = await beginSignIn(serverUrl(String(url || "")), `http://${req.headers.host}/api/connect/callback`);
      this.pending = pending; return json(res, 200, { go });
    }
    if (at === "GET /api/connect/callback") {
      const p = this.pending; this.pending = null;
      try { const conn = await finishSignIn(p, query); if (this.conn) signOut(this.conn); this.conn = conn; this.home.write("connection.json", conn); this.home.write("config.json", { ...this.home.read("config.json"), t3: conn.url }); // offered again after a sign-out this.connect(); res.writeHead(303, { ...SAFE, Location: "/" }); return res.end(); }
      catch (err) { res.writeHead(303, { ...SAFE, Location: "/?connect=" + encodeURIComponent(err.says || "The sign-in didn't work. Try again.") }); return res.end(); }
    }
    if (at === "POST /api/disconnect") { await body(req); if (this.conn) await signOut(this.conn); this.home.drop("connection.json"); e?.rest(); this.conn = this.engine = null; return json(res, 200, { ok: true }); }
    if (at === "GET /api/copper") return json(res, 200, { count: readCopper()?.count || 0 });
    if (at === "POST /api/copper") { await body(req); const c = readCopper(); if (!c) throw new Says("There are no Copper tabs on this machine."); return json(res, 200, c); }
    if (!e) return json(res, 409, { says: "Not connected to T3 Code." });
    if (at === "GET /api/events") return this.events(req, res, query.get("window") || "");
    if (at === "GET /api/start") return json(res, 200, await e.start());
    if (at === "GET /api/state") return json(res, 200, this.home.read("state.json"));
    if (at === "PUT /api/state") {
      const d = await body(req); if (query.get("window") !== this.owner) return json(res, 409, { says: "" });
      this.home.write("state.json", d); return json(res, 200, { ok: true });
    }
    if (at === "DELETE /api/state") { this.home.drop("state.json"); this.home.drop("links.json"); this.connect(); return json(res, 200, { ok: true }); }
    const m = /^\/api\/(chats|asks)\/([^/]+)(?:\/(send|stop|configure|answer))?$/.exec(pathname);
    if (m) {
      const id = decodeURIComponent(m[2]), act = `${method} ${m[1]} ${m[3] || ""}`.trim();
      if (act === "GET chats") return json(res, 200, await e.read(id));
      if (act === "POST chats send") return json(res, 200, await e.send(id, await body(req)));
      if (act === "POST chats configure") { await e.configure(id, await body(req)); return json(res, 200, { ok: true }); }
      if (act === "POST chats stop") { await body(req); await e.stop(id); return json(res, 200, { ok: true }); }
      if (act === "POST asks answer") { await e.answer(id, String((await body(req)).text || "")); return json(res, 200, { ok: true }); }
    }
    json(res, 404, { ok: false, error: "Not found" });
  }
  close() { this.engine?.rest(); for (const w of this.windows) w.res.end(); }
}

function file(root, pathname, req, res) {
  let rel;
  try { rel = decodeURIComponent(pathname); } catch (e) { return text(res, 400, "Bad request"); }
  if (rel.includes("\0")) return text(res, 400, "Bad request");
  const full = path.join(root, rel === "/" ? "index.html" : rel);
  if (full !== root && !full.startsWith(root + path.sep)) return text(res, 403, "Forbidden");
  fs.stat(full, (err, st) => {
    if (err || !st.isFile()) return text(res, 404, "Not found");
    res.writeHead(200, { ...SAFE, "Content-Type": TYPES[path.extname(full).toLowerCase()] || "application/octet-stream", "Content-Length": st.size, "Cache-Control": "no-cache" });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(full).on("error", () => res.destroy()).pipe(res);
  });
}

/* the page says which source it runs on before any script does */
function page(root, api, res) {
  fs.readFile(path.join(root, "index.html"), "utf8", (err, html) => {
    if (err) return text(res, 404, "Not found");
    send(res, 200, TYPES[".html"], html.replace('<html lang="en">', `<html lang="en" data-source="${api.engine ? "t3" : "demo"}"${api.home ? " data-helper" : ""}>`));
  });
}
export function createServer({ root = APP, home = null } = {}) {
  root = path.resolve(root); const api = new Api(home);
  const server = http.createServer((req, res) => {
    if (!ours(req)) return text(res, 403, "Forbidden");
    const isApi = /^\/api(\/|\?|$)/.test(req.url);
    if (!isApi && req.method !== "GET" && req.method !== "HEAD") { res.setHeader("Allow", "GET, HEAD"); return text(res, 405, "Method not allowed"); }
    // the raw path, not a parsed URL: a URL parser would quietly fold "/../" away before the escape check sees it
    const pathname = req.url.split(/[?#]/)[0];
    if (!pathname.startsWith("/")) return text(res, 400, "Bad request");
    if (isApi) {
      return api.handle(req, res, pathname, new URL(req.url, "http://x").searchParams).catch((e) => {
        if (!e.says) console.error(e);
        if (!res.headersSent) json(res, e.status || (e.away ? 503 : e.signedOut ? 401 : 400), { says: e.says || "Something went wrong in Copper Code's helper.", signedOut: !!e.signedOut }); else res.end();
      });
    }
    if (pathname === "/" || pathname === "/index.html") return page(root, api, res);
    file(root, pathname, req, res);
  });
  server.on("close", () => api.close());
  return server;
}

export function start({ port = Number(process.env.PORT) || 4317, root, home = null } = {}) {
  const server = createServer({ root, home });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, HOST, () => resolve({ server, port: server.address().port, url: `http://${HOST}:${server.address().port}` }));
  });
}

export async function run() {
  try {
    const { url } = await start({ home: defaultHome() });
    console.log(`Copper Code is running at ${url}`);
  } catch (e) {
    console.error(e.code === "EADDRINUSE" ? `Port ${e.port} is in use. Set PORT to another one.` : e.message);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run();
