// Checks on the source seam, with only the page and the test hooks: what the pretend agent does arrives as events, survives a reload, and an ask settled elsewhere stops needing you.
import { appUrl, launch, finish } from "./lib.js";

const url = await appUrl();
const browser = await launch();
const res = [], errors = [];
const ok = (id, pass, note = "") => res.push({ id, pass: !!pass, note: String(note).slice(0, 300) });
const step = async (id, fn) => { try { await fn(); } catch (e) { ok(id, false, "threw: " + e.message.split("\n")[0]); } };
const W = (p, ms = 250) => p.waitForTimeout(ms);
const mod = "Control";

async function open() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(url); await W(page, 400);
  return page;
}
const openChat = async (p, id) => { await p.locator(`[data-row][data-id="${id}"]`).click(); await W(p); };
const say = async (p, text) => { await p.locator("[data-composer]").click(); await p.keyboard.type(text); await p.keyboard.press("Enter"); };
// the transcript on screen: every message, and how many folded step lines
const convo = (p) => p.evaluate(() => ({ msgs: [...document.querySelectorAll("#convo [data-msg]")].map((e) => e.innerText.trim()), steps: document.querySelectorAll("#convo [data-steps-toggle]").length, working: !!document.querySelector("#convo .m-work") }));
const count = async (p) => { const t = await p.locator("[data-ask-count]").first().innerText().catch(() => ""); const m = t.match(/\d+/); return m ? Number(m[0]) : 0; };
const replies = (c, re) => c.msgs.filter((m) => re.test(m)).length;

await step("M1 a turn", async () => {
  const p = await open(); await openChat(p, "t2");
  const c0 = await convo(p);
  await say(p, "also index bookmarks"); await W(p, 200);
  const sent = await convo(p);
  ok("M1 your message shows at once and the chat is working", sent.msgs.at(-1) === "also index bookmarks" && sent.working && sent.steps === c0.steps, JSON.stringify(sent.msgs.slice(-2)));
  await W(p, 1100);
  const said = await convo(p);
  ok("M1 the agent's reply arrives from the source", /^On it\. I'm working in ~\/src\/copper-code on Personal VM/.test(said.msgs.at(-1)) && said.working && said.steps === c0.steps, said.msgs.at(-1));
  await W(p, 2800);
  const done = await convo(p);
  ok("M1 then its steps, folded, and the turn ends", done.steps === c0.steps + 1 && !done.working && done.msgs.length === c0.msgs.length + 2, JSON.stringify({ steps: done.steps, working: done.working, n: done.msgs.length - c0.msgs.length }));
  await p.context().close();
});

await step("M2 reload mid-turn", async () => {
  for (const [when, wait] of [["before the reply", 300], ["after the reply", 1400]]) {
    const p = await open(); await openChat(p, "t2");
    const c0 = await convo(p);
    await say(p, "and rank them"); await W(p, wait);
    await p.reload(); await W(p, 400);
    const back = await convo(p);
    await W(p, 4000);
    const done = await convo(p);
    ok(`M2 a reload ${when}: the turn carries on, and the agent replies once`, back.working && !done.working && done.steps === c0.steps + 1 && replies(done, /^On it\./) === 1 && done.msgs.length === c0.msgs.length + 2, JSON.stringify({ back: back.working, steps: done.steps - c0.steps, onIt: replies(done, /^On it\./), n: done.msgs.length - c0.msgs.length }));
    await p.context().close();
  }
});

await step("M3 answer, then reload", async () => {
  const p = await open(); await openChat(p, "t2");
  const id = await p.evaluate(() => window.__agent.ask({ chat: "t2", kind: "question", text: "Squash the commits?", options: ["Squash", "Keep them"] }));
  await W(p); const n0 = await count(p);
  await p.locator(`[data-askp="${id}"] [data-askin]`, { hasText: "Squash" }).first().click(); await W(p, 200);
  await p.reload(); await W(p, 500);
  const toast = await p.locator(".toast .tt").innerText().catch(() => "");
  await W(p, 1000);
  const said = await convo(p);
  ok("M3 an answer inside its Undo window at reload is final, and the agent reads it", /^Sent to Claude · “Squash”$/.test(toast) && (await count(p)) === n0 - 1 && said.msgs.at(-2) === "Squash" && said.msgs.at(-1) === "Got it. Carrying on.", JSON.stringify({ toast, last: said.msgs.slice(-2) }));
  await p.context().close();
});

await step("M4 settled elsewhere", async () => {
  const p = await open(); await openChat(p, "t2");
  const c0 = await convo(p), n0 = await count(p);
  const id = await p.evaluate(() => window.__agent.ask({ chat: "t2", kind: "question", text: "Tag the release?", options: ["Yes"] }));
  await W(p);
  const up = { n: await count(p), block: await p.locator(`[data-askp="${id}"]`).count() };
  await p.evaluate((id) => window.__agent.settle(id), id); await W(p);
  const c1 = await convo(p);
  ok("M4 an ask the source says is settled leaves the count and the transcript, with nothing sent as you", up.n === n0 + 1 && up.block === 1 && (await count(p)) === n0 && !(await p.locator(`[data-askp="${id}"]`).count()) && c1.msgs.join("|") === c0.msgs.join("|") && !(await p.locator(`[data-row][data-id="t2"] .meta.needs`).count()), JSON.stringify({ up, now: await count(p) }));
  const id2 = await p.evaluate(() => window.__agent.ask({ chat: "t2", kind: "question", text: "Delete the branch?", options: ["Yes"] }));
  await W(p);
  for (let i = 0; i < 6; i++) { await p.keyboard.press(`${mod}+j`); await W(p); if (/Delete the branch/.test(await p.locator("[data-ask]").first().innerText().catch(() => ""))) break; }
  const card = await p.locator("[data-ask]").count();
  await p.evaluate((id) => window.__agent.settle(id, "skipped"), id2); await W(p);
  ok("M4 its open card goes away with it", card === 1 && !(await p.locator("[data-ask]").count()) && (await count(p)) === n0);
  await p.reload(); await W(p, 500);
  ok("M4 and it stays settled after a reload", (await count(p)) === n0 && !(await p.locator(`[data-askp]`).count()));
  await p.context().close();
});

await step("M5 reset", async () => {
  const p = await open(); await openChat(p, "t2");
  const c0 = await convo(p);
  await say(p, "one more thing"); await W(p, 200);
  await p.keyboard.press(`${mod}+k`); await W(p); await p.keyboard.type("reset the prototype"); await W(p); await p.keyboard.press("Enter"); await W(p, 600);
  await openChat(p, "t2"); await W(p, 3800);
  const c1 = await convo(p);
  ok("M5 Reset the prototype starts over: the seed is back and no turn from before reaches it", c1.msgs.join("|") === c0.msgs.join("|") && c1.steps === c0.steps && !c1.working, JSON.stringify({ n: c1.msgs.length - c0.msgs.length, steps: c1.steps - c0.steps }));
  await p.context().close();
});

ok("M6 no console errors", errors.length === 0, errors.join(" | "));
await browser.close();
for (const r of res) if (!r.pass) console.log("  FAIL", r.id, r.note);
finish("seam", res.filter((r) => r.pass).length, res.length, 11);
