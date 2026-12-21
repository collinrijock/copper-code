// One check for each thing the December audit found, so none comes back.
import { appUrl, launch, finish } from "./lib.js";
import http from "node:http";

const url = await appUrl(), browser = await launch(), res = [];
const ok = (id, pass, note = "") => { res.push(!!pass); if (!pass) console.log("FAIL", id, "::", typeof note === "string" ? note : JSON.stringify(note)); };
const step = async (id, fn) => { try { await fn(); } catch (e) { ok(id, false, "threw " + e.message.split("\n")[0]); } };
async function open(o = {}, { clock = false, route = null } = {}) {
  const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, ...o })).newPage();
  if (clock) await p.clock.install({ time: new Date("2026-12-21T10:00:00Z") });
  if (route) await route(p);
  await p.goto(url); await p.waitForTimeout(clock ? 0 : 300);
  return p;
}
await Promise.all([
  step("1 time", async () => {
    const p = await open({}, { clock: true }); await p.waitForSelector("[data-row]", { state: "attached" });
    const today = () => p.evaluate(async () => Object.values((await import("/js/store.js")).items).filter((i) => i.section === "today").length);
    const before = await today(); await p.clock.fastForward(72 * 3600e3); await p.clock.runFor(61e3);
    ok("1 a window left open settles Today after its 24 hours", before > 3 && (await today()) === 0, { before, after: await today() });
  }),
  step("2 stop", async () => {
    const p = await open(); await p.locator('[data-row][data-id="t2"]').click();
    ok("2 no Stop while the agent is idle", !(await p.locator("[data-stop]").isVisible()));
    await p.locator("[data-composer]").fill("go"); await p.keyboard.press("Enter"); await p.waitForTimeout(200);
    ok("2 Stop shows while it works, where Send was", (await p.locator("[data-stop]").isVisible()) && !(await p.locator(".cmp .send").isVisible()));
    await p.locator("[data-composer]").fill("more"); ok("2 with words typed, both are there", (await p.locator("[data-stop]").isVisible()) && (await p.locator(".cmp .send").isVisible()));
    await p.locator("[data-stop]").click(); await p.waitForTimeout(3800);
    const s = await p.evaluate(async () => { const t = (await import("/js/store.js")).items.t2; return [t.status, t.msgs.at(-1)[1], document.querySelector("[data-composer]").value]; });
    ok("2 Stop ends the turn, nothing more arrives, and what you typed stays", s[0] === "idle" && /^Stopped/.test(s[1]) && s[2] === "more", s);
    const f = await p.evaluate(async () => { (await import("/js/chat-view.js")).chatChanged({ chat: "t2", status: "failed" }); return [document.querySelector('[data-row][data-id="t2"] .st.failed') !== null, document.querySelector(".hd-sub").innerText]; });
    ok("2 a failed chat says so on its row and in its header", f[0] && /Failed/.test(f[1]), f);
  }),
  step("3 ids", async () => {
    const p = await open(); const r = await p.evaluate(async () => {
      const s = await import("/js/store.js"), t = await import("/js/tree.js"), id = "thread:mcp:94f9:d1f5:0", f = "thread:project:x";
      s.addFolder(f, { space: "cc", name: "F", color: "#000", repo: "/x" }); s.addChat(id, { title: "T", section: "today", space: "cc", agent: "claude", ctx: 1 }); s.addPage("pg:1", { title: "P", url: "a.b", section: "today", space: "cc" });
      const a = t.moveItem("pg:1", "i:" + id), b = t.moveItem(id, `p:cc:${f}`); const spot = t.spotOf(s.items["pg:1"]); t.moveItem("pg:1", "t:cc"); t.place(s.items["pg:1"], spot);
      return [a, b, s.items["pg:1"].parent === id, s.items[id].folder === f, t.kidsOf(id).length];
    });
    ok("3 ids with colons nest, file into folders and go back", r.join() === "true,true,true,true,1", r);
  }),
  step("4 messages", async () => {
    const p = await open(); await p.evaluate(async () => (await import("/js/chat-view.js")).chatChanged({ chat: "t1", add: [["agent", '<img src=x onerror="window.pwned=1"> **b**'], ["you", '<img src=x onerror="window.pwned=1">']] })); await p.waitForTimeout(250);
    ok("4 a message can't run code or add HTML", !(await p.evaluate(() => window.pwned)) && !(await p.locator("#convo img").count()) && (await p.locator("#convo strong").count()) === 1);
    const csp = await p.evaluate(() => { const d = document.createElement("div"); d.innerHTML = '<img src="data:x" onerror="window.pwned2=1">'; document.body.append(d); return new Promise((r) => setTimeout(() => r(window.pwned2), 200)); });
    ok("4 and if one ever slipped through, the page refuses to run it", !csp);
    const ask = (h) => new Promise((r) => http.get(new URL("/api/health", url), { headers: h }, (x) => { x.resume(); r(x.statusCode); }));
    const [good, rebind, cross] = await Promise.all([ask({}), ask({ Host: "evil.example" }), ask({ Origin: "https://evil.example" })]);
    ok("4 the helper answers only its own screen", good === 200 && rebind === 403 && cross === 403, { good, rebind, cross });
  }),
  step("5 saving", async () => {
    const p = await open(); await p.evaluate(async () => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; (await import("/js/persist.js")).saveState(); }); await p.waitForTimeout(100);
    ok("5 a save that fails says so", /couldn't be saved/.test(await p.locator(".toast").innerText().catch(() => "")));
  }),
  step("6 size", async () => {
    const p = await open(); const ms = await p.evaluate(async () => {
      const s = await import("/js/store.js"), b = await import("/js/sidebar.js");
      for (let i = 0; i < 5500; i++) s.addChat("b" + i, { title: "Chat " + i, section: i < 120 ? "today" : "settled", space: "cc", agent: "claude", model: "M", effort: "high", machine: "Personal VM", ctx: 1 });
      const t = []; for (let k = 0; k < 7; k++) { const a = performance.now(); b.renderCol(); t.push(performance.now() - a); } return Math.round(t.sort((x, y) => x - y)[3]);
    });
    console.log(`INFO 6 the column redraws in ${ms} ms with 5,500 chats`); ok("6 the column redraws quickly with 5,500 chats", ms < 150, `${ms} ms`);
  }),
  step("7 engine away", async () => {
    let down = true; const p = await open({}, { route: (p) => p.route("**/js/source/demo.js", async (r) => { const x = await r.fetch(); r.fulfill({ response: x, body: !down ? await x.text() : (await x.text()).replace("load: async () => (", "load: async () => { throw new Error('offline'); }, _: async () => (") }); }) });
    ok("7 no engine: the window says so and offers to try again", /isn't answering/.test(await p.innerText("#main")) && (await p.locator("#bootretry").isVisible()));
    down = false; await p.locator("#bootretry").click(); await p.waitForSelector("[data-row]", { timeout: 6000 }).catch(() => {}); ok("7 and it starts once the engine is back", (await p.locator("[data-row]").count()) > 5);
  }),
  step("A one hand-back", async () => {
    const p = await open(); await p.evaluate(async () => { const s = await import("/js/store.js"), a = Object.values(s.asks).find((x) => x.kind === "browser"); (await import("/js/drive.js")).startDrive(s.items[a.tab], a); }); await p.waitForTimeout(300);
    const n = async () => [await p.locator("#main textarea[aria-label^='Note for']:visible").count(), await p.getByRole("button", { name: /^Hand back/ }).and(p.locator(":visible")).count()];
    ok("A while you drive there is one note box and one Hand back", (await n()).join() === "1,1", await n());
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(250); ok("A on a phone too", (await n()).join() === "1,1", await n());
  }),
  step("B names first", async () => {
    const p = await open(); await p.locator('[data-space="hb"]').click(); await p.waitForTimeout(300);
    const r = await p.evaluate(() => [...document.querySelectorAll("#scroll [data-row]")].filter((e) => e.querySelector(".meta.needs")).map((e) => { const t = e.querySelector(".t"), m = e.querySelector(".meta"), box = e.querySelector(".tm").getBoundingClientRect(); const seen = m.getBoundingClientRect().top < box.bottom - 2; return { cutForLabel: seen && t.scrollWidth > t.clientWidth, mark: !!e.querySelector(".st.waiting") }; }));
    ok("B a name is never cut to fit \"needs you\", and the mark is always there", r.length >= 3 && r.every((x) => !x.cutForLabel && x.mark), r);
  }),
  step("C replies", async () => {
    const p = await open(); await p.evaluate(async () => (await import("/js/chat-view.js")).chatChanged({ chat: "t1", add: [["agent", "## Plan\n- one\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\n" + "abc_".repeat(120) + "\n```\n" + "/long/path".repeat(40)]] })); await p.waitForTimeout(200);
    const r = await p.evaluate(() => { const c = document.querySelector("#convo"), q = (s) => c.querySelector(s), x = q(".in").getBoundingClientRect().left; return { sideways: c.scrollWidth > c.clientWidth, code: q("pre").scrollWidth > q("pre").clientWidth, bullet: q(".m-agent li").getBoundingClientRect().left - x, line: getComputedStyle(q("td")).borderBottomWidth }; });
    ok("C long code scrolls in its own box, bullets sit inside, tables have lines", !r.sideways && r.code && r.bullet >= 16 && r.line !== "0px", r);
  }),
  step("D width", async () => {
    const p = await open(); const w = () => p.evaluate(() => Math.round(document.querySelector(".chat").getBoundingClientRect().width)); const a = await w(); await p.locator('[data-row][data-id="p1"]').click(); await p.waitForTimeout(250);
    ok("D the chat keeps its width when you open its tab", a > 300 && a === (await w()), [a, await w()]);
  }),
]);
await browser.close();
finish("audit", res.filter(Boolean).length, res.length, 19);
