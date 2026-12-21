// The one-item-model probe (204 checks and a 10-seed fuzz): nesting, sections, folders and projects, drag, undo, split view, settle and restore.
import { appUrl, outDir, launch, finish, mine as myPart } from "./lib.js";
const URL = await appUrl();
const OUT = outDir("probe-v2");
const res = [];
const ok = (id, pass, note = "") => { res.push({ id, pass: !!pass, note: String(note).slice(0, 200) }); };
const browser = await launch({ probe: true });
const allErrors = [];
async function open(o = {}) {
  const ctx = await browser.newContext({ viewport: { width: o.w || 1440, height: o.h || 900 }, colorScheme: o.scheme || "light", reducedMotion: o.motion || "no-preference" });
  const page = await ctx.newPage(); page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => allErrors.push(e.message));
  page.on("console", (m) => m.type() === "error" && allErrors.push(m.text()));
  await page.goto(URL); await page.waitForTimeout(300);
  return { ctx, page };
}
const FIRST = !process.env.PART || process.env.PART.startsWith("0/");
let shared = true; // the steps up to P53 share one page, so they stay together in the first part
const step = async (id, fn) => { if (!/^FUZZ/.test(id) && !(shared ? FIRST : myPart())) return; try { await fn(); } catch (e) { ok(id, false, "threw " + e.message); } };
const W = (p, ms = 250) => p.waitForTimeout(ms);
const row = (p, id) => p.locator(`[data-row][data-id="${id}"]`);
const attr = (p, id, a) => row(p, id).getAttribute(a).catch(() => null);
const sec = (p, id) => p.evaluate((id) => document.querySelector(`[data-row][data-id="${id}"]`)?.closest("[data-section]")?.dataset.section ?? null, id);
const toastText = (p) => p.locator(".toast .tt").innerText().catch(() => "");
const M = "Control";

let { ctx, page } = await open();

await step("mixed nesting", async () => {
  const r = await page.evaluate(() => {
    const k = (id) => document.querySelector(`[data-row][data-id="${id}"]`)?.dataset.kind;
    const par = (id) => document.querySelector(`[data-row][data-id="${id}"]`)?.dataset.parent;
    return { pageUnderChat: k("p1") === "page" && par("p1") === "t1", chatUnderChat: k("t2b") === "thread" && par("t2b") === "t2", chatUnderPage: k("pac") === "thread" && par("pac") === "pa" };
  });
  ok("P1 page under chat, chat under chat, chat under page", r.pageUnderChat && r.chatUnderChat && r.chatUnderPage, JSON.stringify(r));
  // chat under chat via menu "Ask a follow-up", page under chat via field navigation
  await row(page, "t3").click({ button: "right" }); await W(page);
  await page.getByRole("menuitem", { name: /Ask a follow-up/ }).click(); await W(page);
  const fu = await page.evaluate(() => document.querySelector('[data-row][aria-current="page"]')?.dataset);
  ok("P2 Ask a follow-up nests a new chat under a chat", fu.kind === "thread" && fu.parent === "t3", JSON.stringify(fu));
  await row(page, "t3").click(); await W(page);
  await page.keyboard.press(`${M}+l`); await page.keyboard.type("docs.godotengine.org"); await page.keyboard.press("Enter"); await W(page, 350);
  const pg = await page.evaluate(() => document.querySelector('[data-row][aria-current="page"]')?.dataset);
  ok("P3 navigating from a chat opens a page nested under it", pg.kind === "page" && pg.parent === "t3", JSON.stringify(pg));
  // nest a page under a chat by keyboard in Today and see the same anatomy
  const a = await page.evaluate(() => ["p1", "t2b", "pac"].map((id) => { const e = document.querySelector(`[data-row][data-id="${id}"]`); const s = getComputedStyle(e); return [Math.round(e.getBoundingClientRect().height), s.fontSize, s.paddingLeft].join(); }));
  ok("P4 nested page and nested chat rows share anatomy", new Set(a).size === 1, a.join(" | "));
  await page.locator("[data-folder=f-cc]").scrollIntoViewIfNeeded();
  await page.screenshot({ path: OUT + "extra-mixed-hierarchy.png" });
});

await step("rebind by drag + undo", async () => {
  const before = await page.evaluate(() => document.querySelector('[data-row][data-id="t8"]').getAttribute("aria-label"));
  await row(page, "t8").click(); await W(page);
  await row(page, "t8").dragTo(page.locator('[data-folder="f-cc"]'), { targetPosition: { x: 80, y: 14 } }); await W(page, 400);
  const t = await toastText(page);
  const meta = await page.locator(".hd-sub").innerText();
  ok("P5 drag a chat onto a project folder files it there", (await sec(page, "t8")) === "pinned", await sec(page, "t8"));
  ok("P6 rebind toast says what moved and where it runs now, in one toast", /^(Pinned|Filed) in copper-code.* · Now runs in copper-code on Personal VM$/.test(t), t);
  ok("P7 chat meta line updates to the new project", /copper-code · Personal VM/.test(meta), meta);
  await page.screenshot({ path: OUT + "extra-rebind-toast.png" });
  await page.locator(".toast #undo").click(); await W(page, 300);
  const after = await page.evaluate(() => document.querySelector('[data-row][data-id="t8"]').getAttribute("aria-label"));
  ok("P8 Undo puts it back in Today on its old project", (await sec(page, "t8")) === "today" && /Copper on mbx2/.test(after) && before === after, after);
  // ⌘Z path
  await row(page, "t8").dragTo(page.locator('[data-folder="f-cc"]'), { targetPosition: { x: 80, y: 14 } }); await W(page, 300);
  await row(page, "t8").focus(); await page.keyboard.press(`${M}+z`); await W(page, 300);
  ok("P9 Ctrl+Z undoes a move too", (await sec(page, "t8")) === "today");
});

await step("project chooser", async () => {
  await page.keyboard.press(`${M}+t`); await W(page);
  await page.keyboard.type("why do favicons flash on reload"); await page.keyboard.press(`${M}+Enter`); await W(page, 400);
  const ch = page.locator("[data-chooser]");
  ok("P10 first send in Today shows an inline project chooser", await ch.isVisible());
  const sel = await page.locator('[data-chp][aria-checked="true"]').getAttribute("data-chp");
  ok("P11 Space default is preselected", sel === "f-cc", sel);
  const focused = await page.evaluate(() => document.activeElement?.dataset?.chp);
  ok("P12 focus moves to the selected option", focused === "f-cc", focused);
  await page.screenshot({ path: OUT + "extra-project-chooser.png" });
  await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown"); await W(page, 100);
  const btn = await page.locator("[data-chgo]").innerText();
  ok("P13 arrows change the pick and the button", btn === "Run in Copper", btn);
  await page.keyboard.press("Enter"); await W(page, 300);
  const meta = await page.locator(".hd-sub").innerText();
  const msgs = await page.locator("#convo").innerText();
  ok("P14 Enter binds the chat and the agent starts", !(await ch.count()) && /Copper · mbx2/.test(meta) && /Runs in Copper on mbx2/.test(msgs), meta);
  const cid = await page.evaluate(() => document.querySelector('[data-row][aria-current="page"]').dataset.id);
  await page.locator("[data-composer]").fill("and on mini?"); await page.keyboard.press("Enter"); await W(page, 200);
  ok("P15 second send does not ask again", !(await page.locator("[data-chooser]").count()));
  await page.waitForTimeout(3600);
});

await step("folder popover binding", async () => {
  await page.locator('[data-folder="f-cu"]').hover(); await W(page, 150);
  const fb = await page.locator('[data-folder="f-cu"] .fb').isVisible();
  ok("P16 folder shows its machine quietly on hover", fb);
  await page.locator('[data-folder="f-cu"] [data-folderinfo]').click(); await W(page, 250);
  const pop = page.locator('[data-popover="folder"]');
  ok("P17 ⋯ opens the folder popover with repo and machine", /Repo path/.test(await pop.innerText()) && (await page.locator("#fp-repo").inputValue()) === "~/src/copper", await page.locator("#fp-repo").inputValue());
  await page.screenshot({ path: OUT + "extra-folder-popover.png" });
  await pop.locator('[data-fp-mach="mini"]').click(); await W(page, 250);
  const t = await toastText(page);
  const lab = await page.evaluate(() => document.querySelector('[data-row][data-id="t4"]').getAttribute("aria-label"));
  ok("P18 changing the machine rebinds every chat in it", /chats now run in Copper on mini/.test(t) && /Copper on mini/.test(lab), t);
  await page.locator("#fp-repo").fill("~/src/copper-next"); await page.keyboard.press("Enter"); await W(page, 250);
  const lab2 = await page.evaluate(() => document.querySelector('[data-row][data-id="t5"]').getAttribute("aria-label"));
  ok("P19 editing the repo path applies to its chats", /~\/src\/copper-next/.test(await page.locator(".pop").innerText()) && /Copper on mini/.test(lab2), lab2);
  await page.keyboard.press("Escape"); await W(page);
  ok("P20 Esc closes it and returns focus to the folder", !(await pop.count()) && (await page.evaluate(() => document.activeElement?.dataset?.folder)) === "f-cu");
  // keyboard path: Shift+F10 on folder → Project settings…
  await page.keyboard.press("Shift+F10"); await W(page);
  const items = await page.locator('[role="menu"] [role="menuitem"]').allInnerTexts();
  ok("P21 folder context menu has project actions", items.some((x) => /Project settings/.test(x)) && items.some((x) => /New sub-folder/.test(x)), items.join("|"));
  await page.keyboard.press("Escape");
});

await step("drag targets", async () => {
  // reorder: drag Are.na above Hacker News (top zone)
  await row(page, "par").dragTo(row(page, "phn"), { targetPosition: { x: 60, y: 3 } }); await W(page, 300);
  const order = await page.evaluate(() => [...document.querySelectorAll('[data-section="today"] [data-row]:not([data-parent])')].map((e) => e.dataset.id));
  ok("P22 drop on a row's top edge reorders", order.indexOf("par") < order.indexOf("phn"), order.join());
  // unpin: drag a pinned page onto New Tab row
  await row(page, "pci").dragTo(page.locator("[data-newtab]")); await W(page, 300);
  ok("P23 drop on New Tab unpins to Today", (await sec(page, "pci")) === "today", await toastText(page));
  // pin into pinned area by dropping onto a folder bottom edge
  await row(page, "pci").dragTo(page.locator('[data-folder="f-site"]'), { targetPosition: { x: 60, y: 27 } }); await W(page, 300);
  ok("P24 drop below a folder pins it as a sibling", (await sec(page, "pci")) === "pinned" && !(await attr(page, "pci", "data-parent")), await toastText(page));
  // favourites
  await row(page, "phn").dragTo(page.locator("#favs [data-pin]").first()); await W(page, 300);
  ok("P25 drop on Favourites adds it to the grid", (await page.locator('#favs [data-pin][data-id="phn"]').count()) === 1);
  // space chip
  await row(page, "par").dragTo(page.locator('[data-space="hb"]')); await W(page, 300);
  const gone = await row(page, "par").count();
  await page.locator('[data-space="hb"]').click(); await W(page, 300);
  ok("P26 drop on a Space chip moves it to that Space", gone === 0 && (await sec(page, "par")) === "today");
  ok("P27 Favourites are shared across Spaces", (await page.locator('#favs [data-pin][data-id="phn"]').count()) === 1);
  await page.locator('[data-space="cc"]').click(); await W(page, 300);
  // mid-drag screenshot with hint
  await page.evaluate(() => (document.querySelector("#scroll").scrollTop = 0)); await W(page, 100);
  const b1 = await row(page, "t2").boundingBox(), b2 = await page.locator('[data-folder="f-t3"]').boundingBox();
  await page.mouse.move(b1.x + 40, b1.y + 15); await page.mouse.down(); await page.mouse.move(b2.x + 60, b2.y + 14, { steps: 6 }); await W(page, 100);
  const hint = await page.locator("#ghost .gh").innerText();
  ok("P28 drag ghost says what the drop will do", /File in t3code fork · runs in t3code fork/.test(hint), hint);
  await page.screenshot({ path: OUT + "extra-drag-hint.png" });
  await page.keyboard.press("Escape"); await page.mouse.up(); await W(page, 200);
  ok("P29 Esc cancels a drag", (await attr(page, "t2", "data-parent")) === null && (await page.evaluate(() => document.querySelector('[data-row][data-id="t2"]').closest(".fgroup").id)) === "fg-f-cc");
});

await step("keyboard moves", async () => {
  await row(page, "t8").click(); await W(page);
  const ord = () => page.evaluate(() => [...document.querySelectorAll('[data-section="today"] [data-row]:not([data-parent])')].map((e) => e.dataset.id));
  const o0 = await ord();
  await page.keyboard.press(`Alt+${M}+ArrowDown`); await W(page);
  const o1 = await ord();
  await page.keyboard.press(`Alt+${M}+ArrowUp`); await W(page);
  const o2 = await ord();
  ok("P30 ⌥⌘↓ / ⌥⌘↑ reorder and reverse", o1.indexOf("t8") === o0.indexOf("t8") + 1 && o2.join() === o0.join(), [o0, o1, o2].map((x) => x.join()).join(" / "));
  await page.keyboard.press(`${M}+d`); await W(page);
  const g31 = await page.evaluate(() => document.querySelector('[data-row][data-id="t8"]').closest(".fgroup")?.id);
  ok("P31 ⌘D pins (lands in Pinned, in its project's folder)", (await sec(page, "t8")) === "pinned" && g31 === "fg-f-cu", g31);
  await page.keyboard.press(`Alt+${M}+ArrowLeft`); await W(page);
  await page.keyboard.press(`Alt+${M}+ArrowDown`); await W(page);
  await page.keyboard.press(`Alt+${M}+ArrowRight`); await W(page, 300);
  const inF = await page.evaluate(() => document.querySelector('[data-row][data-id="t8"]').closest("[data-folder], .fgroup")?.id);
  ok("P32 ⌥⌘→ under a folder files it (and rebinds)", inF === "fg-f-site" && /collinrijock\.com/.test(await toastText(page)), inF + " " + (await toastText(page)));
  await page.keyboard.press(`Alt+${M}+ArrowLeft`); await W(page, 300);
  ok("P33 ⌥⌘← moves it back out of the folder", (await page.evaluate(() => document.querySelector('[data-row][data-id="t8"]').closest(".fgroup"))) === null);
  await page.keyboard.press(`${M}+d`); await W(page);
  ok("P34 ⌘D again returns it to Today", (await sec(page, "t8")) === "today");
  // Move to project via menu with keyboard
  await page.keyboard.press("Shift+F10"); await W(page);
  const menu = await page.locator('[role="menu"] [role="menuitem"]').allInnerTexts();
  const need = ["Pin", "Add to Favourites", "New folder", "Move to project", "Move to Space", "Settle", "Close", "Copy link"];
  ok("P35 context menu has every BRIEF item + Move to project", need.every((n) => menu.some((m) => m.startsWith(n))), menu.join("|"));
  await page.screenshot({ path: OUT + "extra-context-menu.png" });
  await page.getByRole("menuitem", { name: /Move to project/ }).focus(); await page.keyboard.press("ArrowRight"); await W(page);
  await page.getByRole("menuitem", { name: /hullabaloo/ }).click(); await W(page, 400);
  ok("P36 Move to project › files into another Space's project and follows", (await page.locator('[data-space="hb"]').getAttribute("aria-pressed")) === "true" && (await sec(page, "t8")) === "pinned", await toastText(page));
  await page.keyboard.press(`${M}+1`); await W(page, 300);
});

await step("settle setting + subtree settle + restore", async () => {
  await row(page, "t1").click(); await W(page);
  await page.locator("#setbtn").click(); await W(page);
  const labels = await page.locator('[data-popover="settings"] [data-settle]').allInnerTexts();
  ok("P37 Settings offers 12 hours, 24 hours, 7 days, Never", labels.join() === "12 hours,24 hours,7 days,Never", labels.join());
  await page.locator('[data-settle="7d"]').click(); await W(page);
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.__clock.advance(25 * 3600e3)); await W(page, 300);
  ok("P38 at 7 days nothing settles after 25 h", (await sec(page, "pa")) === "today");
  await row(page, "pa").hover(); await W(page, 200);
  ok("P39 no 'settles soon' when far from settling", !(await row(page, "pa").locator(".soon").isVisible()));
  await page.locator("#setbtn").click(); await W(page); await page.locator('[data-settle="24h"]').click(); await W(page, 300); await page.keyboard.press("Escape");
  ok("P40 switching back to 24 h settles the idle parent with its child", (await sec(page, "pa")) === null && (await sec(page, "pac")) === null);
  await page.locator("[data-library]").click(); await W(page);
  const lib = page.locator('[data-popover="library"]');
  const depth = await lib.locator('[data-settled-id="pac"]').evaluate((e) => getComputedStyle(e).getPropertyValue("--d").trim());
  ok("P41 Library shows the child nested under its parent", depth === "1", depth);
  await page.locator("#libq").fill("arc"); await W(page);
  const n = await lib.locator("[data-settled-id]").count();
  ok("P42 Library search filters", n >= 1 && n < 5, n);
  await page.locator("#libq").fill(""); await W(page);
  await page.screenshot({ path: OUT + "extra-library.png" });
  await lib.locator('[data-settled-id="pa"] [data-restore]').click(); await W(page, 300);
  ok("P43 Restore brings the parent and its child back to Today", (await sec(page, "pa")) === "today" && (await attr(page, "pac", "data-parent")) === "pa");
  await page.keyboard.press("Escape");
  // settles soon in the last hour
  await page.evaluate(() => window.__clock.advance(23.5 * 3600e3)); await W(page, 200);
  await row(page, "pa").hover(); await W(page, 200);
  ok("P44 quiet 'settles soon' on hover in the last hour", await row(page, "pa").locator(".soon").isVisible());
  await row(page, "t1").hover(); await W(page, 100);
  ok("P45 pinned rows never say settles soon", !(await row(page, "t1").locator(".soon").count()));
  // Never
  await page.locator("#setbtn").click(); await W(page); await page.locator('[data-settle="never"]').click(); await W(page); await page.keyboard.press("Escape");
  await page.evaluate(() => window.__clock.advance(30 * 24 * 3600e3)); await W(page, 200);
  ok("P46 Never keeps Today items", (await sec(page, "pa")) === "today");
  // manual Settle from menu + Undo
  await row(page, "pa").click({ button: "right" }); await W(page);
  await page.getByRole("menuitem", { name: /^Settle/ }).click(); await W(page, 300);
  const t = await toastText(page);
  ok("P47 Settle from the menu takes children along", (await sec(page, "pac")) === null && /and 1 item under it/.test(t), t);
  await page.locator(".toast #undo").click(); await W(page, 300);
  ok("P48 Undo brings it back", (await sec(page, "pa")) === "today" && (await sec(page, "pac")) === "today");
});

await step("back to pinned page", async () => {
  await page.locator('[data-folder="f-cc"]').scrollIntoViewIfNeeded();
  await row(page, "pt3r").click(); await W(page, 300);
  const chip = page.locator(".pinchip");
  ok("P49 navigated-away pinned page offers Back to pinned page", await chip.isVisible());
  await page.screenshot({ path: OUT + "extra-back-to-pinned.png" });
  await chip.click(); await W(page, 300);
  const title = await row(page, "pt3r").innerText();
  ok("P50 Back to pinned page restores the pinned URL", /Releases · pingdotgg\/t3code/.test(title) && !(await chip.count()), title);
  await page.keyboard.press(`${M}+l`); await page.keyboard.type("github.com/pingdotgg/t3code/issues"); await page.keyboard.press("Enter"); await W(page, 300);
  ok("P51 navigating it again re-offers the way back", await page.locator(".pinchip").isVisible());
  await row(page, "pt3r").click({ button: "right" }); await W(page);
  await page.getByRole("menuitem", { name: /Back to pinned page/ }).click(); await W(page, 300);
  ok("P52 …also from the context menu", !(await page.locator(".pinchip").count()));
});

if (FIRST) ok("P53 no console errors (main session)", allErrors.length === 0, allErrors.join(" | "));
await ctx.close(); shared = false;

// dark, narrow, reduced motion
await step("dark", async () => {
  const o = await open({ scheme: "dark" });
  await o.page.locator('[data-row][data-id="t4"]').click(); await W(o.page);
  await o.page.locator('[data-row][data-id="pa"]').hover(); await W(o.page, 700);
  const bg = await o.page.evaluate(() => getComputedStyle(document.querySelector("[data-col]")).backgroundColor);
  ok("P54 dark mode column is dark", /rgb\((\d+)/.exec(bg)[1] < 80, bg);
  await o.page.screenshot({ path: OUT + "extra-dark.png" });
  await o.page.locator('[data-folder="f-cc"] [data-folderinfo]').click({ force: true }); await W(o.page);
  await o.page.screenshot({ path: OUT + "extra-dark-folder-popover.png" });
  await o.ctx.close();
});
await step("narrow", async () => {
  const o = await open({ w: 390, h: 844 });
  const ov = await o.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok("P55 narrow: no horizontal overflow", ov <= 0, ov);
  await o.page.locator("#sidetog2").click(); await W(o.page, 400);
  ok("P56 narrow: sidebar opens as an overlay with all three sections", await o.page.locator('[data-section="today"] [data-row]').first().isVisible());
  await o.page.screenshot({ path: OUT + "extra-narrow.png" });
  await o.page.locator('[data-row][data-id="phn"]').click(); await W(o.page, 400);
  await o.page.keyboard.press(`${M}+l`); await o.page.keyboard.type("what is on the front page"); await o.page.keyboard.press(`${M}+Enter`); await W(o.page, 400);
  const w = await o.page.locator("[data-chooser]").boundingBox();
  ok("P57 narrow: chooser fits", w && w.x >= 0 && w.x + w.width <= 390, JSON.stringify(w));
  await o.page.screenshot({ path: OUT + "extra-narrow-chooser.png" });
  await o.ctx.close();
});
await step("reduced motion", async () => {
  const o = await open({ motion: "reduce" });
  await o.page.locator('[data-row][data-id="t8"]').dragTo(o.page.locator('[data-folder="f-cc"]')); await W(o.page, 200);
  const anims = await o.page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
  ok("P58 reduced motion: no running animations after a drag", anims === 0, anims);
  await o.ctx.close();
});

/* ===================== V2C2 round-2 checks ===================== */
const colShot = (p, name, h = 900) => p.screenshot({ path: OUT + name, clip: { x: 0, y: 0, width: 520, height: h } });
const cur = (p) => p.evaluate(() => document.querySelector('[data-row][aria-current="page"], [data-pin][aria-current="page"]')?.dataset.id ?? null);
const setSettle = async (p, k) => { await p.locator("#setbtn").click(); await W(p, 150); await p.locator(`[data-settle="${k}"]`).click(); await W(p, 150); await p.keyboard.press("Escape"); await W(p, 150); };
const focusRow = (p, id) => p.evaluate((id) => { const r = document.querySelector(`[data-row][data-id="${id}"]`); document.querySelectorAll("[data-nav]").forEach((x) => (x.tabIndex = -1)); r.tabIndex = 0; r.focus(); }, id);
const CONTRAST = () => {
  const parse = (c) => { let m = /rgba?\(([^)]+)\)/.exec(c); if (m) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; } m = /color\(srgb ([^)]+)\)/.exec(c); if (m) { const v = m[1].split(/[ /]+/).filter(Boolean).map(Number); return [v[0] * 255, v[1] * 255, v[2] * 255, v[3] ?? 1]; } return [0, 0, 0, 0]; };
  const over = (top, bot) => { const a = top[3] + bot[3] * (1 - top[3]); if (!a) return [0, 0, 0, 0]; return [0, 1, 2].map((i) => (top[i] * top[3] + bot[i] * bot[3] * (1 - top[3])) / a).concat(a); };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const dark = document.documentElement.dataset.theme === "dark", col = document.querySelector("[data-col]"), cr = col.getBoundingClientRect();
  const bgAt = (el) => {
    const chain = []; for (let e = el; e; e = e.parentElement) chain.push(e);
    let bg = [255, 255, 255, 1];
    for (const e of chain.reverse()) {
      const cs = getComputedStyle(e); bg = over(parse(cs.backgroundColor), bg);
      if (e === col) { const t = (el.getBoundingClientRect().top + 6 - cr.top) / cr.height; bg = over(dark ? (t < 0 ? [255,255,255,.025] : [0, 0, 0, 0.12 * t]) : [255, 255, 255, t > 0.3 ? (0.26 * (t - 0.3)) / 0.7 : 0], bg); }
    }
    return bg;
  };
  const out = [];
  const els = [...document.querySelectorAll("[data-col] *, .chat-hd *, .toast *, .splitbar *, .pinchip *")];
  for (const el of els) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden") continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
    if (op < 0.05) continue;
    const bg = bgAt(el), fg = parse(cs.color), fgA = [fg[0], fg[1], fg[2], fg[3] * op], c = over(fgA, bg);
    const L1 = lum(c), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    out.push({ t: el.textContent.trim().slice(0, 40), cls: el.className?.baseVal ?? el.className, ratio: +ratio.toFixed(2), size: parseFloat(cs.fontSize) });
  }
  return out;
};

await step("B1 lifecycle caption + Clear", async () => {
  const o = await open(); const p = o.page;
  const cap = p.locator('#tcap');
  const t1 = await cap.innerText();
  const vis = await cap.isVisible();
  const desc = await p.evaluate(() => { const t = document.querySelector('[data-section="today"] [role="tree"]'); const c = document.getElementById("tcap"); return t?.getAttribute("aria-describedby") === "tcap" && c && !c.closest("#scroll") && c.nextElementSibling?.matches(".foot"); });
  ok("B1a visible caption pinned above the footer", vis && t1 === "Today settles into the Library after 24 hours idle. Pin to keep.", t1);
  ok("B1b caption is the Today tree's description, outside the scroll area", desc);
  const last = await p.evaluate(() => { const s = document.getElementById("scroll"); s.scrollTop = s.scrollHeight; const r = [...document.querySelectorAll('[data-section="today"] [data-row]')].pop().getBoundingClientRect(); const ok = document.querySelector(".tcap").getBoundingClientRect().top >= Math.min(r.bottom, s.getBoundingClientRect().bottom) - 0.5; s.scrollTop = 0; return ok; });
  ok("B1c caption sits below the last Today row (and the list)", last);
  await p.locator('[data-section="today"]').scrollIntoViewIfNeeded(); await colShot(p, "extra-caption-light.png");
  await setSettle(p, "12h");
  ok("B1d caption follows Settings (12 hours)", /after 12 hours idle/.test(await cap.innerText()), await cap.innerText());
  await setSettle(p, "never");
  const tn = await cap.innerText();
  ok("B1e Never says Today keeps everything", tn === "Today keeps everything until you close it.", tn);
  await colShot(p, "extra-caption-never.png");
  await setSettle(p, "24h");
  // Clear by mouse, then Undo
  const before = await p.evaluate(() => [...document.querySelectorAll('[data-section="today"] [data-row]')].map((e) => e.dataset.id).join());
  const clr = p.locator(".divider [data-clear]");
  ok("B1f Today divider has a visible Clear button", await clr.isVisible());
  await clr.click(); await W(p, 300);
  const after = await p.locator('[data-section="today"] [data-row]').count();
  const tt = await toastText(p);
  ok("B1g Clear settles all of Today with an Undo toast", after === 0 && /Cleared Today · \d+ items in Library/.test(tt) && (await p.locator(".toast #undo").isVisible()), `${after} ${tt}`);
  await p.screenshot({ path: OUT + "extra-clear-undo.png" });
  await p.locator(".toast #undo").click(); await W(p, 300);
  const back = await p.evaluate(() => [...document.querySelectorAll('[data-section="today"] [data-row]')].map((e) => e.dataset.id).join());
  ok("B1h Undo brings Today back exactly", back === before, back);
  // keyboard: focus Clear, Enter, then Ctrl+Z
  await p.evaluate(() => { document.querySelectorAll("[data-nav]").forEach((x) => (x.tabIndex = -1)); const c = document.querySelector("[data-clear]"); c.tabIndex = 0; c.focus(); });
  await p.keyboard.press("Enter"); await W(p, 300);
  const kc = await p.locator('[data-section="today"] [data-row]').count();
  const fnt = await p.evaluate(() => document.activeElement?.matches("[data-newtab]"));
  await p.keyboard.press(`${M}+z`); await W(p, 300);
  const kb2 = await p.locator('[data-section="today"] [data-row]').count();
  ok("B1i Clear works from the keyboard, focus lands on New Tab, Ctrl+Z undoes", kc === 0 && fnt && kb2 > 0, `${kc} ${fnt} ${kb2}`);
  await o.ctx.close();
  for (const scheme of ["light", "dark"]) {
    const q = await open({ scheme }); const pp = q.page;
    if (scheme === "dark") { await pp.locator('[data-section="today"]').scrollIntoViewIfNeeded(); await colShot(pp, "extra-caption-dark.png"); }
    const r = await pp.evaluate(CONTRAST);
    const capR = r.find((x) => x.cls === "tcap"), bad = r.filter((x) => x.ratio < 4.5);
    ok(`B1j ${scheme}: caption contrast ≥4.5 (blended)`, capR && capR.ratio >= 4.5, JSON.stringify(capR));
    ok(`B1k ${scheme}: every visible text in column/header ≥4.5 (blended)`, !bad.length, bad.slice(0, 6).map((x) => `${x.t}:${x.ratio}`).join(" | ") + ` (n=${r.length}, min=${Math.min(...r.map((x) => x.ratio))})`);
    await setSettle(pp, "never");
    const r2 = (await pp.evaluate(CONTRAST)).find((x) => x.cls === "tcap");
    ok(`B1l ${scheme}: Never caption contrast ≥4.5`, r2 && r2.ratio >= 4.5, JSON.stringify(r2));
    await q.ctx.close();
  }
});

await step("B2 per-operation close/settle history", async () => {
  const o = await open(); const p = o.page;
  await focusRow(p, "p1"); await p.keyboard.press("Delete"); await W(p, 250);
  await focusRow(p, "t1"); await p.keyboard.press("Delete"); await W(p, 250);
  const gone = (await row(p, "t1").count()) + (await row(p, "p1").count()) + (await row(p, "p2").count());
  await p.keyboard.press(`${M}+Shift+t`); await W(p, 300);
  const a = { t1: await row(p, "t1").count(), p1: await row(p, "p1").count(), p2: await row(p, "p2").count() };
  ok("B2a first Ctrl+Shift+T restores t1 (and what that close took) but not p1", gone === 0 && a.t1 === 1 && a.p2 === 1 && a.p1 === 0, JSON.stringify(a));
  await p.keyboard.press(`${M}+Shift+t`); await W(p, 300);
  ok("B2b second Ctrl+Shift+T restores p1 under t1", (await row(p, "p1").count()) === 1 && (await attr(p, "p1", "data-parent")) === "t1");
  const n0 = await p.locator("[data-row]").count();
  await p.keyboard.press(`${M}+Shift+t`); await W(p, 300);
  ok("B2c third Ctrl+Shift+T has nothing left to do", (await p.locator("[data-row]").count()) === n0);
  // settled: settle p1, then t1, restore t1 → p1 stays settled; restore p1 → under t1
  for (const id of ["pac", "pa"]) { await row(p, id).click({ button: "right" }); await W(p, 150); await p.getByRole("menuitem", { name: /^Settle/ }).click(); await W(p, 250); }
  await p.locator("[data-library]").click(); await W(p, 250);
  const lib = p.locator('[data-popover="library"]');
  const d = await lib.locator('[data-settled-id="pac"]').evaluate((e) => getComputedStyle(e).getPropertyValue("--d").trim());
  ok("B2d Library lists pac as its own settle, not nested under pa", d === "0", d);
  await lib.locator('[data-settled-id="pa"] [data-restore]').click(); await W(p, 300);
  ok("B2e Restore pa brings back pa only", (await row(p, "pa").count()) === 1 && (await row(p, "pac").count()) === 0 && (await lib.locator('[data-settled-id="pac"]').count()) === 1, await toastText(p));
  await lib.locator('[data-settled-id="pac"] [data-restore]').click(); await W(p, 300);
  ok("B2f Restore pac puts it back under pa", (await attr(p, "pac", "data-parent")) === "pa", await toastText(p));
  await p.keyboard.press("Escape");
  await o.ctx.close();
});

await step("B3 reconcile projects on reopen", async () => {
  const o = await open(); const p = o.page;
  await focusRow(p, "t2b"); await p.keyboard.press("Delete"); await W(p, 250);
  await row(p, "t2").dragTo(row(p, "t4"), { targetPosition: { x: 60, y: 15 } }); await W(p, 400);
  const par = await attr(p, "t2", "data-parent");
  await p.keyboard.press(`${M}+Shift+t`); await W(p, 400);
  const lab = await row(p, "t2b").getAttribute("aria-label");
  const tt = await toastText(p);
  ok("B3a reopened t2b sits under t2 and runs in t2's new project", par === "t4" && (await attr(p, "t2b", "data-parent")) === "t2" && /Copper on mbx2/.test(lab), lab);
  ok("B3b the toast says the project changed", /Reopened .* · Now runs in Copper on mbx2/.test(tt), tt);
  await o.ctx.close();
});

await step("B4 favourites keep the tree", async () => {
  const o = await open(); const p = o.page;
  await row(p, "t1").click({ button: "right" }); await W(p, 150);
  await p.getByRole("menuitem", { name: /Add to Favourites/ }).click(); await W(p, 300);
  ok("B4a t1 is a Favourite tile", (await p.locator('#favs [data-pin][data-id="t1"]').count()) === 1);
  await p.locator('#favs [data-pin][data-id="t1"]').click(); await W(p, 300);
  const kids = await p.evaluate(() => [...document.querySelectorAll('.favkids [data-row]')].map((e) => `${e.dataset.id}<${e.dataset.parent}`).join());
  ok("B4b its children stay attached and show while it's open", kids === "p1<t1,p2<t1", kids);
  ok("B4c children sit under the favourite, and the favorites section stays unique", (await p.evaluate(() => !!document.querySelector('.favkids [data-row][data-id="p1"]') && document.querySelectorAll('[data-section="favorites"]').length === 1)));
  await p.locator('#favs [data-pin][data-id="t1"]').hover(); await W(p, 800);
  const hc = await p.locator("#hc").innerText();
  ok("B4d its hover card lists the children", /Inside/.test(hc) && /collinrijock\/copper-code/.test(hc) && /localhost:5733/.test(hc), hc.replace(/\n/g, " / "));
  await p.screenshot({ path: OUT + "extra-fav-children.png", clip: { x: 0, y: 0, width: 560, height: 520 } });
  await p.mouse.move(900, 500); await W(p, 200);
  await p.locator('#favs [data-pin][data-id="t1"]').click({ button: "right" }); await W(p, 150);
  await p.getByRole("menuitem", { name: /Remove from Favourites/ }).click(); await W(p, 300);
  const where = await p.evaluate(() => { const r = document.querySelector('[data-row][data-id="t1"]'); const s = [...r.closest(".fgroup").children].map((u) => u.querySelector("[data-row],[data-folder]")); return { g: r.closest(".fgroup")?.id, i: s.findIndex((x) => x?.dataset.id === "t1") }; });
  ok("B4e unfavouriting returns it to its folder spot with children", where.g === "fg-f-cc" && where.i === 0 && (await attr(p, "p1", "data-parent")) === "t1" && (await attr(p, "p2", "data-parent")) === "t1", JSON.stringify(where) + " " + (await toastText(p)));
  // favourite a child: p1 → fav → unfav returns under t1
  await row(p, "p1").click({ button: "right" }); await W(p, 150);
  await p.getByRole("menuitem", { name: /Add to Favourites/ }).click(); await W(p, 300);
  await p.locator('#favs [data-pin][data-id="p1"]').click({ button: "right" }); await W(p, 150);
  await p.getByRole("menuitem", { name: /Remove from Favourites/ }).click(); await W(p, 300);
  ok("B4f a favourited child goes back under its parent", (await attr(p, "p1", "data-parent")) === "t1", await toastText(p));
  // ⌘D on a Favourite → Pinned
  await p.locator('#favs [data-pin][data-id="px"]').focus(); await p.keyboard.press(`${M}+d`); await W(p, 300);
  ok("B4g Ctrl+D on a Favourite moves it to Pinned, not Today", (await sec(p, "px")) === "pinned", (await sec(p, "px")) + " " + (await toastText(p)));
  await o.ctx.close();
});

await step("B5 empty-Space buttons", async () => {
  const o = await open(); const p = o.page;
  await p.locator('[data-space="st"]').click(); await W(p, 300);
  const b = await p.evaluate(() => [...document.querySelectorAll(".empty .btn")].map((e) => { const r = e.getBoundingClientRect(), k = e.querySelector("kbd")?.getBoundingClientRect(); return { h: Math.round(r.height), dir: getComputedStyle(e).flexDirection, fit: !k || (k.right <= r.right && k.top >= r.top && k.bottom <= r.bottom) }; }));
  ok("B5 empty-state buttons are one line each and Ctrl+T fits", b.length === 3 && b.every((x) => x.h === 30 && x.dir === "row" && x.fit), JSON.stringify(b));
  await colShot(p, "extra-empty-space.png", 560);
  await o.ctx.close();
});

await step("B6 narrow crumbs", async () => {
  const o = await open({ w: 390, h: 844 }); const p = o.page;
  await p.evaluate(() => document.querySelector('[data-row][data-id="t2b"]').click()); await W(p, 400);
  const r = await p.evaluate(() => { const c = document.querySelector(".crumbs .crumb").getBoundingClientRect(), f = document.querySelector("#floatbar").getBoundingClientRect(), t = document.querySelector("[data-thread-title]").getBoundingClientRect(); const ov = (a) => !(a.right <= f.left || a.left >= f.right || a.bottom <= f.top || a.top >= f.bottom); return { crumb: ov(c), title: ov(t) }; });
  ok("B6 at 390px the crumb and title clear the floating window pill", !r.crumb && !r.title, JSON.stringify(r));
  await p.screenshot({ path: OUT + "extra-narrow-crumbs.png", clip: { x: 0, y: 0, width: 390, height: 300 } });
  await o.ctx.close();
});

await step("B7 Undo right after a drop", async () => {
  const o = await open(); const p = o.page;
  const s = await row(p, "t8").boundingBox(), f = await p.locator('[data-folder="f-cc"]').boundingBox();
  await p.mouse.move(s.x + 40, s.y + 15); await p.mouse.down(); await p.mouse.move(f.x + 80, f.y + 14, { steps: 6 }); await p.mouse.up();
  const u = await p.locator(".toast #undo").boundingBox();
  await p.mouse.click(u.x + 5, u.y + 5); await W(p, 300);
  ok("B7 Undo clicked within 300 ms of a drop works", (await sec(p, "t8")) === "today");
  await o.ctx.close();
});

await step("B8 back to pinned page inside chatView", async () => {
  const o = await open(); const p = o.page;
  await row(p, "p1").click(); await W(p, 300);
  await p.keyboard.press(`${M}+l`); await p.keyboard.type("github.com/collinrijock/copper-code/pulls"); await p.keyboard.press("Enter"); await W(p, 300);
  await row(p, "p1").click(); await W(p, 300);
  const chip = p.locator(".web .pinchip");
  ok("B8a pinned child page in chatView shows Back to pinned page", (await p.locator(".tv.split .chat").count()) === 1 && (await chip.isVisible()), await p.locator("main").innerText().then((x) => x.slice(0, 60)));
  const icon = await row(p, "p1").locator(".bp use").getAttribute("href");
  const ks = await row(p, "p1").getAttribute("aria-keyshortcuts");
  ok("B8b row shows a ← back icon and advertises Alt+ArrowLeft", icon === "#i-back" && / Alt\+ArrowLeft/.test(ks), icon + " " + ks);
  await p.screenshot({ path: OUT + "extra-back-pinned-chatview.png" });
  await focusRow(p, "p1"); await p.keyboard.press("Alt+ArrowLeft"); await W(p, 300);
  ok("B8c Alt+Left on the row goes back to the pinned page", !(await chip.count()) && (await row(p, "p1").innerText()) === "collinrijock/copper-code" && (await p.evaluate(() => document.activeElement?.dataset.id)) === "p1");
  const aria = await p.evaluate(() => [...document.querySelectorAll('[role="treeitem"] button, [role="treeitem"] [tabindex]')].length);
  ok("B8d no focusable controls nested in treeitems", aria === 0, aria);
  await o.ctx.close();
});

await step("B9 Space scoping", async () => {
  const o = await open(); const p = o.page;
  const nt = await p.locator("#needs").innerText();
  ok("B9a header count is this Space only (t4), the Favourite keeps its ring", /^1 needs you$/.test(nt.trim()) && (await p.locator('#favs [data-pin][data-id="tm"] .pdot.waiting').count()) === 1, nt);
  await p.locator('[data-space="hb"]').click(); await W(p, 300);
  for (let i = 0; i < 12; i++) {
    const id = await p.evaluate(() => document.querySelector('#scroll [data-row]')?.dataset.id);
    if (!id) break; await focusRow(p, id); await p.keyboard.press("Delete"); await W(p, 200);
  }
  const st = await p.evaluate(() => ({ fav: !!document.querySelector('[data-pin][aria-current="page"]'), blank: !!document.querySelector("main .blankpage"), txt: document.querySelector("main").innerText.slice(0, 40), sp: document.querySelector('[data-space][aria-pressed="true"]').dataset.space }));
  ok("B9b closing everything in a Space lands on its own empty state, not a Favourite", !st.fav && st.blank && st.sp === "hb" && /Hullabaloo/.test(st.txt), JSON.stringify(st));
  await o.ctx.close();
});

await step("G1 Go there on Move to Space", async () => {
  const o = await open(); const p = o.page;
  await row(p, "phn").click({ button: "right" }); await W(p, 150);
  await p.getByRole("menuitem", { name: /Move to Space/ }).click(); await W(p, 150);
  await p.getByRole("menuitem", { name: /Hullabaloo/ }).click(); await W(p, 300);
  const go = p.locator(".toast #tgo");
  ok("G1a Move-to-Space toast offers Go there next to Undo", (await go.isVisible()) && (await p.locator(".toast #undo").isVisible()), await toastText(p));
  await go.click(); await W(p, 300);
  ok("G1b Go there switches Space and opens it", (await p.locator('[data-space="hb"]').getAttribute("aria-pressed")) === "true" && (await cur(p)) === "phn");
  await o.ctx.close();
});

await step("G2 split view from the menu", async () => {
  const o = await open(); const p = o.page;
  await row(p, "t1").click(); await W(p, 200);
  await row(p, "phn").click({ button: "right" }); await W(p, 150);
  await p.getByRole("menuitem", { name: /Open in split view/ }).click(); await W(p, 300);
  ok("G2a Open in split view shows both side by side", (await p.locator(".splitv .pane").count()) === 2 && (await cur(p)) === "phn");
  await p.screenshot({ path: OUT + "extra-split-view.png" });
  await p.keyboard.press(`${M}+BracketLeft`); await W(p, 300);
  ok("G2b Ctrl+[ steps to the other side", (await cur(p)) === "t1" && (await p.locator(".splitv").count()) === 1);
  await p.keyboard.press(`${M}+Backslash`); await W(p, 300);
  ok("G2c Ctrl+\\ closes the split", (await p.locator(".splitv").count()) === 0 && (await cur(p)) === "t1");
  await p.keyboard.press(`${M}+BracketRight`); await W(p, 300);
  const c1 = await cur(p);
  await p.keyboard.press(`${M}+BracketLeft`); await W(p, 300);
  ok("G2d Ctrl+] steps into a child, Ctrl+[ back to the parent", c1 === "p1" && (await cur(p)) === "t1", c1);
  const def = await p.evaluate(() => document.querySelectorAll(".splitv").length);
  ok("G2e split is not a default layout", def === 0);
  await o.ctx.close();
});

await step("N nits", async () => {
  const o = await open(); const p = o.page;
  await row(p, "phn").click({ button: "right" }); await W(p, 150);
  const cl = await p.getByRole("menuitem", { name: /^Close/ }).innerText();
  ok("N1 Close shows Del on a non-current row", /Del/.test(cl), cl); await p.keyboard.press("Escape");
  await p.locator('[data-folder="f-cc"]').click({ button: "right" }); await W(p, 150);
  ok("N2 Remove folder, keep items", (await p.getByRole("menuitem", { name: "Remove folder, keep items" }).count()) === 1); await p.keyboard.press("Escape");
  await p.evaluate(() => window.__clock.advance(0.3 * 3600e3)); await W(p, 200);
  await focusRow(p, "pa"); await W(p, 150);
  ok("N3 settles soon shows on keyboard focus", await row(p, "pa").locator(".soon").isVisible());
  await row(p, "pa").click({ button: "right" }); await W(p, 150); await p.getByRole("menuitem", { name: /^Settle/ }).click(); await W(p, 200);
  await row(p, "par").click({ button: "right" }); await W(p, 150); await p.getByRole("menuitem", { name: /^Settle/ }).click(); await W(p, 200);
  ok("N4 a new toast replaces the old one", (await p.locator(".toast").count()) === 1, await toastText(p));
  await p.keyboard.press(`${M}+t`); await W(p); await p.keyboard.type("why do favicons flash"); await p.keyboard.press(`${M}+Enter`); await W(p, 400);
  ok("N5 the project chooser clears any toast", (await p.locator("[data-chooser]").isVisible()) && (await p.locator(".toast").count()) === 0);
  await o.ctx.close();
});
/* ===================== V2C3 round-3 checks ===================== */
const rect = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); if (!e || !e.offsetParent && getComputedStyle(e).position !== "fixed") return null; const r = e.getBoundingClientRect(); return r.width && r.height ? { x: r.left, y: r.top, r: r.right, b: r.bottom } : null; }, sel);
const hit = (a, b) => a && b && !(a.r <= b.x || a.x >= b.r || a.b <= b.y || a.y >= b.b);
const splitWithMenu = async (p, id) => { await row(p, id).click({ button: "right" }); await W(p, 150); await p.getByRole("menuitem", { name: /Open in split view/ }).click(); await W(p, 300); };

await step("R1 blank New Tab never adopts children", async () => {
  const o = await open(); const p = o.page; const errs0 = allErrors.length;
  await p.keyboard.press(`${M}+t`); await W(p, 250);
  const blank = await cur(p);
  await p.mouse.move(900, 400);
  await p.locator('#favs [data-pin][data-id="pgh"]').dragTo(row(p, blank), { targetPosition: { x: 80, y: 15 } }); await W(p, 300);
  const par = await p.evaluate(() => document.querySelector('[data-id="pgh"]')?.dataset.parent ?? null);
  ok("R1a dragging the GitHub favourite onto a blank New Tab does not nest it", par !== blank, `parent=${par} hint-target`);
  await row(p, "t1").click(); await W(p, 300);
  const alive = await p.evaluate(() => !!document.querySelector('[data-row][data-id="pgh"], [data-pin][data-id="pgh"]'));
  ok("R1b after navigating away the GitHub page is still in the sidebar", alive && (await row(p, blank).count()) === 0);
  await p.keyboard.press(`${M}+k`); await W(p, 200); await p.keyboard.type("git"); await W(p, 200);
  ok("R1c palette search for it shows results, no error", (await p.locator("[data-palette-item]").count()) > 0 && allErrors.length === errs0, allErrors.slice(errs0).join(" | "));
  await p.keyboard.press("Escape");
  // ⌥⌘→ under a blank is refused
  await p.keyboard.press(`${M}+t`); await W(p, 250);
  const b2 = await cur(p);
  const nx = await p.evaluate((b) => { const r = [...document.querySelectorAll('[data-section="today"] [data-row]:not([data-parent])')]; const i = r.findIndex((e) => e.dataset.id === b); return r[i + 1]?.dataset.id; }, b2);
  await focusRow(p, nx); await p.keyboard.press(`Alt+${M}+ArrowRight`); await W(p, 250);
  ok("R1d Alt+Ctrl+→ will not nest under a blank New Tab", nx && (await attr(p, nx, "data-parent")) === null, nx + " " + (await attr(p, nx, "data-parent")));
  // defensive: a blank that somehow has a child hands it back when it goes
  const r = await p.evaluate((b) => { items.par.parent = b; items.par.section = "today"; renderCol(); return document.querySelector('[data-row][data-id="par"]')?.dataset.parent; }, b2);
  await row(p, "t4").click(); await W(p, 300);
  const after = await p.evaluate(() => ({ par: document.querySelector('[data-row][data-id="par"]')?.dataset.parent ?? "none", sec: document.querySelector('[data-row][data-id="par"]')?.closest("[data-section]")?.dataset.section }));
  ok("R1e deleting a blank reparents a stray child into its place", r === b2 && after.par === "none" && after.sec === "today", JSON.stringify({ r, ...after }));
  // palette tolerates a missing parent
  await p.evaluate(() => { items.phn.parent = "gone-id"; });
  await p.keyboard.press(`${M}+k`); await W(p, 200); await p.keyboard.type("hacker"); await W(p, 200);
  ok("R1f palette tolerates an item whose parent is missing", allErrors.length === errs0 && (await p.locator("[data-palette-item]").count()) > 0, allErrors.slice(errs0).join(" | "));
  await p.keyboard.press("Escape");
  await p.evaluate(() => { items.phn.parent = null; renderCol(); });
  await o.ctx.close();
});

await step("R2 split sides never auto-settle", async () => {
  const o = await open(); const p = o.page;
  await row(p, "t1").click(); await W(p, 200);
  await splitWithMenu(p, "phn");
  await p.keyboard.press(`${M}+BracketLeft`); await W(p, 300);
  const c0 = await cur(p);
  await p.evaluate(() => window.__clock.advance(25 * 3600e3)); await W(p, 300);
  ok("R2a HN beside a focused pinned chat survives 25 h in the sidebar and the split", c0 === "t1" && (await sec(p, "phn")) === "today" && (await p.locator(".splitv .pane").count()) === 2, `${c0} ${await sec(p, "phn")}`);
  ok("R2b the other Today items still settle", (await sec(p, "pa")) === null && (await sec(p, "par")) === null);
  await p.keyboard.press(`${M}+Backslash`); await W(p, 300);
  ok("R2c Ctrl+\\ still closes the split", (await p.locator(".splitv").count()) === 0 && (await cur(p)) === "t1");
  await p.evaluate(() => window.__clock.advance(25 * 3600e3)); await W(p, 300);
  ok("R2d once the split is closed HN settles normally", (await sec(p, "phn")) === null);
  // closing a split side re-renders main
  await row(p, "t4").click(); await W(p, 200);
  await splitWithMenu(p, "t2");
  await row(p, "t4").click({ button: "right" }); await W(p, 150); await p.getByRole("menuitem", { name: /^Close/ }).click(); await W(p, 300);
  ok("R2e closing one side of a split leaves no dead split", (await p.locator(".splitv").count()) === 0 && (await cur(p)) === "t2", await cur(p));
  // sweep invalidating a split (forced) re-renders
  await splitWithMenu(p, "t1");
  await p.evaluate(() => { S.split = [S.cur, "zz"]; window.__clock.advance(1); }); await W(p, 300);
  ok("R2f a sweep that breaks a split re-renders the main view", (await p.locator(".splitv").count()) === 0, await p.locator("main").innerText().then((x) => x.slice(0, 50)));
  await o.ctx.close();
});

await step("R3 split: Ctrl+[ / Ctrl+] switch sides first", async () => {
  const o = await open(); const p = o.page;
  await row(p, "t1").click(); await W(p, 200);
  await splitWithMenu(p, "phn");
  await p.keyboard.press(`${M}+BracketLeft`); await W(p, 300);
  ok("R3a Ctrl+[ from the right side goes to the left side", (await cur(p)) === "t1" && (await p.locator(".splitv").count()) === 1);
  await p.keyboard.press(`${M}+BracketRight`); await W(p, 300);
  ok("R3b Ctrl+] on a left chat with children goes to the right side, not its child", (await cur(p)) === "phn" && (await p.locator(".splitv").count()) === 1, await cur(p));
  await p.keyboard.press(`${M}+Backslash`); await W(p, 200);
  await row(p, "t2b").click(); await W(p, 200);
  await splitWithMenu(p, "phn");
  await p.keyboard.press(`${M}+BracketLeft`); await W(p, 300);
  await p.keyboard.press(`${M}+BracketLeft`); await W(p, 300);
  ok("R3c Ctrl+[ on a nested left side stays in the split, not the parent", (await cur(p)) === "t2b" && (await p.locator(".splitv").count()) === 1, await cur(p));
  await p.keyboard.press(`${M}+Backslash`); await W(p, 200);
  await p.keyboard.press(`${M}+BracketLeft`); await W(p, 300);
  ok("R3d out of split, Ctrl+[ steps to the parent again", (await cur(p)) === "t2");
  await o.ctx.close();
});

await step("R4 Back to pinned page chip placement", async () => {
  const report = [];
  for (const w of [420, 480, 560, 720, 1440]) for (const split of [false, true]) {
    const o = await open({ w, h: 800 }); const p = o.page;
    const clickRow = (id) => p.evaluate((id) => document.querySelector(`[data-row][data-id="${id}"]`).click(), id);
    if (split) { await clickRow("t1"); await W(p, 200); await p.evaluate(() => { splitWith("pt3r"); }); }
    else await clickRow("pt3r");
    await W(p, 300);
    if (w <= 720) { await p.evaluate(() => { if (S.colOpen) setCol(false, { focus: false }); }); await W(p, 350); }
    const chip = await rect(p, ".pinchip");
    const others = {};
    for (const s of [".askchip.pri", ".askchip:not(.pri)", "#floatbar", ".drive", ".splitbar", ".peekgo", ".pagefull .repo, .pane.front .repo", ".tabsrow", ".backchip"]) others[s] = await rect(p, s);
    const m = await p.evaluate(() => { const c = document.querySelector(".pinchip"); const r = (c?.closest(".pane") || document.querySelector("main")).getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; });
    const bad = Object.entries(others).filter(([, r]) => hit(chip, r)).map(([s]) => s);
    const inMain = chip && m && chip.x >= m.x && chip.r <= m.r + 0.5 && chip.b <= m.b && chip.y >= m.y;
    const bottomLeft = chip && m && chip.b > m.b - 100 && chip.x < m.x + 40;
    report.push(`${w}${split ? "s" : ""}:${chip ? "ok" : "none"}${bad.length ? "!" + bad.join("+") : ""}${inMain ? "" : "!out"}${bottomLeft ? "" : "!notBL"}`);
    if (w === 480 && !split) await p.screenshot({ path: OUT + "extra-pinchip-480.png" });
    if (w === 1440 && split) await p.screenshot({ path: OUT + "extra-pinchip-split.png" });
    if (w === 420 && split) await p.screenshot({ path: OUT + "extra-pinchip-420-split.png" });
    await o.ctx.close();
  }
  ok("R4 pinchip bottom-left with no overlaps at 420/480/560/720/1440, split and not", report.every((x) => !x.includes("!") && !x.includes("none")), report.join(" "));
});

await step("R5 Settle is Today-only", async () => {
  const o = await open(); const p = o.page;
  const menu = async (sel) => { await p.locator(sel).click({ button: "right" }); await W(p, 150); const m = await p.locator('[role="menu"] [role="menuitem"]').allInnerTexts(); return m; };
  const pin = await menu('[data-row][data-id="t1"]');
  ok("R5a a pinned row's menu has no Settle", !pin.some((x) => x.startsWith("Settle")) && pin.some((x) => x.startsWith("Unpin")) && pin.some((x) => x.startsWith("Close")), pin.join("|"));
  await p.screenshot({ path: OUT + "extra-pinned-menu.png", clip: { x: 0, y: 0, width: 560, height: 560 } });
  await p.keyboard.press("Escape");
  const kid = await menu('[data-row][data-id="p1"]'); await p.keyboard.press("Escape");
  ok("R5b a pinned chat's nested page has no Settle either", !kid.some((x) => x.startsWith("Settle")), kid.join("|"));
  const fav = await menu('#favs [data-pin][data-id="tm"]'); await p.keyboard.press("Escape");
  ok("R5c a Favourite tile has no Settle and says Move to Pinned", !fav.some((x) => x.startsWith("Settle")) && fav.some((x) => /^Move to Pinned/.test(x)) && !fav.some((x) => /^Pin\b/.test(x)), fav.join("|"));
  const today = await menu('[data-row][data-id="phn"]'); await p.keyboard.press("Escape");
  const todayKid = await menu('[data-row][data-id="pac"]'); await p.keyboard.press("Escape");
  ok("R5d Today rows (and their children) keep Settle", today.some((x) => x.startsWith("Settle")) && todayKid.some((x) => x.startsWith("Settle")), today.join("|"));
  const clr = await p.evaluate(() => { const c = [...document.querySelectorAll("[data-clear]")]; return c.length === 1 && c[0].closest(".divider")?.nextElementSibling?.matches("[data-newtab]") && !c[0].closest('[data-section="pinned"]'); });
  ok("R5e Clear exists once, on the Today divider only", clr);
  const tip = await p.locator("[data-clear]").getAttribute("title");
  ok("R5f Clear tooltip warns about open chats and offers Undo", tip === "Clear Today: settles everything here, including open chats. Undo available.", tip);
  await o.ctx.close();
});

await step("R6 caption always visible above the footer", async () => {
  for (const [w, h] of [[1440, 900], [1280, 800], [1440, 640]]) {
    const o = await open({ w, h }); const p = o.page;
    const r = await p.evaluate(() => { const c = document.getElementById("tcap"), f = document.querySelector(".foot"), s = document.getElementById("scroll"); const cr = c.getBoundingClientRect(), fr = f.getBoundingClientRect(), sr = s.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(c).lineHeight); return { txt: c.innerText, lines: Math.round((cr.height - parseFloat(getComputedStyle(c).paddingTop) - parseFloat(getComputedStyle(c).paddingBottom)) / lh), above: cr.bottom <= fr.top + 0.5, belowScroll: cr.top >= sr.bottom - 0.5, inView: cr.top >= 0 && cr.bottom <= innerHeight, clipped: c.scrollHeight > c.clientHeight + 1, desc: document.querySelector('[data-section="today"] [role="tree"]').getAttribute("aria-describedby") }; });
    ok(`R6 ${w}x${h}: both caption lines visible, between list and footer`, r.txt === "Today settles into the Library after 24 hours idle. Pin to keep." && r.lines === 2 && r.above && r.belowScroll && r.inView && !r.clipped && r.desc === "tcap", JSON.stringify(r));
    if (h !== 640) await colShot(p, `extra-caption-${w}x${h}.png`, h);
    await o.ctx.close();
  }
});

await step("R7 split nits", async () => {
  const o = await open(); const p = o.page;
  await row(p, "t1").click(); await W(p, 200);
  await splitWithMenu(p, "phn");
  const s = await p.evaluate(() => { const a = document.querySelector('[data-row][data-id="t1"]'), b = document.querySelector('[data-row][data-id="phn"]'); return { t1: a.classList.contains("insplit"), lab: /other side of the split/.test(a.getAttribute("aria-label")), phn: b.classList.contains("insplit"), bg: getComputedStyle(a).backgroundColor }; });
  ok("R7a the non-current split row gets a light 'in split' style", s.t1 && s.lab && !s.phn && s.bg !== "rgba(0, 0, 0, 0)", JSON.stringify(s));
  await p.locator('[data-folder="f-cc"]').scrollIntoViewIfNeeded();
  await colShot(p, "extra-split-highlight.png", 900);
  await p.screenshot({ path: OUT + "extra-split-highlight-full.png" });
  await row(p, "t4").click(); await W(p, 300);
  ok("R7b opening a third item ends the split", (await p.locator(".splitv").count()) === 0 && (await p.locator(".insplit").count()) === 0);
  await row(p, "phn").click(); await W(p, 300);
  ok("R7c the old pair does not come back", (await p.locator(".splitv").count()) === 0);
  await o.ctx.close();
});

await step("R8 restore + settle wording", async () => {
  const o = await open(); const p = o.page;
  await p.locator('[data-space="hb"]').click(); await W(p, 300);
  await row(p, "h4").click({ button: "right" }); await W(p, 150); await p.getByRole("menuitem", { name: /^Settle/ }).click(); await W(p, 300);
  await p.locator('[data-space="cc"]').click(); await W(p, 300);
  await p.locator("[data-library]").click(); await W(p, 250);
  await p.locator('[data-settled-id="h4"] [data-restore]').click(); await W(p, 300);
  const t = await p.evaluate(() => document.querySelector(".toast .tt")?.textContent || "");
  ok("R8a Restore into another Space names both Spaces", /to Today in 🟠 Copper Code · was in 🎲 Hullabaloo/.test(t) && (await sec(p, "h4")) === "today", t);
  await p.keyboard.press("Escape"); await W(p, 150);
  await row(p, "t1").click(); await W(p, 200);
  await p.evaluate(() => window.__clock.advance(25 * 3600e3)); await W(p, 300);
  await p.locator("[data-library]").click(); await W(p, 250);
  const lt = await p.locator('[data-settled-id="pa"]').innerText();
  ok("R8b items that settle in a sweep say 'settled just now'", /settled just now/.test(lt), lt.replace(/\n/g, " / "));
  await p.keyboard.press("Escape");
  await o.ctx.close();
});

await step("R9 section containers unique", async () => {
  const o = await open(); const p = o.page;
  await row(p, "t1").click({ button: "right" }); await W(p, 150);
  await p.getByRole("menuitem", { name: /Add to Favourites/ }).click(); await W(p, 300);
  await p.locator('#favs [data-pin][data-id="t1"]').click(); await W(p, 300);
  const c = await p.evaluate(() => ["favorites", "pinned", "today"].map((s) => document.querySelectorAll(`[data-section="${s}"]`).length).join());
  ok("R9 each data-section container is unique, even with a favourite's children shown", c === "1,1,1" && (await p.locator(".favkids [data-row]").count()) === 2, c);
  await o.ctx.close();
});

await step("R10 blended contrast in split with the pinchip", async () => {
  for (const scheme of ["light", "dark"]) {
    const o = await open({ scheme }); const p = o.page;
    await row(p, "t1").click(); await W(p, 200);
    await p.evaluate(() => splitWith("pt3r")); await W(p, 300);
    await p.mouse.move(900, 450);
    const r = await p.evaluate(CONTRAST), bad = r.filter((x) => x.ratio < 4.5), chip = r.filter((x) => /pinchip|^m$/.test(x.cls) || /Back to pinned/.test(x.t));
    ok(`R10 ${scheme}: split + insplit row + pinchip text ≥4.5 (blended)`, !bad.length && chip.length >= 1, bad.slice(0, 6).map((x) => `${x.t}:${x.ratio}`).join(" | ") + ` (n=${r.length}, min=${Math.min(...r.map((x) => x.ratio))})`);
    console.log("INFO R10", scheme, `n=${r.length} min=${Math.min(...r.map((x) => x.ratio))}`, JSON.stringify(r.find((x) => x.t.startsWith("Tabs under their chats"))));
    await o.ctx.close();
  }
});

/* ===================== V2C4 round-4 checks ===================== */
const INV = () => {
  const bad = [];
  const rows = [...document.querySelectorAll("[data-row], [data-pin]")];
  for (const r of rows) { let n = 0; for (let e = r; e; e = e.parentElement) if (e.dataset?.section) n++; if (n !== 1) bad.push(`sec ${r.dataset.id}:${n}`); }
  if (document.querySelectorAll('[data-section="favorites"]').length !== 1) bad.push("favorites containers " + document.querySelectorAll('[data-section="favorites"]').length);
  const ids = new Set(rows.map((r) => r.dataset.id)), seen = {};
  for (const r of document.querySelectorAll("[data-row][data-parent]")) if (!ids.has(r.dataset.parent)) bad.push(`orphan ${r.dataset.id}<${r.dataset.parent}`);
  document.querySelectorAll("[data-row]").forEach((r) => (seen[r.dataset.id] = (seen[r.dataset.id] || 0) + 1));
  for (const k in seen) if (seen[k] > 1) bad.push("dup " + k);
  if (S.split && !S.split.every((x) => LIVE(items[x]))) bad.push("split " + S.split.join());
  if (!LIVE(items[S.cur]) && !document.querySelector("main .blankpage [data-startthread]")) bad.push("cur " + S.cur);
  for (const t of Object.values(items)) {
    if (!isChat(t) || !LIVE(t)) continue;
    const r = rootOf(t); if (r.section !== "pinned" || !r.folder) continue;
    const b = boundFolder(r.folder); if (!b) continue;
    if (t.proj !== b.id) bad.push(`proj ${t.id} ${t.proj}!=${b.id}`);
    const el = document.querySelector(`[data-row][data-id="${t.id}"]`);
    if (el && !el.getAttribute("aria-label").includes(`, ${b.name} on `)) bad.push(`label ${t.id}`);
  }
  const tc = threadOfCur(), pj = document.querySelector('.hd-sub [data-dk="machine"]');
  if (tc && pj && !pj.textContent.includes(projName(tc))) bad.push("hdsub " + tc.id);
  return bad;
};
const sepsOk = (p) => p.evaluate(() => { const k = [...document.querySelector('[role="menu"]').children]; return k.length > 0 && !k[0].matches(".cmsep") && !k[k.length - 1].matches(".cmsep") && k.every((c, i) => !(c.matches(".cmsep") && k[i + 1]?.matches(".cmsep"))); });
const menuTexts = (p) => p.locator('[role="menu"] [role="menuitem"]').allInnerTexts();
const folderOf = (p, id) => p.evaluate((id) => document.querySelector(`[data-row][data-id="${id}"]`)?.closest(".fgroup")?.id ?? null, id);
const idxIn = (p, id) => p.evaluate((id) => { const r = document.querySelector(`[data-row][data-id="${id}"]`); const u = r.closest(".unit"); return [...u.parentElement.children].indexOf(u); }, id);

await step("X1 reopening a pinned page keeps its bookmark", async () => {
  const o = await open(); const p = o.page; const e0 = allErrors.length;
  const pinned = () => p.evaluate(() => items.pt3r.pinnedUrl);
  await row(p, "pt3r").click(); await W(p, 250);
  await p.keyboard.press(`${M}+w`); await W(p, 250);
  await p.keyboard.press(`${M}+Shift+t`); await W(p, 300);
  ok("X1a Ctrl+W then Ctrl+Shift+T keeps pinnedUrl /releases and the Back chip", (await pinned()) === "github.com/pingdotgg/t3code/releases" && (await p.locator(".pinchip").isVisible()) && (await sec(p, "pt3r")) === "pinned", await pinned());
  await p.screenshot({ path: OUT + "extra-back-to-pinned-after-reopen.png" });
  // toast Undo of the close
  await focusRow(p, "pt3r"); await p.keyboard.press("Delete"); await W(p, 250);
  await p.locator(".toast #undo").click(); await W(p, 300);
  ok("X1b closing it and clicking Undo keeps the bookmark", (await pinned()) === "github.com/pingdotgg/t3code/releases" && (await sec(p, "pt3r")) === "pinned");
  // Library › Recently closed › Reopen
  await focusRow(p, "pt3r"); await p.keyboard.press("Delete"); await W(p, 250);
  await p.locator("[data-library]").click(); await W(p, 250);
  await p.locator('[data-reopen="pt3r"]').click(); await W(p, 300);
  ok("X1c Library Reopen keeps the bookmark", (await pinned()) === "github.com/pingdotgg/t3code/releases" && (await p.locator(".pinchip").isVisible()));
  // ⌘D unpin then Ctrl+Z
  await focusRow(p, "pt3r"); await p.keyboard.press(`${M}+d`); await W(p, 250);
  const gone = await pinned();
  await p.keyboard.press(`${M}+z`); await W(p, 300);
  ok("X1d unpin drops the bookmark, Undo brings it back", gone === undefined && (await pinned()) === "github.com/pingdotgg/t3code/releases" && (await sec(p, "pt3r")) === "pinned", String(gone));
  // descendant: pinned page under a chat, parent closed and reopened
  await row(p, "p1").click(); await W(p, 250);
  await p.keyboard.press(`${M}+l`); await p.keyboard.type("github.com/collinrijock/copper-code/pulls"); await p.keyboard.press("Enter"); await W(p, 300);
  await focusRow(p, "t1"); await p.keyboard.press("Delete"); await W(p, 250);
  await p.keyboard.press(`${M}+Shift+t`); await W(p, 300);
  const d = await p.evaluate(() => ({ pu: items.p1.pinnedUrl, url: items.p1.url, back: backable(items.p1), bp: !!document.querySelector('[data-row][data-id="p1"] [data-backpin]') }));
  ok("X1e closing and reopening the parent chat keeps a child's bookmark", d.pu === "github.com/collinrijock/copper-code" && d.back && d.bp, JSON.stringify(d));
  // restore from Library under a pinned parent: a settled page gets a fresh bookmark
  ok("X1f no errors", allErrors.length === e0, allErrors.slice(e0).join(" | "));
  await o.ctx.close();
});

await step("X2 favourite's children live inside the favorites section", async () => {
  const o = await open(); const p = o.page;
  await row(p, "t1").click({ button: "right" }); await W(p, 150);
  await p.getByRole("menuitem", { name: /Add to Favourites/ }).click(); await W(p, 300);
  await p.locator('#favs [data-pin][data-id="t1"]').click(); await W(p, 300);
  const r = await p.evaluate(() => ({ n: document.querySelectorAll('[data-section="favorites"]').length, kidsIn: [...document.querySelectorAll(".favkids [data-row]")].every((e) => e.closest("[data-section]")?.dataset.section === "favorites"), grid: !!document.querySelector('[data-section="favorites"] > #favs.pins'), cnt: document.querySelectorAll(".favkids [data-row]").length }));
  ok("X2a one favorites container holds the grid and the expanded children", r.n === 1 && r.kidsIn && r.grid && r.cnt === 2, JSON.stringify(r));
  const inv = await p.evaluate(INV);
  ok("X2b every row and tile is in exactly one section", !inv.length, inv.join(" | "));
  await p.screenshot({ path: OUT + "extra-fav-expanded-in-section.png", clip: { x: 0, y: 0, width: 560, height: 560 } });
  await p.locator('.favkids [data-row][data-id="p1"]').click(); await W(p, 300);
  ok("X2c clicking a child row in the favourite section opens it", (await cur(p)) === "p1");
  await focusRow(p, "p1"); await p.keyboard.press("ArrowDown"); await W(p, 100);
  ok("X2d arrow keys move from the favourite's children into the list", (await p.evaluate(() => document.activeElement?.dataset.id)) === "p2");
  await p.locator('.favkids [data-row][data-id="p2"]').click({ button: "middle" }); await W(p, 300);
  ok("X2e middle-click closes a child there too", (await p.locator('[data-row][data-id="p2"]').count()) === 0);
  await o.ctx.close();
});

await step("X3 ⌘D round trip returns to the same spot", async () => {
  const o = await open(); const p = o.page;
  const i0 = await idxIn(p, "t2");
  await focusRow(p, "t2"); await p.keyboard.press(`${M}+d`); await W(p, 250);
  const mid = await sec(p, "t2");
  await p.keyboard.press(`${M}+d`); await W(p, 300);
  const t = await toastText(p);
  const lab = await row(p, "t2").getAttribute("aria-label");
  ok("X3a Ctrl+D twice on t2 puts it back in copper-code at the same index, child attached", mid === "today" && (await folderOf(p, "t2")) === "fg-f-cc" && (await idxIn(p, "t2")) === i0 && (await attr(p, "t2b", "data-parent")) === "t2" && /Pinned in copper-code/.test(t), `${mid} ${await folderOf(p, "t2")} ${i0}->${await idxIn(p, "t2")} ${t}`);
  await row(p, "t2").click(); await W(p, 250);
  const hd = await p.locator('.hd-sub [data-dk="machine"]').innerText();
  ok("X3b its project label matches the folder (row + header)", /, copper-code on /.test(lab) && /copper-code/.test(hd), hd);
  await p.locator('[data-folder="f-cc"]').scrollIntoViewIfNeeded();
  await p.screenshot({ path: OUT + "extra-cmdD-roundtrip-folder.png" });
  await focusRow(p, "p1"); await p.keyboard.press(`${M}+d`); await W(p, 250);
  const m1 = { s: await sec(p, "p1"), par: await attr(p, "p1", "data-parent") };
  await p.keyboard.press(`${M}+d`); await W(p, 300);
  ok("X3c Ctrl+D twice on p1 nests it back under t1", m1.s === "today" && m1.par === null && (await attr(p, "p1", "data-parent")) === "t1" && (await sec(p, "p1")) === "pinned", JSON.stringify(m1) + " " + (await toastText(p)));
  // fallback: folder removed while it was in Today → its project folder is gone too → Pinned root
  await focusRow(p, "t5"); await p.keyboard.press(`${M}+d`); await W(p, 250);
  await p.evaluate(() => deleteFolder("f-cu")); await W(p, 250);
  await focusRow(p, "t5"); await p.keyboard.press(`${M}+d`); await W(p, 300);
  ok("X3d if its folder is gone it lands at the Pinned root", (await sec(p, "t5")) === "pinned" && (await folderOf(p, "t5")) === null);
  // fallback: a Today chat with a project goes to that folder
  await focusRow(p, "h4").catch(() => {});
  await p.locator('[data-space="hb"]').click(); await W(p, 250);
  await focusRow(p, "h4"); await p.keyboard.press(`${M}+d`); await W(p, 300);
  ok("X3e Ctrl+D on a Today chat with a project files it in that project's folder", (await folderOf(p, "h4")) === "fg-f-hb", await folderOf(p, "h4"));
  const inv = await p.evaluate(INV);
  ok("X3f invariants hold", !inv.length, inv.join(" | "));
  await o.ctx.close();
});

await step("X4 split view from a blank New Tab", async () => {
  const o = await open(); const p = o.page; const e0 = allErrors.length;
  await p.keyboard.press(`${M}+t`); await W(p, 250);
  await row(p, "phn").click({ button: "right" }); await W(p, 150);
  const m = await menuTexts(p);
  ok("X4a with a blank New Tab current, the menu has no Open in split view", !m.some((x) => /split view/.test(x)) && (await sepsOk(p)), m.join("|"));
  await p.keyboard.press("Escape");
  await p.evaluate(() => splitWith("phn")); await W(p, 300);
  const st = await p.evaluate(() => ({ split: S.split, cur: S.cur }));
  ok("X4b calling split anyway just opens the target, no error, no stale split", allErrors.length === e0 && st.split === null && st.cur === "phn", JSON.stringify(st) + allErrors.slice(e0).join(" | "));
  await p.keyboard.press(`${M}+t`); await W(p, 250);
  const blank = await cur(p);
  await row(p, blank).click({ button: "right" }); await W(p, 150);
  ok("X4c the blank New Tab's own menu starts with an item, not a separator", await sepsOk(p), (await menuTexts(p)).join("|"));
  await p.keyboard.press("Escape");
  // separators tidy in every menu kind
  const kinds = [];
  for (const sel of ['[data-row][data-id="t1"]', '[data-row][data-id="p1"]', '#favs [data-pin][data-id="tm"]', '[data-folder="f-t3"]', '[data-row][data-id="pa"]']) {
    await p.locator(sel).click({ button: "right" }); await W(p, 120); kinds.push(await sepsOk(p));
    const sp = p.getByRole("menuitem", { name: /Move to Space/ });
    if (await sp.count()) { await sp.click(); await W(p, 100); kinds.push(await sepsOk(p)); }
    await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); await W(p, 80);
  }
  ok("X4d no leading, trailing or doubled separators in any menu or submenu", kinds.every(Boolean), kinds.join());
  // audit: blank dropped while in places that read titles
  await p.evaluate(() => { open("t1"); newTab(); S.split = [S.cur, "t1"]; open("t1"); });
  await W(p, 200);
  const s2 = await p.evaluate(() => S.split);
  ok("X4e a blank dropped while in a split clears the split", allErrors.length === e0 && (s2 === null || s2.every((x) => LIVE(items[x]))), JSON.stringify(s2) + allErrors.slice(e0).join(" | "));
  await o.ctx.close();
});

await step("X5 ⌘K Settled group, commands, Ctrl+Shift+L", async () => {
  const o = await open(); const p = o.page;
  await p.keyboard.press(`${M}+k`); await W(p, 200); await p.keyboard.type("favicon"); await W(p, 200);
  const g = await p.evaluate(() => ({ hdr: [...document.querySelectorAll("#pallist .pal-grp")].map((e) => e.textContent), i: document.querySelector('#pallist [data-palette-item] .ot')?.textContent, si: [...document.querySelectorAll("#pallist [data-palette-item]")].findIndex((e) => /Fix favicon flicker/.test(e.textContent)) }));
  ok("X5a ⌘K finds a settled chat in a 'Settled' group", g.hdr.some((x) => /^Settled/.test(x)) && g.si >= 0, JSON.stringify(g));
  for (let i = 0; i < g.si; i++) await p.keyboard.press("ArrowDown");
  await W(p, 100);
  await p.screenshot({ path: OUT + "extra-palette-settled.png" });
  await p.keyboard.press("Enter"); await W(p, 350);
  ok("X5b Enter restores it to Today and opens it", (await sec(p, "s2")) === "today" && (await cur(p)) === "s2" && /Restored/.test(await toastText(p)), await toastText(p));
  const pal = async (q) => { await p.keyboard.press(`${M}+k`); await W(p, 150); await p.keyboard.type(q); await W(p, 150); const i = await p.evaluate(() => [...document.querySelectorAll("#pallist [data-palette-item]")].map((e) => e.querySelector(".ot")?.textContent)); return i; };
  let r = await pal("library");
  const li = r.indexOf("Open Library"); for (let i = 0; i < li; i++) await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter"); await W(p, 250);
  ok("X5c ⌘K 'Open Library' opens the Library", li >= 0 && (await p.locator('[data-popover="library"]').isVisible()), r.join("|"));
  await p.keyboard.press("Escape"); await W(p, 150);
  r = await pal("settings");
  const si = r.indexOf("Settings"); for (let i = 0; i < si; i++) await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter"); await W(p, 250);
  ok("X5d ⌘K 'Settings' opens Settings", si >= 0 && (await p.locator('[data-popover="settings"]').isVisible()), r.join("|"));
  await p.keyboard.press("Escape"); await W(p, 150);
  r = await pal("clear today");
  const ci = r.indexOf("Clear Today"); for (let i = 0; i < ci; i++) await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter"); await W(p, 300);
  ok("X5e ⌘K 'Clear Today' clears Today with Undo", ci >= 0 && (await p.locator('[data-section="today"] [data-row]').count()) === 0 && /Cleared Today/.test(await toastText(p)), r.join("|"));
  await p.locator(".toast #undo").click(); await W(p, 250);
  const lb = await p.evaluate(() => ({ ks: document.querySelector("#libbtn").getAttribute("aria-keyshortcuts"), t: document.querySelector("#libbtn").title }));
  await p.mouse.click(900, 400); await W(p, 100);
  await p.keyboard.press(`${M}+Shift+l`); await W(p, 250);
  const on = await p.locator('[data-popover="library"]').isVisible(), foc = await p.evaluate(() => document.activeElement?.id);
  await p.keyboard.press(`${M}+Shift+l`); await W(p, 250);
  const off = await p.locator('[data-popover="library"]').count();
  await p.keyboard.press(`${M}+l`); await W(p, 150);
  const fld = await p.evaluate(() => document.activeElement?.id);
  ok("X5f Ctrl+Shift+L toggles the Library, Ctrl+L still focuses the field", on && foc === "libq" && off === 0 && fld === "field", `${on} ${foc} ${off} ${fld}`);
  ok("X5g Library button advertises the shortcut", lb.ks === "Control+Shift+L" && lb.t === "Library · Ctrl+Shift+L", JSON.stringify(lb));
  await o.ctx.close();
});

await step("X6 toast at 480 clears the Ask bar", async () => {
  const o = await open({ w: 480, h: 800 }); const p = o.page;
  await p.evaluate(() => { open("pt3r"); if (S.colOpen) setCol(false, { focus: false }); }); await W(p, 400);
  await p.evaluate(() => window.__clock.advance(25 * 3600e3)); await W(p, 300);
  const g = async () => { const t = await rect(p, ".toast"); const bad = []; for (const s of [".askchip.pri", ".askchip:not(.pri)", ".pinchip", ".cmp"]) { const r = await rect(p, s); if (hit(t, r)) bad.push(s); } return { t, bad }; };
  const a = await g();
  ok("X6a sweep toast sits above the Ask bar and Back chip at 480", a.t && !a.bad.length, JSON.stringify(a));
  await p.screenshot({ path: OUT + "extra-toast-480.png" });
  // toast raised in a chat, then a page opens: re-placed
  await p.evaluate(() => { open("t1"); toast("Test toast", () => {}); open("pt3r"); }); await W(p, 300);
  const b = await g();
  ok("X6b a toast re-places itself when the main view changes", b.t && !b.bad.length, JSON.stringify(b));
  const tt = await toastText(p);
  await o.ctx.close();
  const o2 = await open(); const p2 = o2.page;
  await p2.evaluate(() => window.__clock.advance(25 * 3600e3)); await W(p2, 300);
  const t2 = await toastText(p2);
  ok("X6c sweep toast counts roots and says how many with nested", /^\d+ idle items settled into Library \(\d+ with nested\)$/.test(t2), t2);
  await o2.ctx.close();
});

await step("X7 unfavouriting a promoted child returns it under its favourite parent", async () => {
  const o = await open(); const p = o.page;
  await row(p, "t1").click({ button: "right" }); await W(p, 150);
  await p.getByRole("menuitem", { name: /Add to Favourites/ }).click(); await W(p, 300);
  await p.locator('#favs [data-pin][data-id="t1"]').click(); await W(p, 300);
  await p.locator('.favkids [data-row][data-id="p1"]').click({ button: "right" }); await W(p, 150);
  await p.getByRole("menuitem", { name: /Add to Favourites/ }).click(); await W(p, 300);
  const tile = await p.locator('#favs [data-pin][data-id="p1"]').count();
  await p.locator('#favs [data-pin][data-id="p1"]').click({ button: "right" }); await W(p, 150);
  await p.getByRole("menuitem", { name: /Remove from Favourites/ }).click(); await W(p, 300);
  const t = await toastText(p);
  await p.locator('#favs [data-pin][data-id="t1"]').click(); await W(p, 300);
  ok("X7 p1 goes back under the t1 favourite", tile === 1 && (await p.evaluate(() => items.p1.parent)) === "t1" && /back under “Tabs under their chats”/.test(t) && (await p.locator('.favkids [data-row][data-id="p1"]').count()) === 1, t);
  await o.ctx.close();
});

/* ===================== V2C5 round-5 checks: stale saved locations ===================== */
await step("X8 Undo after a child was created reconciles the child", async () => {
  const o = await open(); const p = o.page;
  await row(p, "phn").click(); await W(p, 250);
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.press(`${M}+d`); await W(p, 300);
  await p.keyboard.press(`${M}+l`); await p.keyboard.press("Backspace"); await p.keyboard.press(`${M}+Enter`); await W(p, 400);
  const kid = await p.evaluate(() => Object.values(items).find((x) => x.parent === "phn" && x.kind === "chat")?.id);
  const hasUndo = await p.locator(".toast #undo").count();
  if (hasUndo) await p.locator(".toast #undo").click(); await W(p, 300);
  const st = await p.evaluate((k) => ({ par: items.phn.section, kid: items[k]?.section, kparent: items[k]?.parent, dom: document.querySelector(`[data-row][data-id="${k}"]`)?.closest("[data-section]")?.dataset.section }), kid);
  await row(p, kid).click({ button: "right" }); await W(p, 200);
  const m = await menuTexts(p);
  await p.screenshot({ path: OUT + "extra-r5-undo-child.png" });
  await p.keyboard.press("Escape");
  ok("X8 pin HN, Ctrl+Enter child, Undo: parent and child both in Today, child menu has Pin + Settle", hasUndo && st.par === "today" && st.kid === "today" && st.kparent === "phn" && st.dom === "today" && m.some((t) => /^Pin\b/.test(t)) && m.some((t) => /^Settle/.test(t)) && !m.some((t) => /^Unpin/.test(t)), JSON.stringify(st) + " " + m.join("|"));
  await o.ctx.close();
});
await step("X9 ⌘D twice keeps the pinned bookmark", async () => {
  const o = await open(); const p = o.page;
  await row(p, "pt3r").click(); await W(p, 250);
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.press(`${M}+d`); await W(p, 300);
  const mid = await p.evaluate(() => ({ s: items.pt3r.section, u: items.pt3r.pinnedUrl }));
  await p.keyboard.press(`${M}+d`); await W(p, 300);
  const st = await p.evaluate(() => ({ s: items.pt3r.section, f: items.pt3r.folder, u: items.pt3r.pinnedUrl, url: items.pt3r.url }));
  const chip = await p.locator(".pinchip").isVisible().catch(() => false);
  await p.screenshot({ path: OUT + "extra-r5-cmdD-bookmark.png" });
  ok("X9 pt3r ⌘D ⌘D: back in copper-code, pinnedUrl /releases, Back chip visible", mid.s === "today" && st.s === "pinned" && st.f === "f-cc" && st.u === "github.com/pingdotgg/t3code/releases" && chip, JSON.stringify({ mid, st, chip }));
  await o.ctx.close();
});
await step("X10 a saved folder spot follows the folder to its new Space", async () => {
  for (const how of ["cmdD", "reopen", "unfav"]) {
    const o = await open(); const p = o.page;
    await row(p, "t2").click(); await W(p, 250);
    await p.evaluate(() => document.activeElement?.blur());
    if (how === "cmdD") await p.keyboard.press(`${M}+d`);
    else if (how === "reopen") await p.keyboard.press(`${M}+w`);
    else { await row(p, "t2").click({ button: "right" }); await W(p, 150); await p.getByRole("menuitem", { name: /Add to Favourites/ }).click(); }
    await W(p, 300);
    await p.evaluate(() => moveToSpace(nodeF(folders["f-cc"]), 1)); await W(p, 300);
    await p.evaluate(() => { if (S.sp !== 0) switchSpace(0, { focus: false }); }); await W(p, 200);
    if (how === "cmdD") { await p.evaluate(() => { open("t2"); document.activeElement?.blur(); }); await p.keyboard.press(`${M}+d`); }
    else if (how === "reopen") { await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(`${M}+Shift+t`); }
    else { await p.locator('#favs [data-pin][data-id="t2"]').click({ button: "right" }); await W(p, 150); await p.getByRole("menuitem", { name: /Remove from Favourites/ }).click(); }
    await W(p, 350);
    const st = await p.evaluate(() => ({ sec: items.t2.section, sp: items.t2.space, f: items.t2.folder, fsp: folders["f-cc"].space, cur: S.cur, view: space().id, rows: document.querySelectorAll('[data-row][data-id="t2"]').length, kid: items.t2b.section + "/" + items.t2b.space }));
    if (how === "cmdD") { await p.mouse.move(900, 600); await W(p, 500); await p.screenshot({ path: OUT + "extra-r5-folder-moved-space.png" }); }
    ok(`X10 ${how}: t2 back in copper-code inside Hullabaloo, window follows, row rendered once`, st.sec === "pinned" && st.f === "f-cc" && st.sp === "hb" && st.fsp === "hb" && (st.cur !== "t2" || st.view === "hb") && (st.view !== "hb" || st.rows === 1) && st.kid === "pinned/hb", JSON.stringify(st));
    await o.ctx.close();
  }
});
await step("X11 no interactive element inside role=option", async () => {
  const o = await open(); const p = o.page;
  await p.keyboard.press(`${M}+k`); await p.keyboard.type("hello"); await W(p, 200);
  const a = await p.evaluate(() => ({ bad: document.querySelectorAll('[role="option"] button, [role="option"] [tabindex]').length, picks: document.querySelectorAll("#pallist [data-pick]").length, lb: !!document.querySelector('#palette-lb[role="listbox"]'), ctl: document.querySelector("#palin").getAttribute("aria-controls"), stray: [...document.querySelectorAll('[role="listbox"] > *')].filter((e) => e.getAttribute("role") !== "option" && e.getAttribute("role") !== "presentation").length }));
  await p.locator("#pallist [data-pick='1']").click(); await W(p, 150);
  const pk = await p.evaluate(() => S.pick);
  await p.keyboard.press("Escape"); await W(p, 150);
  await p.keyboard.press(`${M}+l`); await p.keyboard.type("hello there"); await W(p, 200);
  const b = await p.evaluate(() => ({ bad: document.querySelectorAll('[role="option"] button, [role="option"] [tabindex]').length, picks: document.querySelectorAll("#sugg [data-pick]").length, lb: !!document.querySelector('#field-lb[role="listbox"]') }));
  await p.screenshot({ path: OUT + "extra-r5-palette-picks.png" });
  ok("X11 palette and field: pickers sit outside role=option and still work", a.bad === 0 && a.picks === 3 && a.lb && a.ctl === "palette-lb" && a.stray === 0 && pk === 1 && b.bad === 0 && b.picks === 3 && b.lb, JSON.stringify({ a, b, pk }));
  await o.ctx.close();
});

/* ===================== V2C6 round-6 checks: main view after moves, narrow Undo ===================== */
/* the rendered main view must equal what a fresh render of S.cur gives */
const MAINSIG = () => {
  const m = document.querySelector("#main"), q = (s) => m.querySelector(s);
  const sig = () => {
    const ta = q("[data-composer]"), msgs = [...m.querySelectorAll("#convo [data-msg]")];
    return JSON.stringify({
      layout: ["splitv", "tv", "tv.split", "tv.pf", "pagefull", "blankpage"].filter((c) => q("." + c)).join(),
      hdr: q("[data-thread-title] .tt")?.textContent ?? null,
      owner: q("section.chat")?.dataset.owner ?? null,
      log: msgs.length ? msgs[0].textContent.slice(0, 50) + "#" + msgs.length : null,
      to: ta ? ta.dataset.for ?? "?" : null, draft: ta ? ta.value : null,
      web: q("section.web")?.getAttribute("aria-label") ?? null,
      back: !!q(".backchip"), pin: !!q(".pinchip"), ask: !!q(".askbar"), askchip: q(".askchip:not(.pri)")?.dataset.openid ?? null,
    });
  };
  const a = sig(); renderMain(); const b = sig();
  return a === b ? [] : [`(v) main view stale: shown ${a} vs fresh ${b}`];
};
const mainSig = (p) => p.evaluate(MAINSIG);

await step("Y1 main view follows every move", async () => {
  // (a) open Today page pa, ⌥⌘→ nests it under t8
  { const o = await open(); const p = o.page;
    await row(p, "pa").click(); await W(p, 250); await row(p, "pa").focus();
    await p.keyboard.press(`Alt+${M}+ArrowRight`); await W(p, 300);
    const st = await p.evaluate(() => ({ par: items.pa.parent, hdr: document.querySelector("#main [data-thread-title] .tt")?.textContent, web: !!document.querySelector("#main .tv.split section.web"), back: !!document.querySelector("#main .backchip") }));
    const v = await mainSig(p);
    await p.screenshot({ path: OUT + "extra-r6-nest-current-page.png" });
    ok("Y1a pa ⌥⌘→ under t8: main shows t8's chat with pa beside it", st.par === "t8" && st.hdr === "Why does Arc import miss folders?" && st.web && st.back && !v.length, JSON.stringify(st) + " " + v.join());
    await o.ctx.close(); }
  // (b) open p6 (under t6), navigate away, ⌘D twice
  { const o = await open(); const p = o.page;
    await p.evaluate(() => open("p6")); await W(p, 200);
    await p.keyboard.press(`${M}+l`); await p.keyboard.type("example.com/away"); await p.keyboard.press("Enter"); await W(p, 300);
    await p.evaluate(() => document.activeElement?.blur());
    await p.keyboard.press(`${M}+d`); await W(p, 300);
    const v1 = await mainSig(p);
    await p.keyboard.press(`${M}+d`); await W(p, 300);
    const v2 = await mainSig(p);
    const st = await p.evaluate(() => ({ sec: items.p6.section, par: items.p6.parent, hdr: document.querySelector("#main [data-thread-title] .tt")?.textContent, pin: !!document.querySelector("#main .pinchip") }));
    await p.mouse.move(900, 500); await W(p, 300);
    await p.screenshot({ path: OUT + "extra-r6-cmdD-twice.png" });
    ok("Y1b p6 navaway ⌘D ⌘D: back under t6, chat layout with Back to pinned page", st.sec === "pinned" && st.par === "t6" && st.hdr === "Dark mode for the about page" && st.pin && !v1.length && !v2.length, JSON.stringify(st) + " " + v1.concat(v2).join());
    await o.ctx.close(); }
  // (c) open p1, type a draft, drag p1 onto t3, press Enter
  { const o = await open(); const p = o.page;
    await row(p, "p1").click(); await W(p, 250);
    await p.locator("[data-composer]").fill("draft meant for t1"); await W(p, 100);
    await row(p, "p1").dragTo(row(p, "t3"), { targetPosition: { x: 80, y: 14 } }); await W(p, 400);
    const st = await p.evaluate(() => ({ par: items.p1.parent, hdr: document.querySelector("#main [data-thread-title] .tt")?.textContent, owner: document.querySelector("#main section.chat")?.dataset.owner ?? null, log: document.querySelector("#convo [data-msg]")?.textContent.slice(0, 40), draft: document.querySelector("[data-composer]").value, kept: S.drafts.t1 }));
    const v = await mainSig(p);
    await p.screenshot({ path: OUT + "extra-r6-drag-with-draft.png" });
    await p.locator("[data-composer]").focus(); await p.keyboard.press("Enter"); await W(p, 300);
    const leak = await p.evaluate(() => items.t3.msgs.some((m) => m[1] === "draft meant for t1"));
    ok("Y1c p1 with a t1 draft dragged onto t3: t3 transcript, empty composer, t1 keeps its draft, Enter sends nothing to t3", st.par === "t3" && st.hdr === "Rebase on T3 v0.1.17" && /Rebase our fork/.test(st.log) && st.draft === "" && st.kept === "draft meant for t1" && !leak && !v.length, JSON.stringify({ st, leak }) + " " + v.join());
    await row(p, "t1").click(); await W(p, 250);
    const back = await p.locator("[data-composer]").inputValue();
    ok("Y1d the draft is still on t1", back === "draft meant for t1", back);
    await o.ctx.close(); }
});

await step("Y2 structural Undo leaves page content alone", async () => {
  { const o = await open(); const p = o.page;
    await row(p, "phn").click(); await W(p, 250);
    await p.evaluate(() => document.activeElement?.blur());
    await p.keyboard.press(`${M}+d`); await W(p, 300);
    await row(p, "par").click(); await W(p, 200);
    await p.keyboard.press(`${M}+l`); await p.keyboard.type("example.com/unique"); await p.keyboard.press("Enter"); await W(p, 300);
    const hasUndo = await p.locator(".toast #undo").count();
    if (hasUndo) await p.locator(".toast #undo").click(); await W(p, 300);
    const st = await p.evaluate(() => ({ hn: items.phn.section, url: items.par.url, title: items.par.title, cur: S.cur, field: document.querySelector("#field").value }));
    await p.screenshot({ path: OUT + "extra-r6-undo-pin-keeps-nav.png" });
    ok("Y2a pin HN, navigate are.na to example.com/unique, Undo: HN back in Today, are.na keeps its URL and stays open", hasUndo && st.hn === "today" && st.url === "example.com/unique" && st.title === "example.com" && st.cur === "par" && st.field === "example.com", JSON.stringify(st));
    await o.ctx.close(); }
  { const o = await open(); const p = o.page;
    await p.keyboard.press(`${M}+t`); await W(p, 200);
    const nid = await p.evaluate(() => S.cur);
    await p.evaluate(() => togglePin("phn")); await W(p, 200);
    await p.keyboard.press(`${M}+l`); await p.keyboard.type("example.com/fromblank"); await p.keyboard.press("Enter"); await W(p, 300);
    const hasUndo = await p.locator(".toast #undo").count();
    if (hasUndo) await p.locator(".toast #undo").click(); await W(p, 300);
    const st = await p.evaluate((id) => ({ blank: items[id]?.blank, url: items[id]?.url, title: items[id]?.title, cur: S.cur, ask: !!document.querySelector("#main .askbar"), empty: !!document.querySelector("#main .blankpage") }), nid);
    const coherent = st.blank ? st.url === "" && st.empty && !st.ask : st.url !== "" && !st.empty;
    await p.screenshot({ path: OUT + "extra-r6-undo-blank-tab.png" });
    ok("Y2b New Tab, pin HN, go to a URL in the tab, Undo: the tab keeps its page and never shows Ask on an empty page", hasUndo && st.url === "example.com/fromblank" && st.blank === false && coherent, JSON.stringify(st));
    await o.ctx.close(); }
  { const o = await open(); const p = o.page;
    await p.evaluate(() => open("pt3r")); await W(p, 250);
    await p.locator("#main .pinchip").click(); await W(p, 300);
    const mid = await p.evaluate(() => items.pt3r.url);
    await p.locator(".toast #undo").click(); await W(p, 300);
    const st = await p.evaluate(() => ({ url: items.pt3r.url, title: items.pt3r.title, blank: !!items.pt3r.blank, chip: !!document.querySelector("#main .pinchip") }));
    ok("Y2c Back to pinned page, Undo: url, title and blank come back together", mid === "github.com/pingdotgg/t3code/releases" && st.url === "github.com/pingdotgg/t3code/releases/tag/v0.1.17" && st.title === "Release v0.1.17 · pingdotgg/t3code" && !st.blank && st.chip, JSON.stringify({ mid, st }));
    await o.ctx.close(); }
});

await step("Y3 nits", async () => {
  { const o = await open(); const p = o.page;
    await p.keyboard.press(`${M}+2`); await W(p, 250);
    await p.evaluate(() => open("h3")); await W(p, 150);
    await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(`${M}+w`); await W(p, 250);
    await p.keyboard.press(`${M}+1`); await W(p, 250);
    await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(`${M}+Shift+t`); await W(p, 300);
    const t = await toastText(p);
    ok("Y3a reopening into another Space names the Space", /^Reopened “Release notes for v0.7” · in 🎲 Hullabaloo/.test(t), t);
    await o.ctx.close(); }
  { const o = await open(); const p = o.page;
    await p.evaluate(() => open("phn")); await W(p, 150);
    await p.keyboard.press(`${M}+l`); await p.keyboard.type("is this down"); await p.keyboard.press(`${M}+Enter`); await W(p, 400);
    const cid = await p.evaluate(() => S.cur);
    const ch0 = await p.evaluate((id) => !!items[id].choosing, cid);
    await p.evaluate((id) => closeItem(id, { settle: true }), cid); await W(p, 200);
    await p.evaluate(() => moveToProject("phn", "f-cu")); await W(p, 250);
    await p.evaluate((id) => restoreSettled(id), cid); await W(p, 300);
    const st = await p.evaluate((id) => ({ choosing: !!items[id].choosing, proj: items[id].proj, sec: items[id].section, meta: items[id].msgs.some((m) => /Runs in Copper/.test(m[1])) }), cid);
    ok("Y3b restoring a chat that was choosing a project into a bound folder resolves the chooser", ch0 && !st.choosing && st.proj === "f-cu" && st.sec === "pinned" && st.meta, JSON.stringify({ ch0, st }));
    await o.ctx.close(); }
  { const o = await open(); const p = o.page;
    await p.evaluate(() => open("t2")); await W(p, 150);
    await p.evaluate(() => moveToSpace(nodeF(folders["f-cc"]), 1)); await W(p, 300);
    const a = { go: await p.locator(".toast #tgo").count(), sp: await p.evaluate(() => space().id) };
    await o.ctx.close();
    const o2 = await open(); const p2 = o2.page;
    await p2.evaluate(() => open("phn")); await W(p2, 150);
    await p2.evaluate(() => moveToSpace(nodeF(folders["f-cc"]), 1)); await W(p2, 300);
    const b = { go: await p2.locator(".toast #tgo").count(), sp: await p2.evaluate(() => space().id) };
    ok("Y3c folder move: no Go there when the open item followed, Go there when it didn't", a.go === 0 && a.sp === "hb" && b.go === 1 && b.sp === "cc", JSON.stringify({ a, b }));
    await o2.ctx.close(); }
  { const o = await open(); const p = o.page;
    await p.evaluate(() => deleteFolder("f-site")); await W(p, 200);
    const st = await p.evaluate(() => Object.values(items).filter((t) => t.proj === "f-site").map((t) => t.id));
    ok("Y3d deleting a folder clears chats' project pointers to it", !st.length, st.join());
    await o.ctx.close(); }
});

const CLASSES = {}, ACTN = {};
/* stronger invariants: (i) children follow parents, (ii) every LIVE item rendered once in its Space, (iii) pinnedUrl never lost out of Today */
const INV2 = (exp) => {
  const bad = [];
  for (const it of Object.values(items)) {
    if (!LIVE(it)) continue;
    if (it.parent) {
      const p = items[it.parent];
      if (!LIVE(p)) bad.push(`(i) ${it.id} live under dead ${it.parent}:${p?.section}`);
      else if (p.section !== it.section || p.space !== it.space || it.folder) bad.push(`(i) ${it.id} ${it.section}/${it.space}/${it.folder} vs parent ${p.id} ${p.section}/${p.space}`);
    } else if (it.section === "pinned" && it.folder) {
      const f = folders[it.folder];
      if (!f) bad.push(`(ii) ${it.id} in missing folder ${it.folder}`);
      else if (f.space !== it.space) bad.push(`(ii) ${it.id} space ${it.space} but folder ${f.id} in ${f.space}`);
    }
    if (it.section !== "fav" && spIdx(it.space) < 0) bad.push(`(ii) ${it.id} in no Space (${it.space})`);
  }
  const sp = space().id, cr = LIVE(items[S.cur]) ? rootOf(items[S.cur]) : null;
  for (const it of Object.values(items)) {
    if (!LIVE(it)) continue;
    const want = it.section === "fav" ? (!it.parent || (cr && cr.section === "fav" && rootOf(it) === cr)) : it.space === sp;
    const n = document.querySelectorAll(`#col [data-row][data-id="${it.id}"], #col [data-pin][data-id="${it.id}"]`).length;
    if (want && n !== 1) bad.push(`(ii) ${it.id} rendered ${n}× in ${sp}`);
    if (!want && n) bad.push(`(ii) ${it.id} rendered in ${sp} but lives in ${it.space}`);
  }
  if (LIVE(items[S.cur]) && items[S.cur].section !== "fav" && rootOf(items[S.cur]).space !== sp) bad.push(`(ii) current ${S.cur} open but its Space is ${rootOf(items[S.cur]).space}, showing ${sp}`);
  for (const it of Object.values(items)) {
    if (!isPage(it) || it.blank) continue;
    const e = exp[it.id];
    if (it.section === "today") { if (e) e.out = false; continue; }
    if (KEPT(it.section)) {
      if (!it.pinnedUrl) bad.push(`(iii) ${it.id} kept with no pinnedUrl`);
      else if (!e) exp[it.id] = { u: it.pinnedUrl, out: true };
      else { if (it.pinnedUrl !== e.u) bad.push(`(iii) ${it.id} pinnedUrl ${it.pinnedUrl} != ${e.u}`); e.out = true; }
    } else if (e && e.out && it.pinnedUrl !== e.u) bad.push(`(iii) ${it.id} ${it.section} lost pinnedUrl (${it.pinnedUrl})`);
  }
  return { bad, exp };
};
async function menuCheck(p, rnd) {
  const picks = [rnd(), rnd(), rnd()];
  return p.evaluate((picks) => {
    const els = [...document.querySelectorAll("#col [data-row], #col [data-pin]")].filter((e) => e.offsetParent && !e.classList.contains("blank"));
    const bad = [];
    for (const r of picks) {
      if (!els.length) break;
      const el = els.splice(Math.floor(r * els.length), 1)[0], id = el.dataset.id, secn = el.closest("[data-section]")?.dataset.section;
      const b = el.getBoundingClientRect();
      el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: b.left + 20, clientY: b.top + b.height / 2, button: 2 }));
      const menu = document.querySelector('[role="menu"]');
      const m = menu ? [...menu.querySelectorAll('[role="menuitem"]')].map((x) => x.innerText.trim()) : null;
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      if (document.querySelector('[role="menu"]')) closeMenu(false);
      if (!m) { bad.push(`(iv) no menu for ${id}`); continue; }
      const settle = m.some((t) => /^Settle/.test(t)), unpin = m.some((t) => /^Unpin/.test(t));
      if (secn === "today" && (!settle || unpin)) bad.push(`(iv) Today row ${id} (data ${items[id]?.section}) menu: ${m.join("|").replace(/\n/g, " ")}`);
      if (secn !== "today" && settle) bad.push(`(iv) ${secn} row ${id} (data ${items[id]?.section}) menu has Settle`);
    }
    return bad;
  }, picks);
}

await step("FUZZ reverse-path fuzz, 10 seeds × 60 actions (+ (v) main view = fresh render, (vi) Undo leaves others' url/title, (vii) drafts never cross chats)", async () => {
  const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ACTS = ["pin", "unpin", "cmdD", "nest", "unnest", "close", "reopen", "settle", "restore", "fav", "unfav", "split", "dragFolder", "undo", "newtab",
    "child", "child", "navaway", "navaway", "folderSpace", "folderSpace", "unfavMenu", "toastUndo", "toastUndo", "toastUndo", "space", "draftMove", "draftMove", "draftMove", "backpin"];
  const KEEPGOING = !!process.env.FUZZ_CONTINUE;
  const SEEDS = [11, 22, 33, 44, 55, 66, 77, 88, 99, 110];
  for (const seed of SEEDS) {
    if (!myPart()) continue;
    const o = await open(); const p = o.page; const rnd = mulberry(seed), pick = (a) => a[Math.floor(rnd() * a.length)];
    const e0 = allErrors.length, fails = [], log = [];
    let exp = {}, last = null;
    for (let i = 0; i < 60; i++) {
      const st = await p.evaluate(() => {
        const sp = space().id, live = Object.values(items).filter((x) => LIVE(x) && !x.blank && (x.section === "fav" || x.space === sp));
        return { live: live.map((x) => x.id), today: live.filter((x) => x.section === "today").map((x) => x.id), pinned: live.filter((x) => x.section === "pinned").map((x) => x.id), tiles: live.filter((x) => isFavTile(x)).map((x) => x.id), nested: live.filter((x) => x.parent || (x.section === "pinned" && x.folder)).map((x) => x.id), settled: Object.values(items).filter((x) => x.section === "settled").map((x) => x.id), folders: Object.values(folders).filter((f) => f.space === sp).map((f) => f.id), allFolders: Object.keys(folders), keptPages: live.filter((x) => x.kind === "page" && KEPT(x.section)).map((x) => x.id), pages: live.filter((x) => x.kind === "page").map((x) => x.id), chats: live.filter((x) => x.kind === "chat").map((x) => x.id), nsp: SPACES.length, sp: S.sp };
      });
      const act = pick(ACTS); let arg = "";
      const isUndo = act === "undo" || act === "toastUndo";
      const before = isUndo ? await p.evaluate(() => ({ pages: Object.fromEntries(Object.values(items).filter((x) => x.kind === "page").map((x) => [x.id, x.url + "|" + x.title + "|" + !!x.blank])), allow: S.undo && S.undo === window.__u ? window.__uc : null })) : null;
      let draft = null;
      const openFocus = (id) => p.evaluate((id) => { open(id, { focusRow: true }); focusRowById(id); }, id);
      try {
        if (act === "pin" && st.today.length) { arg = pick(st.today); await p.evaluate((id) => togglePin(id), arg); }
        else if (act === "unpin" && st.pinned.length) { arg = pick(st.pinned); await p.evaluate((id) => togglePin(id), arg); }
        else if (act === "cmdD" && st.live.length) { arg = pick(st.live); await openFocus(arg); await p.keyboard.press(`${M}+d`); }
        else if (act === "nest" && st.live.length) { arg = pick(st.live); await openFocus(arg); await p.keyboard.press(`Alt+${M}+ArrowRight`); }
        else if (act === "unnest" && st.nested.length) { arg = pick(st.nested); await openFocus(arg); await p.keyboard.press(`Alt+${M}+ArrowLeft`); }
        else if (act === "close" && st.live.length) { arg = pick(st.live); await p.evaluate((id) => open(id), arg); await p.keyboard.press(`${M}+w`); }
        else if (act === "reopen") { await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(`${M}+Shift+t`); }
        else if (act === "settle" && st.today.length) { arg = pick(st.today); await p.evaluate((id) => closeItem(id, { settle: true }), arg); }
        else if (act === "restore" && st.settled.length) { arg = pick(st.settled); await p.evaluate((id) => restoreSettled(id), arg); }
        else if (act === "fav" && st.live.length) { arg = pick(st.live.filter((x) => !st.tiles.includes(x)).concat(st.live).slice(0, 999)); await p.evaluate((id) => { if (!isFavTile(items[id])) toggleFav(id); }, arg); }
        else if (act === "unfav" && st.tiles.length) { arg = pick(st.tiles); await p.evaluate((id) => toggleFav(id), arg); }
        else if (act === "unfavMenu" && st.tiles.length) { arg = pick(st.tiles); await p.locator(`#favs [data-pin][data-id="${arg}"]`).click({ button: "right" }); await W(p, 80); await p.getByRole("menuitem", { name: /Remove from Favourites/ }).click(); }
        else if (act === "split" && st.live.length > 1) { const a = pick(st.live), b = pick(st.live), blank = rnd() < 0.3; arg = `${blank ? "blank" : a}|${b}`; await p.evaluate(([a, b, blank]) => { if (blank) newTab(); else open(a); splitWith(b); }, [a, b, blank]); }
        else if (act === "dragFolder" && st.live.length && st.folders.length) { const id = pick(st.live), f = pick(st.folders); arg = `${id}>${f}`; await p.evaluate(([id, f]) => { if (LIVE(items[id])) performDrop(nodeI(items[id]), { kind: "key", key: `p:${folders[f].space}:${f}`, idx: Infinity }); }, [id, f]); }
        else if (act === "undo") { const u = p.locator(".toast #undo"); if (await u.count()) { arg = "toast"; await u.click(); } else { arg = "key"; await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(`${M}+z`); } }
        else if (act === "toastUndo") { const u = p.locator(".toast #undo"); if (await u.count()) { arg = "click"; await u.click(); } else { log.push(`${i}:toastUndo(none)`); continue; } }
        else if (act === "newtab") { await p.keyboard.press(`${M}+t`); }
        else if (act === "child" && st.live.length) {
          arg = last && st.live.includes(last) && rnd() < 0.6 ? last : pick(st.live); const isPg = st.pages.includes(arg);
          await p.evaluate((id) => open(id), arg);
          if (isPg) { const q = rnd() < 0.5; await p.keyboard.press(`${M}+l`); if (q) await p.keyboard.type("why " + i); else await p.keyboard.press("Backspace"); await p.keyboard.press(`${M}+Enter`); arg += q ? ":ask" : ":ask-empty"; }
          else { await p.evaluate((id) => followUp(id), arg); arg += ":followup"; }
        }
        else if (act === "navaway" && st.pages.length) {
          arg = pick(st.keptPages.length && rnd() < 0.7 ? st.keptPages : st.pages);
          await p.evaluate((id) => open(id), arg); await p.keyboard.press(`${M}+l`); await p.keyboard.type(`example.com/r${seed}x${i}`); await p.keyboard.press("Enter");
        }
        else if (act === "folderSpace" && st.allFolders.length && st.nsp > 1) { const f = pick(st.allFolders), to = Math.floor(rnd() * st.nsp); arg = `${f}>${to}`; await p.evaluate(([f, to]) => { if (folders[f] && SPACES[to].id !== folders[f].space) moveToSpace(nodeF(folders[f]), to); }, [f, to]); }
        else if (act === "draftMove" && st.pages.length) {
          arg = pick(st.pages.filter((x) => st.nested.includes(x)).concat(st.pages));
          await p.evaluate((id) => open(id), arg);
          const ta = p.locator("#main [data-composer]");
          if (await ta.count()) { const owner = await p.evaluate(() => threadOfCur()?.id); draft = { text: `draft ${seed}-${i}`, owner }; await ta.fill(draft.text); }
          const how = pick(["dropChat", "cmdD", "nest", "unnest"]), chats = st.chats.filter((c) => c !== arg);
          arg += ":" + how;
          if (how === "dropChat" && chats.length) { const c = pick(chats); arg += ">" + c; await p.evaluate(([id, c]) => { if (LIVE(items[id]) && LIVE(items[c])) performDrop(nodeI(items[id]), { kind: "key", key: "i:" + c, idx: Infinity }); }, [arg.split(":")[0], c]); }
          else { await p.evaluate((id) => focusRowById(id), arg.split(":")[0]); await p.keyboard.press(how === "cmdD" ? `${M}+d` : how === "nest" ? `Alt+${M}+ArrowRight` : how === "unnest" ? `Alt+${M}+ArrowLeft` : `${M}+d`); }
          if (draft && (await ta.count()) && (await ta.inputValue())) { await ta.focus(); await p.keyboard.press("Enter"); }
        }
        else if (act === "backpin") {
          const id = await p.evaluate(() => { const sp = space().id; return Object.values(items).find((x) => backable(x) && (x.section === "fav" || x.space === sp))?.id || null; });
          if (!id) { log.push(`${i}:backpin(skip)`); continue; }
          arg = id; await p.evaluate((id) => open(id), id); await p.locator(`#main [data-backpin="${id}"]`).first().click();
        }
        else if (act === "space" && st.nsp > 1) { const to = (st.sp + 1 + Math.floor(rnd() * (st.nsp - 1))) % st.nsp; arg = String(to); await p.evaluate((to) => switchSpace(to, { focus: false }), to); }
        else { log.push(`${i}:${act}(skip)`); continue; }
      } catch (e) { fails.push(`${i} ${act}(${arg}) threw ${e.message.slice(0, 80)}`); }
      await p.keyboard.press("Escape").catch(() => {});
      await W(p, 90);
      log.push(`${i}:${act}${arg ? "(" + arg + ")" : ""}`);
      ACTN[act] = (ACTN[act] || 0) + 1; if (draft) ACTN["draftMove+draft"] = (ACTN["draftMove+draft"] || 0) + 1;
      if (/^[a-z]\w*$/.test(arg.split(/[:>|]/)[0]) && act !== "folderSpace" && act !== "space") last = arg.split(/[:>|]/)[0];
      const bad = await p.evaluate(INV);
      await p.evaluate(([act, arg]) => { if (S.undo && S.undo !== window.__u) { window.__u = S.undo; window.__uc = act === "backpin" ? arg : null; } }, [act, arg]);
      if (before) {
        const after = await p.evaluate(() => Object.fromEntries(Object.values(items).filter((x) => x.kind === "page").map((x) => [x.id, x.url + "|" + x.title + "|" + !!x.blank])));
        for (const id in after) if (id in before.pages && after[id] !== before.pages[id] && id !== before.allow) bad.push(`(vi) Undo changed ${id} ${before.pages[id]} → ${after[id]}`);
      }
      if (draft) {
        const leak = await p.evaluate((d) => Object.values(items).filter((x) => x.kind === "chat" && x.id !== d.owner && x.msgs.some((m) => m[0] === "you" && m[1] === d.text)).map((x) => x.id), draft);
        if (leak.length) bad.push(`(vii) ${draft.owner}'s draft was sent to ${leak.join()}`);
      }
      bad.push(...(await p.evaluate(MAINSIG)));
      const r2 = await p.evaluate(INV2, exp); exp = r2.exp; bad.push(...r2.bad);
      bad.push(...(await menuCheck(p, rnd)));
      if (allErrors.length > e0) bad.push("pageerror " + allErrors.slice(e0).join(" | "));
      if (bad.length) {
        for (const b of bad) { const c = (b.match(/^\((i|ii|iii|iv|v|vi|vii)\)/) || [, "other"])[1]; if (!CLASSES[c]) CLASSES[c] = `seed ${seed} step ${i} ${act}(${arg}): ${b}`; }
        fails.push(`${i} ${act}(${arg}): ${bad.join("; ")}`);
        if (!KEEPGOING) break;
      }
    }
    ok(`FUZZ seed ${seed}: 60 actions, all invariants hold`, !fails.length, fails.length ? fails.join(" || ") + " :: " + log.slice(-8).join(" ") : log.length + " steps");
    console.log(`FUZZ seed ${seed}: ${fails.length ? "FAIL " + fails.join(" || ") : "ok"} :: ${log.slice(-12).join(" ")}`);
    await o.ctx.close();
  }
});

console.log("FUZZ actions run: " + JSON.stringify(ACTN));
for (const c in CLASSES) console.log(`FUZZ class (${c}) first seen: ${CLASSES[c].slice(0, 260)}`);
ok("P59 zero console errors across all sessions", allErrors.length === 0, allErrors.join(" | "));
await browser.close();
const pass = res.filter((r) => r.pass).length;
for (const r of res) if (!r.pass) console.log("FAIL", r.id, r.note);
for (const r of res) if (/^B1[jkl]/.test(r.id)) console.log("INFO", r.id, r.note);
finish("probe-v2", pass, res.length, 204);
