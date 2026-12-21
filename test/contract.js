// The 59 contract checks: the first-version flows (F, E, A), then the V flows (one item model) and the W flows (asks).
// They use only the page and the three test hooks, never the screen's internals.
import fs from "node:fs";
import path from "node:path";
import { appUrl, outDir, launch, finish } from "./lib.js";
import v2 from "./flows-v2.js";
import v3 from "./flows-v3.js";

const name = "contract";
const out = outDir(name);
const url = await appUrl();
const checks = [];
const shots = [];
const ok = (id, pass, note = "") => checks.push({ id, pass: !!pass, note: String(note).slice(0, 300) });
const browser = await launch();

async function open({ w = 1440, h = 900, scheme = "light", motion = "no-preference" } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, reducedMotion: motion, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(url);
  await page.waitForTimeout(400);
  return { ctx, page, errors };
}
const shot = async (page, file, label) => { await page.screenshot({ path: path.join(out, file) }); shots.push([file, label]); };
const mod = "Control";
const step = async (id, fn) => { try { await fn(); } catch (e) { ok(id, false, "threw: " + e.message); } };
const visible = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);
const currentId = (page) => page.evaluate(() => document.querySelector('[data-row][aria-current="page"]')?.dataset.id ?? null);

{
  const { ctx, page, errors } = await open();
  await step("F1 load", async () => {
    ok("F1 contract: column, rows, pins, spaces", (await page.locator("[data-col]").count()) === 1 && (await page.locator('[data-row][data-kind="thread"]').count()) >= 3 && (await page.locator('[data-row][data-kind="page"][data-parent]').count()) >= 2 && (await page.locator('[data-pin][data-kind="thread"]').count()) >= 1 && (await page.locator("[data-space]").count()) >= 3);
    await shot(page, "01-load-light.png", "First load, light, 1440×900");
  });
  await step("F2 open thread", async () => {
    const row = page.locator('[data-row][data-kind="thread"]').nth(1);
    const id = await row.getAttribute("data-id");
    await row.click(); await page.waitForTimeout(300);
    ok("F2 open thread", (await currentId(page)) === id && (await visible(page, "[data-composer]")), id);
    await shot(page, "02-thread.png", "A thread opened from the column");
  });
  await step("F3 open child page", async () => {
    const row = page.locator('[data-row][data-kind="page"][data-parent]').first();
    const id = await row.getAttribute("data-id");
    await row.click(); await page.waitForTimeout(300);
    ok("F3 open child page", (await currentId(page)) === id, id);
    await shot(page, "03-child-page.png", "A thread's own browser tab opened");
  });
  await step("F4 details", async () => {
    await page.locator('[data-row][data-kind="thread"]').first().click(); await page.waitForTimeout(250);
    await page.locator("[data-thread-title]").first().click(); await page.waitForTimeout(250);
    const t = await page.locator('[data-popover="details"]').innerText().catch(() => "");
    ok("F4 details popover", /Model/.test(t) && /Machine/.test(t) && /Context/.test(t), t.slice(0, 120));
    await shot(page, "04-details.png", "Thread details popover");
    await page.keyboard.press("Escape"); await page.waitForTimeout(200);
    ok("F4 Esc closes details", !(await visible(page, '[data-popover="details"]')));
  });
  await step("F5 usage", async () => {
    await page.locator("[data-usage]").first().click(); await page.waitForTimeout(250);
    const t = await page.locator('[data-popover="usage"]').innerText().catch(() => "");
    ok("F5 usage popover", /5-hour/i.test(t) && /week/i.test(t), t.slice(0, 120));
    await shot(page, "05-usage.png", "Usage and limits popover");
    await page.keyboard.press("Escape"); await page.waitForTimeout(200);
    ok("F5 Esc closes usage", !(await visible(page, '[data-popover="usage"]')));
  });
  await step("F6 palette", async () => {
    const before = await currentId(page);
    await page.keyboard.press(`${mod}+k`); await page.waitForTimeout(250);
    ok("F6 palette opens", await visible(page, "[data-palette]"));
    await page.keyboard.type("webkit"); await page.waitForTimeout(250);
    const n = await page.locator("[data-palette-item]:visible").count();
    ok("F6 palette filters", n >= 2, n + " items");
    await shot(page, "06-palette.png", "⌘K searching “webkit”");
    await page.keyboard.press("Enter"); await page.waitForTimeout(300);
    ok("F6 Enter opens result", !(await visible(page, "[data-palette]")) && (await currentId(page)) !== before);
    await page.keyboard.press(`${mod}+k`); await page.waitForTimeout(200); await page.keyboard.press("Escape"); await page.waitForTimeout(200);
    ok("F6 Esc closes palette", !(await visible(page, "[data-palette]")));
  });
  await step("F7 new tab", async () => {
    const n0 = await page.locator('[data-row][data-kind="page"]').count();
    await page.keyboard.press(`${mod}+t`); await page.waitForTimeout(250);
    const focused = await page.evaluate(() => document.activeElement?.closest("[data-field]") !== null || document.activeElement?.hasAttribute?.("data-field"));
    ok("F7 Ctrl+T adds page row + focuses field", (await page.locator('[data-row][data-kind="page"]').count()) === n0 + 1 && focused);
    await page.keyboard.type("example.com"); await page.keyboard.press("Enter"); await page.waitForTimeout(300);
    const cur = await page.evaluate(() => document.querySelector('[data-row][aria-current="page"]')?.innerText ?? "");
    ok("F7 URL navigates current row", /example\.com/i.test(cur), cur);
    await shot(page, "07-new-tab.png", "New tab navigated to example.com");
    const t0 = await page.locator('[data-row][data-kind="thread"]').count();
    await page.keyboard.press(`${mod}+t`); await page.waitForTimeout(200);
    await page.keyboard.type("why is tab restore slow"); await page.keyboard.press(`${mod}+Enter`); await page.waitForTimeout(400);
    ok("F7 words + Ctrl+Enter start a thread", (await page.locator('[data-row][data-kind="thread"]').count()) === t0 + 1);
    await shot(page, "07b-new-thread.png", "Words + ⌘⏎ started a thread");
  });
  await step("F8 switch space", async () => {
    const bg0 = await page.locator("[data-col]").evaluate((e) => getComputedStyle(e).backgroundImage + getComputedStyle(e).backgroundColor);
    const ids0 = await page.locator("[data-row]:visible").evaluateAll((es) => es.map((e) => e.dataset.id).join());
    await page.locator("[data-space]").nth(1).click(); await page.waitForTimeout(400);
    const bg1 = await page.locator("[data-col]").evaluate((e) => getComputedStyle(e).backgroundImage + getComputedStyle(e).backgroundColor);
    const ids1 = await page.locator("[data-row]:visible").evaluateAll((es) => es.map((e) => e.dataset.id).join());
    ok("F8 space switch recolours + changes rows", bg0 !== bg1 && ids0 !== ids1 && (await page.locator("[data-space]").nth(1).getAttribute("aria-pressed")) === "true");
    await shot(page, "08-space-2.png", "Second Space");
    await page.locator("[data-space]").nth(2).click(); await page.waitForTimeout(400);
    const empty = await page.locator("[data-col]").innerText();
    ok("E4 empty space has empty state + button", (await page.locator("[data-row][data-kind=thread]:visible").count()) === 0 && (await page.locator("[data-col] button:visible").count()) > 0, empty.slice(0, 200));
    await shot(page, "08b-space-empty.png", "Empty third Space");
    await page.locator("[data-space]").nth(0).click(); await page.waitForTimeout(400);
  });
  await step("F9 folder", async () => {
    const f = page.locator("[data-folder]").first();
    const vis0 = await page.locator("[data-row]:visible").count();
    await f.click(); await page.waitForTimeout(300);
    const vis1 = await page.locator("[data-row]:visible").count();
    ok("F9 folder collapses", (await f.getAttribute("aria-expanded")) === "false" && vis1 < vis0, `${vis0}→${vis1}`);
    await shot(page, "09-folder-collapsed.png", "First project folder collapsed");
    await f.click(); await page.waitForTimeout(300);
    ok("F9 folder expands again", (await f.getAttribute("aria-expanded")) === "true");
  });
  await step("F10 composer", async () => {
    await page.locator('[data-row][data-kind="thread"]').first().click(); await page.waitForTimeout(250);
    const n0 = await page.locator("[data-msg]").count();
    await page.locator("[data-composer]").first().click();
    await page.keyboard.type("Also show the machine when it isn't this one"); await page.keyboard.press("Enter"); await page.waitForTimeout(500);
    ok("F10 composer sends", (await page.locator("[data-msg]").count()) > n0);
    await shot(page, "10-sent.png", "Message sent from the composer");
  });
  await step("F11 focus", async () => {
    await page.mouse.click(5, 450);
    await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Tab");
    const style = await page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { tag: e.tagName, outline: s.outlineStyle + " " + s.outlineWidth, shadow: s.boxShadow }; });
    ok("F11 focus visible", style.outline.split(" ")[0] !== "none" || style.shadow !== "none", JSON.stringify(style));
    await shot(page, "11-focus.png", "Keyboard focus after 4× Tab");
  });
  await step("E3 long title", async () => {
    const r = await page.evaluate(() => {
      const row = [...document.querySelectorAll("[data-row]")].find((e) => e.innerText.includes("Make the sidebar remember"));
      const col = document.querySelector("[data-col]");
      if (!row) return null;
      return { row: row.getBoundingClientRect().right, col: col.getBoundingClientRect().right, h: row.getBoundingClientRect().height };
    });
    ok("E3 long title stays in column, one line", r && r.row <= r.col + 0.5 && r.h < 40, JSON.stringify(r));
  });
  await step("close", async () => {
    const n0 = await page.locator("[data-row]").count();
    const row = page.locator('[data-row][data-kind="page"]:not([data-parent])').first();
    await row.hover(); await page.waitForTimeout(150);
    await row.locator("[data-close]").click(); await page.waitForTimeout(300);
    ok("F12 close button closes a row", (await page.locator("[data-row]").count()) === n0 - 1);
    const row2 = page.locator('[data-row][data-kind="page"]:not([data-parent])').first();
    if (await row2.count()) { await row2.click({ button: "middle" }); await page.waitForTimeout(300); }
    ok("F12 middle-click closes", (await page.locator("[data-row]").count()) === n0 - 2);
  });
  ok("E6 no console errors", errors.length === 0, errors.join(" | "));
  // contrast audit
  const contrast = await page.evaluate(() => {
    const lum = (c) => { const m = c.match(/[\d.]+/g)?.map(Number) ?? [0,0,0]; const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const b = getComputedStyle(n).backgroundColor; const a = b.match(/[\d.]+/g); if (a && (a.length < 4 || Number(a[3]) > 0.9)) return b; } return "rgb(255,255,255)"; };
    const bad = [];
    for (const e of document.querySelectorAll("body *")) {
      if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === "hidden") continue;
      const s = getComputedStyle(e); const a = lum(s.color), b = lum(bgOf(e));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5 && parseFloat(s.fontSize) < 18) bad.push(e.textContent.trim().slice(0, 30) + " " + ratio.toFixed(2));
    }
    return bad;
  });
  ok("A1 contrast (text <4.5:1, approx; translucent bgs are estimated)", contrast.length <= 3, contrast.length + ": " + contrast.slice(0, 8).join("; "));
  await ctx.close();

  for (const [file, opts, label] of [
    ["12-dark.png", { scheme: "dark" }, "Dark mode, first load"],
    ["13-narrow.png", { w: 1100, h: 700 }, "Narrow window 1100×700"],
    ["14-1920.png", { w: 1920, h: 1080 }, "1920×1080"],
  ]) {
    const o = await open(opts);
    if (file === "12-dark.png") {
      const bg = await o.page.evaluate(() => { const c = document.querySelector("[data-col]"); return (c ? getComputedStyle(c).backgroundColor + getComputedStyle(c).backgroundImage : "none") + "|"; }).catch(() => "none|");
      const lightCtx = await open(); const bgL = await lightCtx.page.evaluate(() => { const c = document.querySelector("[data-col]"); return c ? getComputedStyle(c).backgroundColor + getComputedStyle(c).backgroundImage : "none"; }); await lightCtx.ctx.close();
      ok("E1 dark mode column differs from light", bg.split("|")[0] !== "none" && bg.split("|")[0] !== bgL, bg.slice(0, 120));
      await o.page.locator('[data-row][data-kind="thread"]').first().click({ timeout: 2000 }).catch(() => {}); await o.page.waitForTimeout(250);
    }
    if (file === "13-narrow.png") {
      const ov = await o.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok("E2 no horizontal overflow at 1100", ov <= 0, ov);
      await o.page.locator('[data-row][data-kind="thread"]').first().click({ timeout: 2000 }).catch(() => {}); await o.page.waitForTimeout(250);
    }
    await shot(o.page, file, label);
    await o.ctx.close();
  }
  await v2({ open, ok, step, shot, mod });
  await v3({ open, ok, step, shot, mod });
  const rm = await open({ motion: "reduce" });
  await rm.page.locator('[data-row][data-kind="thread"]').first().click({ timeout: 2000 }).catch(() => {});
  await rm.page.keyboard.press(`${mod}+k`); await rm.page.waitForTimeout(100);
  const anims = await rm.page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().duration > 0 && a.effect?.getTiming().iterations !== 1 ? true : a.playState === "running" && a.effect?.getTiming().iterations === Infinity).length);
  ok("E5 reduced motion: no looping animations", anims === 0, anims);
  await rm.ctx.close();
}
await browser.close();
const passed = checks.filter((c) => c.pass).length;
fs.writeFileSync(path.join(out, "checks.json"), JSON.stringify({ variant: name, passed, total: checks.length, checks }, null, 2));
fs.writeFileSync(path.join(out, "INDEX.md"), `# Evidence: ${name}\n\nChecks: ${passed}/${checks.length}\n\n| Check | Pass | Note |\n| --- | --- | --- |\n${checks.map((c) => `| ${c.id} | ${c.pass ? "✅" : "❌"} | ${c.note.replace(/\|/g, "/")} |`).join("\n")}\n\n## Screenshots\n${shots.map(([f, l]) => `- ${f}: ${l}`).join("\n")}\n`);
for (const c of checks) if (!c.pass) console.log("  FAIL", c.id, c.note);
finish(name, passed, checks.length, 59);
