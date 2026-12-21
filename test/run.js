// npm test: the helper's unit tests, the 59 contract checks, the seam, audit and T3 checks. npm run test:full adds the two probes (the asks one in both auto-send modes) and the repros.
// One helper on a free port serves every suite. The long probes run in parts, and everything runs side by side, up to JOBS at once. Exits non-zero if any suite fails.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { start } from "../server/index.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const full = process.argv.includes("--full");
const JOBS = Number(process.env.JOBS) || Math.max(2, Math.floor(os.availableParallelism() * 0.75));
/* name, arguments, environment, parts, checks a whole run has */
const suites = [
  ["unit", ["--test", "--test-reporter=dot", "server.test.js", "md.test.js"]],
  ["contract", ["contract.js"]],
  ["seam", ["seam.js"]],
  ["audit", ["audit.js"]],
  ["t3", ["t3.js"]],
  ...(fs.existsSync(path.join(here, "../node_modules/electron/dist")) ? [["app", ["app.js"]]] : []), // the desktop window: npx install-electron first
  ...(full ? [
    ["probe-asks never", ["probe-asks.js"], { AUTOSEND: "never" }, 10, 545],
    ["probe-asks 3s", ["probe-asks.js"], { AUTOSEND: "3s" }, 10, 545],
    ["probe-v2", ["probe-v2.js"], {}, 8, 204],
    ["repro", ["repro.js"]],
  ] : []),
];

const { server, url } = await start({ port: 0, home: null });
const run = (args, env) => new Promise((resolve) => {
  let out = "";
  const p = spawn(process.execPath, args, { cwd: here, env: { ...process.env, ...env, APP_URL: url + "/" } });
  for (const s of [p.stdout, p.stderr]) s.on("data", (d) => (out += d));
  p.on("close", (code) => resolve({ code, out }));
});

const jobs = [], results = new Map();
for (const [name, args, env = {}, parts = 1, total] of suites) {
  results.set(name, { parts: [], total });
  for (let i = 0; i < parts; i++) jobs.push(async () => results.get(name).parts.push(await run(args, parts > 1 ? { ...env, PART: `${i}/${parts}` } : env)));
}
let next = 0;
await Promise.all(Array.from({ length: JOBS }, async () => { while (next < jobs.length) await jobs[next++](); }));
server.close();

const failed = [];
for (const [name, { parts, total }] of results) {
  let bad = parts.some((p) => p.code), sum = "";
  if (parts.length > 1) { // every part checks for console errors once, so that check is counted once
    const n = parts.map((p) => /(\d+)\/(\d+)\s*$/.exec(p.out.trim())).reduce((a, m) => [a[0] + Number(m?.[1] || 0), a[1] + Number(m?.[2] || 0)], [1 - parts.length, 1 - parts.length]);
    bad ||= n[1] !== total; sum = ` ${n[0]}/${n[1]}${n[1] !== total ? ` (expected ${total} checks)` : ""}`;
  }
  if (bad) failed.push(name);
  console.log(`\n── ${name}${sum} ──`);
  for (const p of parts) { const text = parts.length > 1 ? p.out.split("\n").filter((l) => /^FAIL|Error|threw/.test(l)).join("\n") : p.out.trim(); if (text) console.log(text); }
}
console.log(failed.length ? `\nFAILED: ${failed.join(", ")}` : `\nAll ${suites.length} suites passed`);
process.exit(failed.length ? 1 : 0);
