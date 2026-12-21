import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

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

function api(pathname, res) {
  if (pathname === "/api/health") return json(res, 200, { ok: true, source: "demo" });
  json(res, 404, { ok: false, error: "Not found" });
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

export function createServer({ root = APP } = {}) {
  root = path.resolve(root);
  return http.createServer((req, res) => {
    if (!ours(req)) return text(res, 403, "Forbidden");
    if (req.method !== "GET" && req.method !== "HEAD") { res.setHeader("Allow", "GET, HEAD"); return text(res, 405, "Method not allowed"); }
    // the raw path, not a parsed URL: a URL parser would quietly fold "/../" away before the escape check sees it
    const pathname = req.url.split(/[?#]/)[0];
    if (!pathname.startsWith("/")) return text(res, 400, "Bad request");
    if (pathname === "/api" || pathname.startsWith("/api/")) return api(pathname, res);
    file(root, pathname, req, res);
  });
}

export function start({ port = Number(process.env.PORT) || 4317, root } = {}) {
  const server = createServer({ root });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, HOST, () => resolve({ server, port: server.address().port, url: `http://${HOST}:${server.address().port}` }));
  });
}

export async function run() {
  try {
    const { url } = await start();
    console.log(`Copper Code is running at ${url}`);
  } catch (e) {
    console.error(e.code === "EADDRINUSE" ? `Port ${e.port} is in use. Set PORT to another one.` : e.message);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run();
