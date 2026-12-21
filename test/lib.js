// What every suite shares: where the app is, a browser, and where screenshots go.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { start } from "../server/index.js";

const here = path.dirname(fileURLToPath(import.meta.url));
let helper = null;

// run.js starts one helper and passes its address; a suite run by itself starts its own
export async function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL;
  helper ??= await start({ port: 0 });
  return helper.url + "/";
}

export function outDir(name) {
  const dir = path.join(here, "out", name);
  fs.mkdirSync(dir, { recursive: true });
  return dir + path.sep;
}

// The probes and repros read the screen's internals by bare name (items, asks, S, open(…)), as the single-file prototype allowed.
// The screen keeps those on window.__probe in demo mode; this puts each one back on window before a check can ask for it.
function bareNames() {
  document.addEventListener("DOMContentLoaded", () => {
    const p = window.__probe;
    if (!p) return;
    for (const k of Object.keys(p)) Object.defineProperty(window, k, { configurable: true, get: () => p[k], set: (v) => { p[k] = v; } });
  });
}

export async function launch({ probe = false } = {}) {
  const browser = await chromium.launch();
  if (probe) {
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (o) => { const ctx = await newContext(o); await ctx.addInitScript(bareNames); return ctx; };
  }
  return browser;
}

// a long suite runs in parts, side by side: PART "2/6" keeps every sixth step, starting from the third. A step opens its own page, so it needs no other
const [PART, PARTS] = (process.env.PART || "0/1").split("/").map(Number);
let steps = 0;
export const mine = () => steps++ % PARTS === PART;

// the last line of every suite: the count, and a failing exit code unless every check ran and passed
export function finish(label, passed, total, expected) {
  const short = PARTS === 1 && expected != null && total !== expected; // run.js adds the parts up
  console.log(`${label} ${passed}/${total}${short ? ` (expected ${expected} checks)` : ""}`);
  helper?.server.close();
  process.exitCode = passed === total && !short ? 0 : 1;
}
