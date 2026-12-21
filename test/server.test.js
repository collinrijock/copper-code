import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { start } from "../server/index.js";

let dir, root, server, port;

// http.request sends the path as written; fetch would tidy "/../" away before the server saw it
function get(p, method = "GET") {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: p, method }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, type: res.headers["content-type"], body: Buffer.concat(chunks).toString() }));
    });
    req.on("error", reject);
    req.end();
  });
}

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "copper-code-"));
  root = path.join(dir, "app");
  fs.mkdirSync(path.join(root, "css"), { recursive: true });
  fs.mkdirSync(path.join(root, "js"));
  fs.mkdirSync(path.join(root, "fonts"));
  fs.writeFileSync(path.join(root, "index.html"), "<!doctype html><title>home</title>");
  fs.writeFileSync(path.join(root, "css", "a.css"), "body{}");
  fs.writeFileSync(path.join(root, "js", "a.js"), "export {};");
  fs.writeFileSync(path.join(root, "js", "a.json"), "{}");
  fs.writeFileSync(path.join(root, "fonts", "a.woff2"), "font");
  fs.writeFileSync(path.join(root, "fonts", "LICENSE.txt"), "licence");
  fs.writeFileSync(path.join(root, "a.bin"), "bin");
  fs.writeFileSync(path.join(dir, "secret.txt"), "secret");
  ({ server, port } = await start({ port: 0, root }));
});
after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test("serves the screen at / on 127.0.0.1", async () => {
  assert.equal(server.address().address, "127.0.0.1");
  const r = await get("/");
  assert.equal(r.status, 200);
  assert.equal(r.type, "text/html; charset=utf-8");
  assert.match(r.body, /<title>home<\/title>/);
});

test("content types", async () => {
  const want = {
    "/index.html": "text/html; charset=utf-8",
    "/css/a.css": "text/css; charset=utf-8",
    "/js/a.js": "text/javascript; charset=utf-8",
    "/js/a.json": "application/json; charset=utf-8",
    "/fonts/a.woff2": "font/woff2",
    "/fonts/LICENSE.txt": "text/plain; charset=utf-8",
    "/a.bin": "application/octet-stream",
  };
  for (const [p, type] of Object.entries(want)) {
    const r = await get(p);
    assert.equal(r.status, 200, p);
    assert.equal(r.type, type, p);
  }
  assert.equal((await get("/css/a.css?v=2")).body, "body{}");
});

test("404 for a missing file, and no directory listing", async () => {
  assert.equal((await get("/nope.js")).status, 404);
  for (const p of ["/css", "/css/", "/js/"]) {
    const r = await get(p);
    assert.equal(r.status, 404, p);
    assert.doesNotMatch(r.body, /a\.(css|js)/, p);
  }
});

test("path escape is refused", async () => {
  for (const p of ["/../secret.txt", "/css/../../secret.txt", "/..%2fsecret.txt", "/%2e%2e/secret.txt", "/%2e%2e%2fsecret.txt", "/css/..%5c..%5csecret.txt"]) {
    const r = await get(p);
    assert.ok(r.status === 403 || r.status === 404, `${p} gave ${r.status}`);
    assert.doesNotMatch(r.body, /secret/, p);
  }
  assert.equal((await get("/../secret.txt")).status, 403);
  assert.equal((await get("/%00")).status, 400);
  assert.equal((await get("/%zz")).status, 400);
});

test("GET /api/health", async () => {
  const r = await get("/api/health");
  assert.equal(r.status, 200);
  assert.equal(r.type, "application/json; charset=utf-8");
  assert.deepEqual(JSON.parse(r.body), { ok: true, source: "demo" });
  assert.equal((await get("/api/nope")).status, 404);
});

test("only GET and HEAD", async () => {
  const head = await get("/index.html", "HEAD");
  assert.equal(head.status, 200);
  assert.equal(head.body, "");
  assert.equal((await get("/index.html", "POST")).status, 405);
});
