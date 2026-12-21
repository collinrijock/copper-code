// The T3 Code source in the real screen, against a stand-in server (fake-t3.js): sign-in, reading, live updates, sending, questions, stop, saving, and T3 going away.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { start } from "../server/index.js";
import { fakeT3 } from "./fake-t3.js";
import { launch, finish } from "./lib.js";

const res = [], ok = (id, pass, note = "") => { res.push(!!pass); if (!pass) console.log("FAIL", id, "::", JSON.stringify(note)?.slice(0, 400)); };
const browser = await launch(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 7000) => { for (const t = Date.now(); ; await wait(80)) { const v = await Promise.resolve().then(f).catch(() => null); if (v) return v; if (Date.now() - t > ms) return null; } };
/* one signed-in screen with its own T3 and its own home folder */
async function rig(fill = () => {}) {
  const t3 = await fakeT3(); fill(t3);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "copper-code-t3-")), app = await start({ port: 0, home }), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage(); p.setDefaultTimeout(5000);
  const g = { t3, home, app, ctx, p, errs: [], convo: () => p.locator("#convo").innerText(), row: (t) => p.locator("[data-row]", { hasText: t }).first(), store: (f) => p.evaluate(`import("/js/store.js").then((s) => ${f})`) };
  p.on("pageerror", (e) => g.errs.push(e.message));
  await p.goto(app.url); await p.locator("#t3url").fill(t3.url); await p.locator("[data-t3-on]").click(); await until(() => p.locator("html[data-source=t3]").count()); await p.waitForSelector("#spname .sn", { state: "attached" }); await wait(250);
  g.close = async () => { if (g.errs.length) ok("no page errors", false, g.errs); await ctx.close(); app.server.close(); app.server.closeAllConnections(); t3.close(); fs.rmSync(home, { recursive: true, force: true }); };
  return g;
}
const step = async (id, f, fill) => { let g; try { g = await rig(fill); await f(g); } catch (e) { ok(id, false, e.message.split("\n").slice(0, 2).join(" ")); } finally { await g?.close(); } };
const chat = (T, title, more) => { const t = T.add({ title, ...more }); T.say(t, "user_message", "Fix " + title); T.say(t, "command_execution", "$ npm test\nok", { title: "Ran command" }); T.say(t, "file_change", "/home/me/src/demo/a.js\n--- a/a.js\n+++ b/a.js\n", { title: "Changed files" }); T.say(t, "assistant_message", "Looking first."); T.say(t, "command_execution", "$ npm run lint", { title: "Ran command" }); T.say(t, "assistant_message", `**Done** with ${title} <img src=x onerror=alert(1)>`); return t; };

await Promise.all([
  step("read", async ({ t3, p, row, convo, home }) => {
    ok("your chats replace the sample", (await p.locator("[data-row]").count()) === 3 && (await row("Alpha").count()) && !(await row("Tabs under their chats").count()));
    ok("a subagent's chat is left out", !(await row("Helper").count()));
    ok("a chat pinned in T3 is in Pinned", (await p.locator('[data-section="pinned"] [data-row]', { hasText: "Pinned one" }).count()) === 1);
    ok("only what you open is read", new Set(t3.calls.filter(([n]) => n === "t3_thread_read").map(([, a]) => a.threadId)).size === 1);
    await row("Alpha").click(); ok("it opens with your words, its work folded in one line with what it said on the way, and its answer drawn safely", await until(async () => /Fix Alpha[\s\S]*Worked 1 min · 4 steps[\s\S]*Done with Alpha <img/.test(await convo())), await convo());
    await p.locator("[data-steps-toggle]").click(); ok("steps read as steps", /Ran\s+npm test\s+Edited\s+a\.js\s+Said\s+Looking first\.\s+Ran\s+npm run lint/.test(await p.locator(".steps").innerText()), await p.locator(".steps").innerText());
    const long = [...t3.threads.values()].find((t) => t.title === "Long"); await row("Long").click(); ok("a long message is whole, and a long chat says there is more", await until(async () => { const c = await convo(); return c.includes("END") && /Earlier messages are in T3 Code/.test(c); }), long.items.length);
    ok("the sign-in is in a file only you can read, and never reaches the page", (fs.statSync(path.join(home, "connection.json")).mode & 0o77) === 0 && !(await p.content()).includes(JSON.parse(fs.readFileSync(path.join(home, "connection.json"))).token));
  }, (T) => { chat(T, "Helper", { relationshipToParent: "subagent" }); chat(T, "Pinned one", { pinned: true }); const l = T.add({ title: "Long" }); for (let i = 0; i < 130; i++) T.say(l, "user_message", "m" + i); T.say(l, "assistant_message", "word ".repeat(9000) + "END"); chat(T, "Alpha"); }),

  step("live", async ({ t3, p, row, convo, store }) => {
    const a = [...t3.threads.values()][0]; await row("Beta").click(); await until(async () => /Done with Beta/.test(await convo()));
    await p.locator("[data-composer]").fill("and the docs"); await p.keyboard.press("Enter"); ok("your message shows at once, with Stop", /and the docs/.test(await convo()) && (await p.locator("[data-stop]").isVisible()));
    ok("T3 gets it", await until(() => a.items.at(-1).text === "and the docs"));
    { t3.say(a, "assistant_message", "Writing", { status: "running" }); ok("a reply shows as it is written", await until(async () => /Writing$/m.test(await convo()))); a.items.at(-1).text = "Writing the docs now."; a.updatedAt = new Date(Date.now() + 9e5).toISOString(); ok("and grows in place", await until(async () => { const c = await convo(); return /Writing the docs now\./.test(c) && c.split("Writing").length === 2; }), await convo()); }
    ok("your message is there once", (await convo()).split("and the docs").length === 2);
    await p.locator("[data-stop]").click(); ok("Stop stops it", await until(async () => a.status === "interrupted" && /Stopped/.test(await convo()) && !(await p.locator("[data-stop]").isVisible())));
    const today = () => p.locator("[data-section=today] [data-row] .t").allTextContents();
    const w = chat(t3, "Busy", { status: "running" }), q = chat(t3, "Asking"); t3.ask(q, [{ id: "x", header: "", question: "Which?", options: [] }]);
    ok("a question from a brand-new chat is not missed", await until(() => row("Asking").locator(".st.waiting").count()));
    w.status = "completed"; w.updatedAt = new Date(Date.now() + 9.5e5).toISOString(); ok("one that finishes is bold until you open it", await until(async () => (await row("Busy").getAttribute("class")).includes("news")));
    t3.threads.delete(w.threadId); t3.threads.delete(q.threadId); ok("ones settled in T3 leave for the Library", await until(async () => (await today()).join("|") === "Beta"), await today());
    const n = chat(t3, "Made in T3"); ok("a chat started in T3 appears", await until(() => row("Made in T3").count())); n.status = "failed"; n.updatedAt = new Date(Date.now() + 1e6).toISOString(); ok("one that fails says so", await until(() => row("Made in T3").locator(".st.failed").count()));
    t3.refuse = { t3_thread_send: "This thread is read only." }; await p.locator("[data-composer]").fill("precious words"); await p.keyboard.press("Enter");
    ok("a message T3 refuses comes back to the composer, with the reason", await until(async () => (await p.locator("[data-composer]").inputValue()) === "precious words" && /read only/.test(await p.locator(".toast").innerText())), await store("Object.values(s.items).map(i=>i.status)"));
  }, (T) => chat(T, "Beta")),

  step("start", async ({ t3, p, convo, store }) => {
    await p.evaluate(async () => (await import("/js/create.js")).startThread()); await p.locator("[data-composer]").fill("Build a thing"); await p.keyboard.press("Enter");
    await p.locator("[data-chp]", { hasText: "site" }).click(); await p.locator("[data-chgo]").click(); const t = await until(() => [...t3.threads.values()].find((x) => x.title === "Build a thing"));
    ok("a new chat starts in the project you chose, with the model shown", t?.projectId === "pj:site" && t3.calls.find(([n]) => n === "t3_thread_launch")[1].modelSelection.options[0].value === "medium", t);
    t3.say(t, "assistant_message", "Built."); t.status = "completed"; ok("its reply arrives", await until(async () => /Built\./.test(await convo()))); await wait(400);
    ok("it is one row, not two", (await store('Object.values(s.items).filter(i=>i.title==="Build a thing").length')) === 1);
    await p.reload(); await until(async () => /Built\./.test(await convo())); await p.locator("[data-composer]").fill("more"); await p.keyboard.press("Enter"); ok("after a reload it is still that chat", await until(() => t.items.at(-1).text === "more") && t3.threads.size === 1);
    await p.locator("#mdl").click(); await p.locator("[data-model]", { hasText: "Haiku" }).click(); ok("changing the model changes it in T3", await until(() => t.model === "claude-haiku-5-5"));
  }),

  step("ask", async ({ t3, p, row, convo }) => {
    const t = [...t3.threads.values()][0];
    ok("a question waiting before you opened the app is there", await until(async () => /2 need you/.test(await p.locator("#spname").innerText())));
    await p.keyboard.press("Control+j"); ok("its choices show, with what each means", (await p.locator("[data-ask-option]").count()) === 4 && /Slower/.test(await p.locator("[data-ask-option]").nth(3).getAttribute("title")));
    await p.keyboard.type("4"); await p.keyboard.press("Enter"); await wait(300); ok("a digit picks, and nothing goes while you can undo", !t3.answers); await p.keyboard.press("Control+j"); await until(async () => /Which regions/.test(await p.locator("[data-ask]").innerText()));
    await p.keyboard.type("EU, us"); await p.keyboard.press("Enter"); ok("a request with two questions goes back once, whole", await until(() => t3.answers, 9000) && JSON.stringify(t3.answers) === '{"db":"four","regions":["eu","us"]}', t3.answers);
    await row("Gamma").click(); ok("the chat shows both answers and carries on", await until(async () => /Which database\?[\s\S]*four[\s\S]*Which regions[\s\S]*eu, us[\s\S]*carrying on/i.test(await convo())), await convo());
    t3.ask(t, [{ id: "x", header: "", question: "Still there?", options: [] }]); await until(async () => /1 needs you/.test(await p.locator("#spname").innerText())); t.request = null; t.waitingForInput = false; t.status = "completed"; t.updatedAt = new Date(Date.now() + 2e6).toISOString(); ok("one answered in T3 stops needing you", await until(async () => !/needs you/.test(await p.locator("#spname").innerText())));
    t.waitingForInput = true; t.status = "running"; t.updatedAt = new Date(Date.now() + 3e6).toISOString(); ok("a permission request says where to answer it", await until(async () => /waiting for a permission/.test(await convo())));
  }, (T) => T.ask(chat(T, "Gamma"), [{ id: "db", header: "DB", question: "Which database?", options: ["one", "two", "three", "four"].map((l, i) => ({ label: l, description: i === 3 ? "Slower" : l, value: l })) }, { id: "regions", header: "R", question: "Which regions?", multiSelect: true, options: ["EU", "US"].map((l) => ({ label: l, description: l, value: l.toLowerCase() })) }])),

  step("keep", async ({ t3, p, ctx, app, home, store }) => {
    const id = [...t3.threads.keys()][0], file = path.join(home, "state.json");
    await p.evaluate(async (id) => { const s = await import("/js/store.js"), t = await import("/js/tree.js"); s.addPage("pg", { title: "Docs", url: "a.example", section: "today", space: s.space().id }); t.moveItem("pg", "i:" + id); (await import("/js/moves.js")).togglePin(id); s.items[id].draft = ""; s.S.drafts[id] = "half a thought"; (await import("/js/persist.js")).saveSoon(); }, id); await until(() => fs.existsSync(file) && fs.readFileSync(file, "utf8").includes("half a thought"));
    ok("the layout is on disk, without your messages", !fs.readFileSync(file, "utf8").includes("Done with"));
    const q = await ctx.newPage(); await q.goto(app.url); await q.waitForTimeout(700); const seen = await q.evaluate(async (id) => { const { items } = await import("/js/store.js"); return [items.pg?.parent === id, items[id].section, document.querySelector("[data-composer]")?.value]; }, id);
    ok("another window has it: the tab under its chat, the pin, the draft", seen.join() === "true,pinned,half a thought", seen);
    ok("the first window steps back", await until(async () => /another window/.test(await p.locator("#awaybar").innerText()))); const before = fs.readFileSync(file, "utf8"); await p.evaluate(async () => { const s = await import("/js/store.js"); s.SPACES[0].name = "Stale"; (await import("/js/persist.js")).saveState(); }); await wait(300); ok("and can't write over the newer one", !fs.readFileSync(file, "utf8").includes("Stale"), before.length);
    await q.close(); await p.locator("[data-here]").click(); await wait(600); t3.down = true; ok("T3 going away is said", await until(async () => /isn't answering/.test(await p.locator("#awaybar").innerText()), 9000));
    const kept = fs.readFileSync(file, "utf8"); await p.reload(); ok("a start without T3 says so", await until(async () => /T3 Code isn't answering/.test(await p.innerText("#main")))); await wait(400); ok("and leaves your layout alone", fs.readFileSync(file, "utf8") === kept);
    t3.down = false; ok("it comes back by itself", await until(async () => (await store("s.items.pg?.parent")) === id, 9000)); t3.tokens.clear(); ok("a sign-in that ended offers to connect again", await until(() => p.locator("[data-signin]").isVisible(), 9000));
    await p.locator("[data-signin]").click(); ok("with the address already filled in", await until(async () => (await p.locator("#t3url").inputValue()) === t3.url));
  }, (T) => chat(T, "Delta")),

  step("pages", async ({ t3, p, row, store }) => {
    const t = [...t3.threads.values()][0], under = () => p.locator(".kids [data-row] .t").allTextContents();
    ok("a chat's pull request is a tab under it", await until(async () => (await under()).join() === "demo #12"), await under());
    t3.say(t, "dynamic_tool", '{"toolName":"mcp__t3-code__preview_open","input":{"url":"http://localhost:5173/"},"output":[]}', { title: "Open" }); t3.say(t, "command_execution", "$ copper open https://docs.example/guide", { title: "Ran" }); t3.say(t, "dynamic_tool", '{"toolName":"WebFetch","input":{"url":"https://only.read/x"}}', { title: "Fetch" }); await row("Epsilon").click();
    ok("pages it opened join it, ones it only read don't", await until(async () => (await under()).join() === "demo #12,localhost:5173,docs.example"), await under());
    await p.evaluate(async () => { const { items } = await import("/js/store.js"); (await import("/js/close.js")).closeItem(Object.values(items).find((i) => i.url === "docs.example/guide").id); }); t3.say(t, "assistant_message", "again"); await wait(1200); ok("one you close stays closed", (await under()).join() === "demo #12,localhost:5173", await under());
    await p.evaluate(async () => (await import("/js/create.js")).askAbout(Object.values((await import("/js/store.js")).items).find((i) => i.url?.includes("/pull/12")).id, "What changed?")); if (await p.locator("[data-chgo]").count()) await p.locator("[data-chgo]").click();
    const about = await until(() => [...t3.threads.values()].find((x) => x.title === "What changed?")); ok("a chat about a page tells the agent which page", /^What changed\?\n\n\(About this page: https:\/\/github\.com\/me\/demo\/pull\/12\)$/.test(about?.items[0].text), about?.items[0].text); await wait(1500); ok("and shows only your words, once", (await p.locator("#convo .m-you").allInnerTexts()).join() === "What changed?", await p.locator("#convo .m-you").allInnerTexts());
  }, (T) => { const t = chat(T, "Epsilon"); t.pullRequests = [{ url: "https://github.com/me/demo/pull/12" }]; }),

  step("copper", async ({ p, ctx, app, store, row }) => {
    const E = (url, title, o) => ({ url: "https://" + url, title, ...o }), at = Date.now() / 1000, dir = fs.mkdtempSync(path.join(os.tmpdir(), "copper-")); process.env.COPPER_HOME = dir;
    fs.writeFileSync(path.join(dir, "groups.json"), JSON.stringify({ groups: [{ id: "g1", name: "Work", hue: 0.6 }, { id: "g2", name: "Work › Specs", hue: 0.6 }] }));
    const session = JSON.stringify({ active: 0, space: "s1", spaces: [{ id: "s2", name: "🌿 Site", hue: 0.36 }, { id: "s1", name: "Home", icon: "🏠", hue: 0.6 }], pins: [E("mail.example/", "Mail", { pin: "m" })], tabs: [E("a.example/", "Plan", { space: "s1", saved: true, group: "g1" }), E("b.example/", "Spec", { space: "s1", saved: true, group: "g2" }), E("c.example/", "Loose", { space: "s1" }), E("d.example/", "Newest", { space: "s1", saved: false, seen: at + 60 }), E("e.example/", "Older", { space: "s1", saved: false, seen: at - 7200 }), E("f.example/", "Site home", { space: "s2" }), { url: "about:blank", title: "" }, E("mail.example/", "Mail", { pin: "m", space: "s1" })] }); fs.writeFileSync(path.join(dir, "session.json"), session);
    await p.evaluate(() => localStorage.removeItem("cc-copper")); await p.reload(); await until(async () => /Copper has 7 tabs/.test(await p.locator(".toast").innerText())); ok("Copper's tabs are offered, not taken", (await p.locator('[data-kind="page"]').count()) === 0); await p.locator("#tgo").click();
    const shape = () => store('({ sp: s.SPACES.map((x) => x.emoji + x.name + x.wash).join(), fav: Object.values(s.items).filter((i) => i.section === "fav").map((i) => i.title).join(), pin: Object.values(s.items).filter((i) => i.section === "pinned").map((i) => i.title + ":" + (s.folders[i.folder]?.name || "-")).join(), up: Object.values(s.folders).map((f) => f.name + "<" + (s.folders[f.parent]?.name || "-")).join() })');
    await until(async () => (await shape()).fav); const g = await shape();
    ok("Spaces, favourites and nested folders come over, your Space first", g.sp === "🏠Homehb,🌿Sitest" || g.sp === "🏠Homesk,🌿Sitest", g); ok("saved tabs keep their folders", g.fav === "Mail" && g.pin === "Plan:Work,Spec:Specs,Loose:-,Site home:-" && g.up === "Work<-,Specs<Work", g);
    ok("tabs and chats share Today, last used first", (await p.locator("[data-section=today] [data-row] .t").allTextContents()).join() === "Newest,Zeta,Older", await p.locator("[data-section=today] [data-row] .t").allTextContents());
    await p.locator("#setbtn").click(); await p.locator("[data-copper]").click(); ok("doing it twice adds nothing", await until(async () => /already here/.test(await p.locator(".toast").innerText())) && JSON.stringify(await shape()) === JSON.stringify(g)); ok("Copper's own file is untouched", fs.readFileSync(path.join(dir, "session.json"), "utf8") === session);
    delete process.env.COPPER_HOME; fs.rmSync(dir, { recursive: true, force: true });
  }, (T) => chat(T, "Zeta")),

  (async () => { // the sign-in itself, refused
    const t3 = await fakeT3(), home = fs.mkdtempSync(path.join(os.tmpdir(), "copper-code-t3-")), app = await start({ port: 0, home }), p = await (await browser.newContext()).newPage(), says = () => p.locator("[data-popover=settings]").innerText(), go = async (u) => { await p.locator("#t3url").fill(u); await p.locator("[data-t3-on]").click(); };
    try {
      await p.goto(app.url); await go("http://10.0.0.9:3773"); ok("a sign-in never goes over plain http to another machine", await until(async () => /https/.test(await says()))); await go(app.url); ok("an address with no T3 Code says so", await until(async () => /no T3 Code/.test(await says())));
      t3.deny = true; await go(t3.url); ok("not approving it says so, and the sample stays", await until(async () => /not approved/.test(await says())) && !fs.existsSync(path.join(home, "connection.json")));
      const r = await fetch(app.url + "/api/connect/callback?code=x&state=y", { redirect: "manual" }); ok("a sign-in nobody started is refused", /expired/.test(decodeURIComponent(r.headers.get("location"))) && !fs.existsSync(path.join(home, "connection.json")));
      const x = await fetch(app.url + "/api/connect", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "{}" }); ok("only JSON from the screen is heard", x.status === 415);
    } catch (e) { ok("sign-in", false, e.message.split("\n")[0]); }
    app.server.close(); app.server.closeAllConnections(); t3.close(); fs.rmSync(home, { recursive: true, force: true });
  })(),
]);
await browser.close();
finish("t3", res.filter(Boolean).length, res.length, 58);
