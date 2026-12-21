// December audit (A): while the hand-back bar is on screen it is the one place to hand a tab back, so the ask's block beside it is one line. Adjusted: X3 Y6 Z1 Z6 Z9 FV10 drive from the bar, the card, or a window too narrow for the bar, where the block still has everything.
// final-v3 probe (final polish after the council passed V3C5): everything in the V3C5 probe, plus the FV steps (one or more checks per final item 1–13).
// Adjusted: Z7 (at 390px the arrival chip is the small one when its block is in view, item 9; the big chip's room is checked at 760px), Z9 (a hand-back note with no ask is held until the Undo window closes, item 6),
// YN dark (the first answer is a solid primary again, item 8). Nothing removed.
// V3C5 probe (round 5): everything in the V3C4 probe except the composer-chip checks, which the round-5 rule removes ("an ask is answered only in its own place").
// Removed: the whole Y1 step (composer "Answering" chip, 41 checks), INV (y), hooks (t) (u) (w) on the composer, fuzz actions chipOff and chipSwitch.
// Adjusted: C18 (Open chat lands in the ask's block), F3 (a composer reply is a plain message), fuzz openChat / composer / cmpSend / hooked (v).
// Added: Z1–Z7 (one or more checks per round-5 item), INV (y1)–(y5), hooks (A) (B) (F), fuzz actions blockAnswer, openChat (block), zField, driveComposer, composerAsk.
// Round 5b (one text per browser ask: the card reply, the block reply and the hand-back note are views of it). Adjusted: X1 X3 Y2 Y3 Z1 Z5 Z6 and the fuzz read the ask's draft where they read hbNote / drive.note;
// X3 and Z1 (digits are note text while you drive), Y2 (the reply typed before a takeover is the note), fuzz pickDraft / blockAnswer / openChat (⏎ in a driven ask's reply hands back; Undo returns to the drive), fuzz takeover (digit only before driving).
// Replaced: the per-step (r) note check and NOTE_EDITS by a hook (r): an ask's text changes only by typing, dictating or undoing in one of its views. Added: Z9, INV (C) for the note, hook (G).
// V3C4 probe (round 4): everything in the V3C3 probe, plus the Y steps (one or more checks per round-4 item 1–8 and the nits) and a wider fuzz (invariants (t)–(x)).
// Round-4 adjustments to V3C3 checks: A1 B10 G13 I3 R8 X9 (chip wording "N here · M elsewhere"), F3 (composer answer is undoable), R5 ×2 and X-nit (Waits-for-⏎ badge only with auto-send on; Settings wording), R10 (countdown line), X3 (Back to the tab beside the chat).
// V3C3 probe (round 3): everything in the V3C2 probe, plus one or more checks per round-3 item (X1–X12 and the nits), run once per auto-send mode (AUTOSEND=3s|never).
// Countdown, Undo-window and arrival-chip waits move the prototype's clock (T) instead of sleeping; waits on real timers (agent replies, demo voice, ordinary toasts) still sleep (W).
// V3C2 probe (round 2): everything in the V3C probe, plus one or more checks per round-2 item (R1–R13) and a wider fuzz.
// V3C probe: asks (chip, card, push-to-talk, hand-back), folded steps, carry-over bugs from V2C6, and a 5-seed fuzz.
import { appUrl, outDir, launch, finish, mine as myPart } from "./lib.js";
const MODE = process.env.AUTOSEND === "never" ? "never" : "3s", AUTO = MODE === "3s"; // the Settings value every session starts with, unless a step asks for one
const URL = await appUrl();
const OUT = outDir(`probe-asks-${MODE}`);
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const res = [], allErrors = [];
const ok = (id, pass, note = "") => res.push({ id, pass: !!pass, note: String(note).slice(0, 260) });
const browser = await launch({ probe: true });
async function open(o = {}) {
  const ctx = await browser.newContext({ viewport: { width: o.w || 1440, height: o.h || 900 }, colorScheme: o.scheme || "light", reducedMotion: o.motion || "no-preference", deviceScaleFactor: o.dpr || 1 });
  // Settings value first (once per tab, so a change made by a check survives its own reload); "default" leaves it to the prototype's constant. sr: a SpeechRecognition the test drives
  await ctx.addInitScript(([auto, sr]) => {
    // window.name marks the tab, so a reload touches no storage at document start (under heavy load that raced the old page's save-on-pagehide)
    if (location.protocol !== "about:" && window.name !== "probe") { window.name = "probe"; try { if (auto !== "default") localStorage.setItem("cc-autosend", auto === "never" ? "0" : "3"); } catch (e) {} }
    if (sr) window.SpeechRecognition = class { start() { window.__sr = this; setTimeout(() => this.onstart && this.onstart(), 0); } stop() { setTimeout(() => this.onend && this.onend(), 0); } emit(list) { const results = list.map(([t, fin]) => Object.assign([{ transcript: t }], { isFinal: !!fin })); this.onresult && this.onresult({ results }); } };
  }, [o.auto || MODE, !!o.sr]);
  const page = await ctx.newPage(); page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => allErrors.push(e.message));
  page.on("console", (m) => m.type() === "error" && allErrors.push(m.text()));
  await page.goto(URL); await page.waitForTimeout(300);
  return { ctx, page };
}
const step = async (id, fn) => { if ((ONLY && !ONLY.test(id)) || (id !== "FUZZ" && !myPart())) return; try { await fn(); } catch (e) { ok(id, false, "threw " + e.message.split("\n")[0] + (process.env.STACK ? " @ " + (e.stack.match(/probe-asks.js:\d+/g) || []).join() : "")); } };
const W = (p, ms = 200) => p.waitForTimeout(ms);
const T = async (p, ms) => { await p.evaluate((ms) => { window.__clock.advance(ms); }, ms); await p.waitForTimeout(60); }; // move the prototype's clock: countdown, Undo window, arrival chip
const setAuto = (p, on) => p.evaluate((on) => { S.autoSend = on ? 3 : 0; localStorage.setItem("cc-autosend", S.autoSend); hintPaint(); }, on);
const IDLE = (auto) => (auto ? "Hold Alt+Space to talk · sends 3 s after you let go" : "Hold Alt+Space to talk · ⏎ sends");
// a dictated reply to an ordinary question, after release: the countdown sends it (3s) or you press ⏎ (never)
const sendSpoken = async (p) => { if (await p.evaluate(() => CD.on)) await T(p, 6100); else { await p.keyboard.press("Enter"); await W(p, 150); } };
const M = "Control";
const shot = (p, name) => p.screenshot({ path: OUT + name });
const count = async (p) => { const t = await p.locator("[data-ask-count]").first().innerText().catch(() => ""); const m = t.match(/\d+/); return m ? +m[0] : 0; };
const real = (p) => p.evaluate(() => Object.values(asks).filter((a) => a.state === "pending" && LIVE(items[a.chat]) && rootOf(items[a.chat]).section !== "fav" && items[a.chat].space === space().id).length);
const raise = (p, o) => p.evaluate((o) => window.__agent.ask(o), o);
const vis = (p, sel) => p.locator(sel).first().isVisible().catch(() => false);
const hold = async (p) => { await p.keyboard.down("Alt"); await p.keyboard.down("Space"); };
const release = async (p) => { await p.keyboard.up("Space"); await p.keyboard.up("Alt"); };
const say = (p, t) => p.evaluate((t) => window.__dictate(t), t);
const reply = (p) => p.locator("[data-ask-reply]").first();
const cardText = (p) => p.locator("[data-ask]").first().innerText().catch(() => "");
const msgsOf = (p, id) => p.evaluate((id) => items[id].msgs.filter((m) => m[0] === "you").map((m) => m[1]), id);
const rect = (p, sel) => p.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length && x.getBoundingClientRect().width && getComputedStyle(x).visibility !== "hidden"); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; }, sel);
const hit = (a, b) => a && b && a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y;
const mark = (p) => p.evaluate(() => { window.__ae = document.activeElement; return { tag: document.activeElement.tagName, v: document.activeElement.value ?? null, s: document.activeElement.selectionStart ?? null }; });
const same = (p) => p.evaluate(() => ({ same: document.activeElement === window.__ae, v: document.activeElement.value ?? null, s: document.activeElement.selectionStart ?? null }));
const Q1 = { kind: "question", text: "Ship the fix to main, or open a PR first?", options: ["Open a PR", "Ship to main", "Hold off"] };

await step("A load", async () => {
  const { ctx, page: p } = await open();
  const n = await count(p), chip = await p.locator("[data-akchip]").innerText();
  ok("A1 first load: asks are a compact chip with a count, no open card", n === 1 && /1 here · 4 elsewhere/.test(chip.replace(/\s+/g, " ")) && !(await vis(p, "[data-ask]")) && !(await p.locator(".akchip.big").count()), `${n} | ${chip.replace(/\n/g, " ")}`);
  ok("A2 the chip did not take focus", await p.evaluate(() => !document.querySelector("#akdock").contains(document.activeElement)));
  const rows = await p.evaluate(() => ({ rows: [...document.querySelectorAll("#scroll [data-row] .meta.needs")].filter((e) => e.textContent === "needs you").length, tiles: document.querySelectorAll("#favs .pdot.waiting").length }));
  ok("A3 the count matches reality: one row in this Space says needs you; the Favourite that waits keeps its ring", n === (await real(p)) && rows.rows === n && rows.tiles === 1, JSON.stringify(rows));
  ok("A4 another Space with asks shows a ring on its chip, named for screen readers", (await p.locator('[data-space="hb"] .pdot.waiting').count()) === 1 && /3 need you/.test(await p.locator('[data-space="hb"]').getAttribute("aria-label")), await p.locator('[data-space="hb"]').getAttribute("aria-label"));
  await p.locator('[data-row][data-id="phn"]').click(); await W(p, 250);
  await shot(p, "extra-ask-01-chip-compact.png");
  await p.evaluate(() => cardOpen(Object.values(asks).find((x) => x.chat === "tm").id)); await W(p, 150);
  const fav = await p.locator("[data-ask] .ak-hd").innerText();
  await p.keyboard.press("1"); await p.keyboard.press("Enter"); await W(p, 250);
  ok("A5 a Favourite's ask is not in a Space's count, but the card reaches it, says Favourites, and answering clears its ring", /Favourites/.test(fav) && (await count(p)) === 1 && (await p.locator("#favs .pdot.waiting").count()) === 0 && (await msgsOf(p, "tm")).includes("Yes, queue it"), fav.replace(/\s+/g, " "));
  await ctx.close();
});

await step("B arrival", async () => {
  const { ctx, page: p } = await open();
  // composer of another chat
  await p.locator('[data-row][data-id="t1"]').click(); await W(p);
  await p.locator("[data-composer]").click(); await p.keyboard.type("half a thought here"); await p.keyboard.press("ArrowLeft"); await p.keyboard.press("ArrowLeft");
  let b = await mark(p); const n0 = await count(p);
  await raise(p, { chat: "t2", ...Q1 }); await W(p, 400);
  let a = await same(p);
  ok("B1 arrival while typing in the composer: same element, same text, same caret", a.same && a.v === b.v && a.s === b.s && b.tag === "TEXTAREA", JSON.stringify([b, a]));
  const chip = await p.locator(".akchip.big").innerText().catch(() => "");
  ok("B2 the chip names the chat and shows the question", /⌘K searches open tabs/.test(chip) && /Ship the fix to main/.test(chip), chip.replace(/\n/g, " | "));
  const live = await p.evaluate(() => { const e = document.querySelector("#asklive"); return { t: e.textContent, live: e.getAttribute("aria-live"), role: e.getAttribute("role") }; });
  ok("B3 announced through aria-live, counted in the header", /Ship the fix to main/.test(live.t) && live.live === "polite" && (await count(p)) === n0 + 1, JSON.stringify(live).slice(0, 200));
  await shot(p, "extra-ask-02-chip-arrived.png");
  // the chat on screen: its own ask arrives while typing in its composer
  await raise(p, { chat: "t1", kind: "question", text: "Use the dev build or the release build for the README screenshot?", options: ["Dev build", "Release build"] }); await W(p, 400);
  a = await same(p);
  ok("B4 an ask for the chat on screen keeps the composer, its text and caret", a.same && a.v === b.v && a.s === b.s && (await p.locator('#convo [data-askp] [data-askin]').count()) === 2, JSON.stringify(a));
  // field
  await p.keyboard.press(`${M}+l`); await p.keyboard.type("webk"); await W(p, 150);
  b = await mark(p);
  await raise(p, { chat: "t3", kind: "question", text: "Force-push the rebase?", options: ["Yes"] }); await W(p, 400);
  a = await same(p);
  ok("B5 arrival while typing in the field: focus, text and suggestions stay", a.same && a.v === "webk" && (await vis(p, "#sugg")), JSON.stringify(a));
  await p.keyboard.press("Escape"); await p.keyboard.press("Escape");
  // palette
  await p.keyboard.press(`${M}+k`); await p.keyboard.type("arc"); await W(p, 150);
  b = await mark(p);
  await raise(p, { chat: "h2", kind: "question", text: "Keep the old lobby scene as a fallback?", options: ["Keep it", "Delete it"] }); await W(p, 400);
  a = await same(p);
  ok("B6 arrival while typing in the palette: focus and text stay, palette stays open", a.same && a.v === "arc" && (await vis(p, "[data-palette]")), JSON.stringify(a));
  await p.keyboard.press("Escape"); await W(p);
  const chip2 = await p.locator(".akchip.big").innerText().catch(() => "");
  ok("B7 an ask from another Space reaches you here, marked with its Space, and is not in this Space's count", /Port lobby UI/.test(chip2) && /🎲/.test(chip2) && (await count(p)) === (await real(p)) && (await count(p)) === n0 + 3 && /elsewhere/.test(await p.evaluate(() => { A.feat = null; renderDock(); return document.querySelector("[data-akchip]").innerText; })), chip2.replace(/\n/g, " | ") + " count " + (await count(p)));
  // a row has focus
  await p.evaluate(() => focusRowById("t5")); b = await mark(p);
  await raise(p, { chat: "t5", kind: "question", text: "Migrate old session files now?", options: ["Yes", "Later"] }); await W(p, 400);
  ok("B8 arrival while a sidebar row has focus: the same row keeps focus", await p.evaluate(() => document.activeElement?.dataset.id === "t5" && document.activeElement.matches("[data-row]")));
  // mid-rename
  await p.evaluate(() => { S.renaming = "f-cu"; renderCol(); }); await p.keyboard.type("Copper browser");
  await raise(p, { chat: "t3", kind: "question", text: "Delete the old branch?", options: ["Yes"] }); await W(p, 500);
  const ren = await p.evaluate(() => ({ v: document.querySelector("#fren")?.value, f: document.activeElement?.id }));
  ok("B9 arrival while renaming a folder: the name being typed survives and the count still moves", ren.v === "Copper browser" && ren.f === "fren" && (await count(p)) === (await real(p)), JSON.stringify(ren));
  await p.keyboard.press("Enter"); await W(p, 600);
  ok("B10 the big chip settles back to the compact count after 12 seconds", await (async () => { await T(p, 12200); return (await p.locator(".akchip.big").count()) === 0 && /need you|\d here/.test(await p.locator("[data-akchip]").innerText()); })());
  await ctx.close();
});

await step("C card", async () => {
  const { ctx, page: p } = await open();
  await p.locator('[data-row][data-id="t1"]').click(); await W(p);
  await p.locator("[data-composer]").click();
  await raise(p, { chat: "t2", ...Q1 }); await W(p, 300);
  await p.locator("[data-akchip]").click(); await W(p, 300);
  const d = await p.evaluate(() => { const c = document.querySelector("[data-ask]"); return { role: c.getAttribute("role"), label: c.getAttribute("aria-label"), desc: !!document.getElementById(c.getAttribute("aria-describedby")), foc: document.activeElement.hasAttribute("data-ask-reply"), opts: [...c.querySelectorAll("[data-ask-option]")].map((o) => o.innerText.replace(/\s+/g, " ").trim()), mic: c.querySelector("[data-ask-mic]").getAttribute("aria-pressed"), later: !!c.querySelector("[data-ask-later]"), open: !!c.querySelector("[data-ask-open]"), txt: c.innerText }; });
  ok("C1 clicking the chip opens the card: dialog, labelled, focus in the reply", d.role === "dialog" && /Claude needs a decision: ⌘K searches open tabs/.test(d.label) && d.desc && d.foc, JSON.stringify([d.role, d.label, d.foc]));
  ok("C2 the card has the question, the chat, up to 3 answers with 1/2/3, mic, Later and Open chat", /Ship the fix/.test(d.txt) && /⌘K searches open tabs/.test(d.txt) && d.opts.join("|") === "1 Open a PR|2 Ship to main|3 Hold off" && d.mic === "false" && d.later && d.open, d.opts.join("|"));
  await shot(p, "extra-ask-03-card.png");
  // ⌘J cycling
  const seen = [];
  for (let i = 0; i < 7; i++) { seen.push(await p.evaluate(() => document.querySelector("[data-ask]").dataset.askid + ":" + document.querySelector("#ak-nav span")?.textContent)); await p.keyboard.press(`${M}+j`); await W(p, 150); }
  const ids = seen.map((x) => x.split(":")[0]);
  ok("C3 Ctrl+J cycles through every ask and wraps, with focus kept in the reply", new Set(ids.slice(0, 6)).size === 6 && ids[6] === ids[0] && (await p.evaluate(() => document.activeElement.hasAttribute("data-ask-reply"))), seen.join(" "));
  await p.locator("[data-ask-prev]").click(); await W(p, 150);
  const back = await p.evaluate(() => document.querySelector("[data-ask]").dataset.askid);
  await p.locator("[data-ask-next]").click(); await W(p, 150);
  ok("C4 ‹ › step between asks", back === ids[0] && (await p.evaluate(() => document.querySelector("[data-ask]").dataset.askid)) === ids[1], back);
  await p.locator("[data-ask-prev]").click(); await W(p, 150);
  // 1/2/3
  const n0 = await count(p);
  await reply(p).focus(); await p.keyboard.press("2"); await W(p, 300);
  const c5 = await p.evaluate(() => ({ hl: [...document.querySelectorAll(".ak-o.hl")].map((x) => x.innerText.replace(/\s+/g, " ")).join("|"), hint: document.querySelector("#ak-hint").innerText, card: !!document.querySelector("[data-ask]") }));
  ok("R2 a lone 2 sends nothing: it highlights the second answer and the line reads ⏎ to send", c5.card && c5.hl === "2 Ship to main" && /⏎ to send “Ship to main”/.test(c5.hint) && (await count(p)) === n0 && !(await msgsOf(p, "t2")).includes("Ship to main"), JSON.stringify(c5));
  await p.keyboard.press("Enter"); await W(p, 300);
  ok("C5 with an empty reply, 2 then Enter picks the second answer", (await msgsOf(p, "t2")).includes("Ship to main") && (await count(p)) === n0 - 1 && !(await vis(p, "[data-ask]")), (await msgsOf(p, "t2")).join("|"));
  const f1 = await p.evaluate(() => document.activeElement?.matches("[data-composer]"));
  ok("C6 after answering, focus goes back to where you were (the composer)", f1);
  ok("C7 an answer shows a toast with Undo", /Sent to Claude · “Ship to main”/.test(await p.locator(".toast .tt").innerText()) && (await vis(p, ".toast #undo")), await p.locator(".toast").innerText().catch(() => ""));
  await p.locator(".toast #undo").click(); await W(p, 300);
  ok("C8 Undo pulls the answer back and reopens the ask", (await count(p)) === n0 && /Ship the fix/.test(await cardText(p)) && !(await msgsOf(p, "t2")).includes("Ship to main"));
  // digits type when the reply has text
  await reply(p).focus(); await p.keyboard.type("v2 first"); await W(p, 100);
  ok("C9 digits type normally once the reply has text", (await reply(p).inputValue()) === "v2 first" && (await count(p)) === n0, await reply(p).inputValue());
  // Later keeps the draft with its ask
  await p.keyboard.press("Escape"); await W(p, 200);
  ok("C10 Esc is Later: card away, still counted, focus back in the composer", !(await vis(p, "[data-ask]")) && (await count(p)) === n0 && (await p.evaluate(() => document.activeElement?.matches("[data-composer]"))));
  await p.keyboard.press(`${M}+j`); await W(p, 200);
  ok("C11 Ctrl+J comes back to the ask you put away, with its draft", /Ship the fix/.test(await cardText(p)) && (await reply(p).inputValue()) === "v2 first", await reply(p).inputValue());
  // typed reply
  await reply(p).fill(""); await p.keyboard.press("Enter"); await W(p, 150);
  ok("C12 Enter on an empty reply sends nothing and says what to do", (await count(p)) === n0 && /Type a reply/.test(await p.locator("#ak-hint").innerText()), await p.locator("#ak-hint").innerText());
  await p.keyboard.type("Open a PR, and add Astra as reviewer"); await p.keyboard.press("Enter"); await W(p, 300);
  ok("C13 typing a reply and pressing Enter answers the chat", (await msgsOf(p, "t2")).includes("Open a PR, and add Astra as reviewer") && (await count(p)) === n0 - 1 && (await p.evaluate(() => items.t2.status)) === "working", (await msgsOf(p, "t2")).join("|"));
  await p.locator('[data-row][data-id="t2"]').click(); await W(p, 250);
  const qa = await p.evaluate(() => { const q = document.querySelector("#convo .m-qa"); return q ? { q: q.querySelector(".qa-q").innerText, a: q.querySelector("[data-msg]").innerText } : null; });
  ok("C14 the answered ask stays in the transcript as a quiet question-and-answer pair", qa && /Claude asked: Ship the fix to main/.test(qa.q) && /Open a PR, and add Astra/.test(qa.a), JSON.stringify(qa));
  await T(p, 5000); await W(p, 900 + 2700 + 150);
  const after = await p.evaluate(() => ({ st: items.t2.status, last: items.t2.msgs.slice(-3).map((m) => m[0] + ":" + String(m[1]).slice(0, 20)), toast: !!document.querySelector(".toast"), undo: !!S.undo }));
  ok("C15 when the Undo window closes the agent reads it and carries on; no done pop-up", after.st === "idle" && /agent:Got it/.test(after.last.join("|")) && !after.toast && !after.undo && !/done/i.test(await p.locator("#live").innerText()), JSON.stringify(after));
  // header button opens the next ask and Esc returns focus to it
  await p.locator("#needs").focus(); await p.keyboard.press("Enter"); await W(p, 250);
  const o1 = await vis(p, "[data-ask]");
  await p.keyboard.press("Escape"); await W(p, 200);
  ok("C16 the header's N need you opens the next ask, and Esc returns focus to it", o1 && (await p.evaluate(() => document.activeElement?.id === "needs")));
  // Later button; Open chat
  await p.keyboard.press(`${M}+j`); await W(p, 200);
  const nb = await count(p);
  await p.locator("[data-ask-later]").click(); await W(p, 200);
  ok("C17 Later puts it away without losing it", !(await vis(p, "[data-ask]")) && (await count(p)) === nb && (await vis(p, "[data-akchip]")));
  await p.keyboard.press(`${M}+j`); await W(p, 200);
  const who = await p.evaluate(() => asks[document.querySelector("[data-ask]").dataset.askid].chat);
  await p.keyboard.type("draft for the chat"); await p.keyboard.press(`${M}+Enter`); await W(p, 300);
  const oc = await p.evaluate(() => { const ae = document.activeElement, blk = ae?.closest?.("[data-askp]"); return { cur: S.cur, foc: !!blk && ae.matches(".ak-rp"), chat: blk ? asks[blk.dataset.askp].chat : null, v: ae?.value, cmp: document.querySelector("#main [data-composer]")?.value, card: A.open, inline: document.querySelectorAll("#convo [data-askp]").length }; });
  ok("C18 (adjusted in round 5) Open chat (Ctrl+Enter) goes to the chat and lands in that ask's own block, with the draft in its reply; the composer is untouched", oc.cur === who && oc.foc && oc.chat === who && oc.v === "draft for the chat" && oc.cmp === "" && !oc.card && oc.inline >= 1 && (await count(p)) === nb, JSON.stringify(oc));
  // answering from the chat itself
  await p.locator("#convo [data-askin]").first().click(); await W(p, 300);
  ok("C19 the old inline quick replies are the ask: answering in the chat lowers the count", (await count(p)) === nb - 1 && (await p.locator("#convo [data-askp]").count()) === 0 && (await p.locator("#convo .m-qa").count()) >= 1);
  await ctx.close();
});

await step("D push-to-talk", async () => {
  const { ctx, page: p } = await open({ auto: "3s" }); // the countdown is the subject here: 3 s option on, whatever the default
  await p.evaluate(() => resolveAsk(Object.values(asks).find((a) => a.chat === "t4"), "answer", "Yes, go ahead", { quiet: true })); await W(p, 100); // adjusted for item 8: the ask raised below is then the oldest one in this Space
  await p.locator('[data-row][data-id="t1"]').click(); await W(p);
  await p.locator("[data-composer]").click(); await p.keyboard.type("half a thought");
  await raise(p, { chat: "t2", ...Q1 }); await W(p, 300);
  const n0 = await count(p);
  // hold
  await hold(p); await W(p, 150);
  const h = await p.evaluate(() => ({ card: document.querySelector("[data-ask]")?.dataset.askid, q: document.querySelector("#ak-q")?.innerText, mic: document.querySelector("[data-ask-mic]")?.getAttribute("aria-pressed"), foc: document.activeElement?.hasAttribute("data-ask-reply"), cmp: document.querySelector("[data-composer]").value, live: document.querySelector("#ak-in").classList.contains("live"), hint: document.querySelector("#ak-hint").innerText, meter: getComputedStyle(document.querySelector("#ak-in .ak-meter")).display }));
  ok("D1 holding Alt+Space from the composer opens the current ask in listening mode", /Ship the fix/.test(h.q) && h.mic === "true" && h.foc && h.live && h.meter !== "none" && /Release Alt\+Space/.test(h.hint), JSON.stringify(h).slice(0, 240));
  ok("D2 Alt+Space typed no space into the composer and the draft is intact", h.cmp === "half a thought", JSON.stringify(h.cmp));
  await say(p, "open a PR"); await W(p, 120);
  const live1 = await reply(p).inputValue();
  await say(p, "and ping me when it is green"); await W(p, 120);
  const live2 = await reply(p).inputValue();
  ok("D3 words appear live in the reply while you hold", live1 === "open a PR" && live2 === "open a PR and ping me when it is green", live1 + " | " + live2);
  const anim = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.target?.closest?.(".ak-meter")).length);
  ok("D4 a level meter runs while listening", anim === 5, anim);
  await shot(p, "extra-ask-04-listening.png");
  // release → countdown
  await release(p); await W(p, 200);
  const c1 = await p.evaluate(() => ({ hint: document.querySelector("#ak-hint").innerText.replace(/\s+/g, " "), n: document.querySelector("[data-cd-n]")?.textContent, edit: !!document.querySelector("[data-cd-edit]"), cancel: !!document.querySelector("[data-cd-cancel]"), mic: document.querySelector("[data-ask-mic]").getAttribute("aria-pressed"), bar: !!document.querySelector("#ak-in .cdbar") }));
  ok("D5 release stops listening and shows Sending in 3… · Edit · Cancel", /Sending in 3… .*Edit.*Cancel/.test(c1.hint) && c1.n === "3" && c1.edit && c1.cancel && c1.mic === "false" && c1.bar, JSON.stringify(c1));
  await shot(p, "extra-ask-05-countdown.png");
  await T(p, 1000);
  const c2 = await p.evaluate(() => document.querySelector("[data-cd-n]")?.textContent);
  ok("D6 the countdown is visible and counts down; nothing is sent yet", c2 === "2" && (await count(p)) === n0, c2);
  // any key edits: cancels the auto-send, keeps the text
  await p.keyboard.type("!"); await W(p, 100);
  const e1 = await p.evaluate(() => ({ cd: CD.on, v: document.querySelector("[data-ask-reply]").value, hint: document.querySelector("#ak-hint").innerText }));
  await T(p, 3400);
  ok("D7 pressing a key cancels the auto-send and keeps the text, edited", !e1.cd && e1.v === "open a PR and ping me when it is green!" && (await count(p)) === n0 && (await vis(p, "[data-ask]")) && /Not sent/.test(e1.hint), JSON.stringify(e1));
  await p.keyboard.press("Enter"); await W(p, 300);
  ok("D8 Enter then sends the edited text", (await msgsOf(p, "t2")).includes("open a PR and ping me when it is green!") && (await count(p)) === n0 - 1);
  await p.locator(".toast #undo").click(); await W(p, 300); await p.keyboard.press("Escape"); await W(p, 200);
  await p.evaluate(() => { asks[document.querySelector("#akdock") && Object.values(asks).find((a) => a.chat === "t2" && a.state === "pending").id].draft = ""; });
  // Esc discards
  await p.locator("[data-composer]").focus();
  await hold(p); await W(p, 120); await say(p, "ship it to main right now"); await release(p); await W(p, 200);
  const cdOn = await p.evaluate(() => CD.on);
  await p.keyboard.press("Escape"); await W(p, 250);
  const d1 = await p.evaluate(() => ({ card: !!document.querySelector("[data-ask]"), cd: CD.on, foc: document.activeElement?.matches("[data-composer]"), cmp: document.querySelector("[data-composer]").value, draft: Object.values(asks).find((a) => a.chat === "t2" && a.state === "pending").draft }));
  await T(p, 3400);
  ok("D9 Esc during the countdown discards: nothing sent, the ask stays, focus and draft are back in the composer", cdOn && !d1.card && !d1.cd && d1.foc && d1.cmp === "half a thought" && d1.draft === "" && (await count(p)) === n0 && !(await msgsOf(p, "t2")).some((m) => /ship it to main right now/.test(m)), JSON.stringify(d1));
  // Alt let go before Space: the Space still held must not type or cancel
  await hold(p); await W(p, 120); await say(p, "open a PR"); await p.keyboard.up("Alt"); await W(p, 120);
  await p.keyboard.down("Space"); await p.keyboard.down("Space"); await W(p, 80);
  const sp = await p.evaluate(() => ({ cd: CD.on, v: document.querySelector("[data-ask-reply]").value, send: document.querySelector("[data-ask-send]").innerText, lab: document.querySelector("[data-ask-send]").getAttribute("aria-label") }));
  await p.keyboard.up("Space"); await p.keyboard.press("Escape"); await W(p, 200);
  ok("D9b letting go of Alt first ends the hold; the Space still held types nothing and cancels nothing; the send button shows the count", sp.cd && sp.v === "open a PR" && sp.send === "3" && sp.lab === "Send now", JSON.stringify(sp));
  // Edit and Cancel buttons
  await hold(p); await W(p, 120); await say(p, "open a PR"); await release(p); await W(p, 200);
  await p.locator("[data-cd-edit]").click(); await W(p, 100);
  const ed = await p.evaluate(() => ({ cd: CD.on, foc: document.activeElement?.hasAttribute("data-ask-reply"), v: document.querySelector("[data-ask-reply]").value }));
  ok("D10 Edit stops the countdown and leaves you in the text", !ed.cd && ed.foc && ed.v === "open a PR", JSON.stringify(ed));
  // hold again appends, then let it send
  await hold(p); await W(p, 120); await say(p, "please"); await release(p); await W(p, 200);
  const before = await reply(p).inputValue();
  await T(p, 3300);
  const s1 = await p.evaluate(() => ({ card: !!document.querySelector("[data-ask]"), foc: document.activeElement?.matches("[data-composer]"), cmp: document.querySelector("[data-composer]").value, toast: document.querySelector(".toast")?.innerText.replace(/\s+/g, " ") }));
  ok("D11 holding again adds to the text; after 3 seconds it sends by itself and focus returns to the composer", before === "open a PR please" && (await msgsOf(p, "t2")).includes("open a PR please") && (await count(p)) === n0 - 1 && !s1.card && s1.foc && s1.cmp === "half a thought", JSON.stringify(s1));
  ok("D12 the sent toast offers Undo", /Sent to Claude · “open a PR please” Undo/.test(s1.toast), s1.toast);
  await shot(p, "extra-ask-06-undo-toast.png");
  await p.locator(".toast #undo").click(); await W(p, 300);
  const u1 = await p.evaluate(() => ({ card: document.querySelector("#ak-q")?.innerText, v: document.querySelector("[data-ask-reply]")?.value, foc: document.activeElement?.hasAttribute("data-ask-reply"), st: items.t2.status }));
  ok("D13 Undo pulls the answer back and reopens the ask with the text", /Ship the fix/.test(u1.card) && u1.v === "open a PR please" && u1.foc && u1.st === "waiting" && (await count(p)) === n0 && !(await msgsOf(p, "t2")).includes("open a PR please"), JSON.stringify(u1));
  await p.keyboard.press("Escape"); await W(p, 200);
  // the toast lasts 5 seconds
  await p.keyboard.press(`${M}+j`); await W(p, 150); await p.keyboard.press("Enter"); await W(p, 200);
  const t0 = await vis(p, ".toast #undo"); await T(p, 4300); const t1 = await vis(p, ".toast #undo"); await T(p, 900); const t2 = await vis(p, ".toast");
  ok("D14 the Undo toast stays for 5 seconds", t0 && t1 && !t2, [t0, t1, t2].join());
  // tap with no words (adjusted for item 8: a fresh ask in this Space, so the rest of the step has one to open)
  await raise(p, { chat: "t4", kind: "question", text: "Use the lazy tab restore?", options: ["Yes, go ahead", "Show me the diff first"] }); await W(p, 200);
  await hold(p); await W(p, 80); await release(p); await W(p, 200);
  const tap = await p.evaluate(() => ({ card: !!document.querySelector("[data-ask]"), cd: CD.on, hint: document.querySelector("#ak-hint")?.innerText }));
  ok("D15 a tap with no words opens the card and starts no countdown", tap.card && !tap.cd && /Didn't catch that\. Try again or type\./.test(tap.hint), JSON.stringify(tap));
  await p.keyboard.press("Escape"); await W(p, 150);
  // from the field and the palette
  await p.keyboard.press(`${M}+l`); await p.keyboard.type("arc"); await hold(p); await W(p, 120);
  const fl = await p.evaluate(() => ({ field: document.querySelector("#field").value, mic: document.querySelector("[data-ask-mic]")?.getAttribute("aria-pressed") }));
  await release(p); await p.keyboard.press("Escape"); await W(p, 150);
  await p.keyboard.press(`${M}+k`); await p.keyboard.type("arc"); await hold(p); await W(p, 120);
  const pl = await p.evaluate(() => ({ pal: document.querySelector("#palwrap").hidden, mic: document.querySelector("[data-ask-mic]")?.getAttribute("aria-pressed") }));
  await release(p); await p.keyboard.press("Escape"); await W(p, 150);
  ok("D16 push-to-talk works from the field and from the palette", fl.mic === "true" && !/arc\s/.test(fl.field) && pl.mic === "true" && pl.pal, JSON.stringify([fl, pl]));
  // Never
  await p.locator("#setbtn").click(); await W(p, 200);
  const set = await p.locator('[data-popover="settings"]').innerText();
  const def = await p.locator('[data-autosend="3"]').getAttribute("aria-checked");
  await p.locator('[data-autosend="0"]').click(); await W(p, 150);
  ok("D17 Settings has Send dictated replies automatically: After 3 seconds (the one in force here) and Never", /Send dictated replies automatically/.test(set) && /After 3 seconds/.test(set) && /Never/.test(set) && def === "true" && (await p.locator('[data-autosend="0"]').getAttribute("aria-checked")) === "true", def);
  await p.keyboard.press("Escape"); await W(p, 150);
  await p.locator("[data-composer]").focus();
  const n1 = await count(p);
  await hold(p); await W(p, 120); await say(p, "show me the diff first"); await release(p); await W(p, 200);
  const nv = await p.evaluate(() => ({ cd: CD.on, v: document.querySelector("[data-ask-reply]").value, hint: document.querySelector("#ak-hint").innerText, who: asks[document.querySelector("[data-ask]").dataset.askid].chat }));
  await T(p, 6400);
  ok("D18 with Never, release leaves the text for you to send", !nv.cd && nv.v === "show me the diff first" && /⏎ sends/.test(nv.hint) && (await count(p)) === n1 && (await vis(p, "[data-ask]")), JSON.stringify(nv));
  await p.keyboard.press("Enter"); await W(p, 300);
  ok("D19 Enter sends it", (await msgsOf(p, nv.who)).includes("show me the diff first") && (await count(p)) === n1 - 1);
  // nothing waiting
  await p.evaluate(() => { for (const a of Object.values(asks)) if (a.state === "pending") resolveAsk(a, "answer", "ok", { quiet: true }); }); await T(p, 5300);
  await hold(p); await W(p, 100); await release(p); await W(p, 200);
  ok("D20 with nothing waiting, Alt+Space and Ctrl+J say so and open nothing", !(await vis(p, "[data-ask]")) && /Nothing needs you/.test(await p.locator(".toast").innerText()) && (await count(p)) === 0 && !(await vis(p, "[data-akchip]")) && (await p.locator("[data-composer]").inputValue()) === "half a thought");
  await ctx.close();
});

await step("E mic toggle", async () => {
  const { ctx, page: p } = await open();
  await p.keyboard.press(`${M}+j`); await W(p, 200);
  const n0 = await count(p), who = await p.evaluate(() => asks[document.querySelector("[data-ask]").dataset.askid].chat);
  const mic = p.locator("[data-ask-mic]");
  await mic.click(); await W(p, 150);
  const a = await p.evaluate(() => ({ p: document.querySelector("[data-ask-mic]").getAttribute("aria-pressed"), lab: document.querySelector("[data-ask-mic]").getAttribute("aria-label"), hint: document.querySelector("#ak-hint").innerText, foc: document.activeElement?.hasAttribute("data-ask-reply") }));
  await say(p, "yes go ahead"); await W(p, 100);
  await mic.click(); await W(p, 150);
  const b = await p.evaluate(() => ({ p: document.querySelector("[data-ask-mic]").getAttribute("aria-pressed"), cd: CD.on, v: document.querySelector("[data-ask-reply]").value }));
  await T(p, 6300);
  ok("E1 the mic button toggles listening: click to start, click to stop, no auto-send", a.p === "true" && /Stop/.test(a.lab) && /Listening/.test(a.hint) && a.foc && b.p === "false" && !b.cd && b.v === "yes go ahead" && (await count(p)) === n0, JSON.stringify([a, b]));
  ok("E2 __dictate does nothing when not listening", (await say(p, "stray words")) === false && (await reply(p).inputValue()) === "yes go ahead");
  await mic.click(); await W(p, 100); await say(p, "but keep the flag"); await p.keyboard.press("Escape"); await W(p, 150);
  ok("E3 Esc while the mic is on only stops listening; the card and text stay", (await mic.getAttribute("aria-pressed")) === "false" && (await reply(p).inputValue()) === "yes go ahead but keep the flag" && (await vis(p, "[data-ask]")));
  await p.keyboard.press("Enter"); await W(p, 300);
  ok("E4 Enter sends the dictated text", (await msgsOf(p, who)).includes("yes go ahead but keep the flag") && (await count(p)) === n0 - 1);
  // no speech service and no demo voice: nothing is typed for you
  await p.keyboard.press(`${M}+j`); await W(p, 200);
  await p.locator("[data-ask-mic]").click(); await W(p, 3600);
  const sim = await p.evaluate(() => ({ v: document.querySelector("[data-ask-reply]").value, hint: document.querySelector("#ak-hint").innerText, sim: D.sim, demo: S.demoVoice, pressed: document.querySelector("[data-ask-mic]").getAttribute("aria-pressed") }));
  ok("E5 without a speech service nothing is invented: after 3.6 s of listening the reply is still empty (the simulated recogniser is off by default)", sim.v === "" && !sim.sim && !sim.demo && sim.pressed === "true", JSON.stringify(sim));
  await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); await W(p, 150);
  await ctx.close();
});

await step("G browser hand-off", async () => {
  const { ctx, page: p } = await open();
  await p.locator('[data-row][data-id="phn"]').click(); await W(p);
  await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code. I can't see your authenticator, so I've paused on that tab." }); await W(p, 300);
  await shot(p, "extra-ask-07-browser-chip.png");
  await p.keyboard.press(`${M}+j`); await W(p, 250);
  const c = await p.evaluate(() => { const k = document.querySelector("[data-ask]"); return { lab: k.querySelector("small").innerText, thumb: !!k.querySelector(".ak-thumb .mini .s-gh"), cap: k.querySelector(".ak-thumb .cap").innerText, to: k.querySelector("[data-ask-takeover]").innerText.replace(/\s+/g, " "), sk: k.querySelector("[data-ask-skip]").innerText.replace(/\s+/g, " "), ph: k.querySelector("[data-ask-reply]").placeholder }; });
  ok("G1 a browser ask shows a small preview of the paused tab, Take over this tab and Skip this step", /needs you in the browser/.test(c.lab) && c.thumb && /collinrijock\/copper-code/.test(c.cap) && c.to === "1 Take over this tab" && c.sk === "2 Skip this step" && /what to do instead/.test(c.ph), JSON.stringify(c));
  await shot(p, "extra-ask-08-browser-card.png");
  const n0 = await count(p);
  await p.keyboard.press("1"); await W(p, 200);
  const g2 = await p.evaluate(() => ({ hl: [...document.querySelectorAll(".ak-o.hl")].map((x) => x.innerText.replace(/\s+/g, " ")).join("|"), hint: document.querySelector("#ak-hint").innerText, drive: !!S.drive }));
  ok("R2 on a browser ask a lone 1 only highlights Take over this tab; nothing happens until Enter", g2.hl === "1 Take over this tab" && /⏎ to take over this tab/.test(g2.hint) && !g2.drive, JSON.stringify(g2));
  await p.keyboard.press("Enter"); await W(p, 350);
  const d = await p.evaluate(() => { const hb = document.querySelector(".hb"), fr = document.querySelector(".hbframe"), pane = fr?.parentElement; const r = fr?.getBoundingClientRect(), pr = pane?.getBoundingClientRect(); return { cur: document.querySelector('[data-row][aria-current="page"]')?.dataset.id, bar: hb?.innerText.replace(/\s+/g, " "), hand: document.querySelector("[data-handback]")?.innerText, frame: fr && getComputedStyle(fr).boxShadow, covers: r && pr && Math.abs(r.left - pr.left) < 1 && Math.abs(r.right - pr.right) < 1 && Math.abs(r.top - pr.top) < 1 && Math.abs(r.bottom - pr.bottom) < 1, pane: pane?.matches(".web"), card: !!document.querySelector("[data-ask]"), toast: document.querySelector(".toast")?.innerText.replace(/\s+/g, " ") }; });
  ok("G2 Take over (1, Enter) opens the tab with a green frame around the page pane", d.cur === "p1" && d.covers && d.pane && /rgb\(31, 157, 85\).*inset/.test(d.frame) && !d.card, JSON.stringify([d.cur, d.frame, d.covers]));
  ok("G3 the bar reads You're driving this tab · Hand back to Claude", /^You're driving this tab/.test(d.bar) && d.hand === "Hand back to Claude" && (await count(p)) === n0, d.bar);
  ok("G4 Take over shows an Undo toast", /You're driving this tab · Claude is paused here Undo/.test(d.toast), d.toast);
  await shot(p, "extra-ask-09-driving.png");
  await p.locator(".toast #undo").click(); await W(p, 300);
  const u = await p.evaluate(() => ({ cur: S.cur, hb: !!document.querySelector(".hb"), card: document.querySelector("#ak-q")?.innerText, drive: S.drive }));
  ok("G5 Undo of Take over goes back where you were and reopens the ask", u.cur === "phn" && !u.hb && /sign-in code/.test(u.card) && !u.drive && (await count(p)) === n0, JSON.stringify(u));
  // take over by click, dictate the hand-back note
  await p.locator("[data-ask-takeover]").click(); await W(p, 300);
  await hold(p); await W(p, 150);
  const l = await p.evaluate(() => ({ mic: document.querySelector("[data-hb-mic]").getAttribute("aria-pressed"), live: document.querySelector(".hb-in").classList.contains("live"), card: !!document.querySelector("[data-ask]"), foc: document.activeElement?.hasAttribute("data-hb-note") }));
  await say(p, "signed in, the code was in my authenticator"); await W(p, 100);
  const note = await p.locator("[data-hb-note]").inputValue();
  await p.evaluate(() => renderMain()); await W(p, 60);
  const kept = await p.evaluate(() => ({ v: document.querySelector("[data-hb-note]").value, foc: document.activeElement?.hasAttribute("data-hb-note"), mic: document.querySelector("[data-hb-mic]").getAttribute("aria-pressed") }));
  await say(p, "carry on"); await release(p); await W(p, 200);
  const cd = await p.evaluate(() => ({ st: document.querySelector(".hb-st").innerText.replace(/\s+/g, " "), v: document.querySelector("[data-hb-note]").value }));
  ok("G6 holding Alt+Space while driving dictates the hand-back note, not a card", l.mic === "true" && l.live && !l.card && l.foc && note === "signed in, the code was in my authenticator", JSON.stringify(l) + note);
  ok("G7 the note, focus and mic survive a redraw of the main view", kept.v === note && kept.foc && kept.mic === "true", JSON.stringify(kept));
  ok("G8 release keeps the note and starts no countdown: Needs your OK · ⏎ to hand back", /Needs your OK · ⏎ to hand back/.test(cd.st) && !/Handing back in/.test(cd.st) && cd.v === note + " carry on" && !(await p.evaluate(() => CD.on)), JSON.stringify(cd));
  await shot(p, "extra-ask-10-handback-needs-ok.png");
  await T(p, 6400);
  ok("R5 a dictated hand-back note never sends itself: 6.4 s later you are still driving and the ask is pending", (await vis(p, "[data-handback]")) && (await count(p)) === n0 && (await p.locator("[data-hb-note]").inputValue()) === note + " carry on");
  await p.keyboard.press("Enter"); await W(p, 300);
  const hbk = await p.evaluate(() => ({ hb: !!document.querySelector("[data-handback]"), frame: !!document.querySelector(".hbframe"), toast: document.querySelector(".toast")?.innerText.replace(/\s+/g, " "), msg: items.t1.msgs.at(-1), st: items.t1.status }));
  ok("G9 Enter hands the tab back with the note; the ask is resolved", !hbk.hb && !hbk.frame && (await count(p)) === n0 - 1 && /Handed back: signed in.*carry on/.test(hbk.msg[1]) && hbk.st === "working", JSON.stringify(hbk));
  ok("G10 Hand back shows an Undo toast", /Handed back to Claude · “.*” Undo/.test(hbk.toast), hbk.toast);
  await p.locator(".toast #undo").click(); await W(p, 300);
  const rb = await p.evaluate(() => ({ hb: !!document.querySelector("[data-handback]"), v: document.querySelector("[data-hb-note]")?.value, cur: S.cur }));
  ok("G11 Undo of Hand back puts you back in the driving seat with the note", rb.hb && rb.v === note + " carry on" && rb.cur === "p1" && (await count(p)) === n0, JSON.stringify(rb));
  // keyboard: Ctrl+J reaches the note, Enter hands back
  await p.evaluate(() => document.querySelector("#main").focus());
  await p.keyboard.press(`${M}+j`); await W(p, 150);
  const fj = await p.evaluate(() => document.activeElement?.hasAttribute("data-hb-note"));
  await p.keyboard.press("Enter"); await W(p, 300);
  ok("G12 while driving, Ctrl+J goes to the note and Enter hands back", fj && !(await vis(p, "[data-handback]")) && (await count(p)) === n0 - 1);
  await T(p, 5100);
  // away from the tab while driving: the ask is still reachable
  await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub is asking again for the code." }); await W(p, 200);
  await p.keyboard.press(`${M}+j`); await W(p, 200); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
  await p.locator('[data-row][data-id="phn"]').click(); await W(p, 300);
  const away = await p.evaluate(() => ({ hb: !!document.querySelector(".hb"), drive: !!S.drive, chip: document.querySelector("[data-akchip]")?.innerText.replace(/\s+/g, " ") }));
  await p.keyboard.press(`${M}+j`); await W(p, 200);
  const cardAway = await p.locator("[data-ask-takeover]").innerText();
  await p.locator("[data-ask-takeover]").click(); await W(p, 300);
  ok("G13 (adjusted in round 5: no digit on the button while you drive) leave the tab while driving: still counted, and the card takes you back to it", !away.hb && away.drive && /need you|\d here/.test(away.chip) && /^Back to the tab$/.test(cardAway.trim()) && !/Go (back )?to the tab/.test(cardAway) && (await p.evaluate(() => S.cur)) === "p1" && (await vis(p, "[data-handback]")), JSON.stringify(away) + cardAway);
  // closing the tab you drive ends the drive, the ask stays with its chat
  await p.keyboard.press(`${M}+w`); await W(p, 300);
  const cl = await p.evaluate(() => ({ drive: !!S.drive, hb: !!document.querySelector(".hb"), st: Object.values(asks).at(-1).state }));
  ok("G14 closing the tab you drive ends the drive; the ask stays pending", !cl.drive && !cl.hb && cl.st === "pending", JSON.stringify(cl));
  await p.keyboard.press(`${M}+j`); await W(p, 200);
  const capc = await p.locator(".ak-thumb .cap").innerText();
  await p.locator("[data-ask-takeover]").click(); await W(p, 300);
  ok("G15 Take over on a closed tab reopens it under its chat", /closed/.test(capc) && (await p.evaluate(() => LIVE(items.p1) && items.p1.parent === "t1" && S.cur === "p1")) && (await vis(p, "[data-handback]")), capc);
  await p.locator("[data-handback]").click(); await W(p, 150); await T(p, 5200);
  // Skip + Undo
  await raise(p, { chat: "h5", kind: "browser", tab: "h5p", text: "itch.io wants a captcha." }); await W(p, 200);
  await p.keyboard.press(`${M}+j`); await W(p, 200);
  const nS = await p.evaluate(() => Object.values(asks).filter((a) => a.state === "pending").length);
  await p.keyboard.press("2"); await p.keyboard.press("Enter"); await W(p, 300);
  const sk = await p.evaluate(() => ({ toast: document.querySelector(".toast")?.innerText.replace(/\s+/g, " "), n: Object.values(asks).filter((a) => a.state === "pending").length, msg: items.h5.msgs.at(-1)[1], card: !!document.querySelector("[data-ask]") }));
  ok("G16 Skip this step (2, Enter) resolves the ask and shows an Undo toast", /Skipped · Claude carries on without it Undo/.test(sk.toast) && sk.n === nS - 1 && sk.msg === "Skip this step" && !sk.card, JSON.stringify(sk));
  await p.locator(".toast #undo").click(); await W(p, 300);
  ok("G17 Undo of Skip brings the ask back, open", (await p.evaluate(() => Object.values(asks).filter((a) => a.state === "pending").length)) === nS && /captcha/.test(await cardText(p)));
  await p.keyboard.press("Escape"); await W(p, 150);
  // the old drive pill uses the same hand-back
  await p.evaluate(() => { items.t1.status = "working"; open("p2"); }); await W(p, 250);
  const pill = await vis(p, ".drive [data-takeover]");
  await p.locator(".drive [data-takeover]").click(); await W(p, 300);
  const pd = await p.evaluate(() => ({ hb: document.querySelector(".hb")?.innerText.replace(/\s+/g, " "), pill: !!document.querySelector(".drive") }));
  await p.locator("[data-handback]").click(); await W(p, 300);
  const pa = await p.evaluate(() => ({ hb: !!document.querySelector(".hb"), pill: !!document.querySelector(".drive"), toast: document.querySelector(".toast")?.innerText.replace(/\s+/g, " ") }));
  ok("G18 Take over on the agent-is-driving pill gives the same bar, and Hand back returns the tab", pill && /You're driving this tab/.test(pd.hb) && !pd.pill && !pa.hb && pa.pill && /Handed back to Claude Undo/.test(pa.toast), JSON.stringify([pd, pa]));
  // seeded browser ask in Hullabaloo, cross-Space take over
  await p.evaluate(() => switchSpace(0)); await W(p, 200);
  await p.evaluate(() => { const a = Object.values(asks).find((x) => x.chat === "h5" && x.state === "pending" && /signed me out/.test(x.text)); cardOpen(a.id); }); await W(p, 200);
  const xs = await p.locator("[data-ask] .ak-hd").innerText();
  await shot(p, "extra-ask-11-browser-seed-other-space.png");
  await p.locator("[data-ask-takeover]").click(); await W(p, 300);
  ok("G19 an ask from another Space names its Space, and Take over follows the tab there", /🎲 Hullabaloo/.test(xs) && (await p.evaluate(() => space().id === "hb" && S.cur === "h5p")) && (await vis(p, "[data-handback]")), xs.replace(/\s+/g, " "));
  await ctx.close();
});

await step("F more states", async () => {
  { const { ctx, page: p } = await open({ w: 480, h: 800 });
    await p.locator("#sidetog2").click(); await W(p, 350);
    await p.evaluate(() => focusRowById("t5"));
    await p.keyboard.press(`${M}+j`); await W(p, 350);
    const a = await p.evaluate(() => ({ col: document.body.classList.contains("colopen"), card: !!document.querySelector("[data-ask]"), foc: document.activeElement?.hasAttribute("data-ask-reply"), inert: document.querySelector("#akdock").inert }));
    await p.keyboard.press("Escape"); await W(p, 200);
    const f = await p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
    ok("F1 narrow: Ctrl+J with the sidebar overlay open closes the overlay and opens a usable card; Esc lands in the main view", !a.col && a.card && a.foc && !a.inert && f === "main", JSON.stringify(a) + f);
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    await raise(p, { chat: "t2", ...Q1 }); await raise(p, { chat: "t2", kind: "question", text: "Squash the commits?", options: ["Squash", "Keep them"] }); await W(p, 250);
    const r = await p.evaluate(() => ({ row: document.querySelector('[data-row][data-id="t2"] .meta.needs').textContent, n: +document.querySelector("[data-ask-count]").innerText.match(/\d+/)[0] }));
    await p.locator('[data-row][data-id="t2"]').click(); await W(p, 250);
    const inl = await p.locator("#convo [data-askp]").count();
    await p.locator("[data-composer]").click(); await p.keyboard.type("Open a PR, squashed"); await p.keyboard.press("Enter"); await W(p, 300);
    const a = await p.evaluate(() => ({ st: items.t2.status, inl: document.querySelectorAll("#convo [data-askp]").length, qa: document.querySelectorAll("#convo .m-qa").length, n: +document.querySelector("[data-ask-count]").innerText.match(/\d+/)[0], toast: !!document.querySelector(".toast"), row: document.querySelector('[data-row][data-id="t2"] .meta.needs')?.textContent }));
    ok("F2 two asks on one chat: both counted, the row says how many, both shown in the chat", r.n === 3 && r.row === "needs you · 2" && inl === 2, JSON.stringify(r));
    ok("F3 (adjusted in round 5) a composer reply is a plain message: it answers neither ask, both stay in the chat and in the count, the chat still waits, and there is no Undo toast because nothing was answered", a.st === "waiting" && a.inl === 2 && a.qa === 0 && a.n === 3 && a.row === "needs you · 2" && !a.toast && (await msgsOf(p, "t2")).pop() === "Open a PR, squashed", JSON.stringify(a));
    // palette from an open card returns focus to where the card came from
    await p.keyboard.press(`${M}+j`); await W(p, 150); await p.keyboard.press(`${M}+k`); await W(p, 200);
    const pk = await p.evaluate(() => ({ card: !!document.querySelector("[data-ask]"), pal: !document.querySelector("#palwrap").hidden }));
    await p.keyboard.press("Escape"); await W(p, 200);
    ok("F4 Ctrl+K from an open card puts the card away, and Esc then returns to the composer", !pk.card && pk.pal && (await p.evaluate(() => document.activeElement?.matches("[data-composer]"))), JSON.stringify(pk));
    await p.keyboard.press(`${M}+j`); await W(p, 150); await p.locator("[data-ask-mic]").click(); await W(p, 100);
    const ph = await reply(p).getAttribute("placeholder");
    await p.locator("[data-ask-mic]").click(); await W(p, 100);
    ok("F5 the reply says Say your reply… while the mic is on, and goes back after", ph === "Say your reply…" && /^Reply to/.test(await reply(p).getAttribute("placeholder")), ph);
    await p.locator("#setbtn").click(); await W(p, 150); await p.locator(`[data-autosend="${AUTO ? 0 : 3}"]`).click(); await W(p, 100);
    await p.reload(); await W(p, 400);
    ok("F6 the dictation setting is remembered across a reload (switched away from the one this run starts with)", await p.evaluate((want) => S.autoSend === want, AUTO ? 0 : 3));
    await ctx.close(); }
});

await step("H steps", async () => {
  const { ctx, page: p } = await open();
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 250);
  const tog = p.locator("[data-steps-toggle]").first();
  const s0 = await p.evaluate(() => ({ shown: [...document.querySelectorAll("[data-step]")].filter((e) => e.offsetParent).length, total: document.querySelectorAll("[data-step]").length, t: document.querySelector("[data-steps-toggle]").innerText, exp: document.querySelector("[data-steps-toggle]").getAttribute("aria-expanded"), msgs: [...document.querySelectorAll("#convo .in > *")].map((e) => e.className.split(" ")[0]) }));
  ok("H1 steps are folded into one line by default: Worked 6 min · 14 steps", s0.shown === 0 && s0.total === 14 && s0.t === "Worked 6 min · 14 steps" && s0.exp === "false", JSON.stringify(s0));
  ok("H2 the chat shows your message, the fold line, updates and results, nothing else", s0.msgs.join() === "m-you,m-steps,m-agent,m-meta,m-agent,m-meta", s0.msgs.join());
  await shot(p, "extra-ask-12-steps-folded.png");
  const y0 = (await tog.boundingBox()).y;
  await tog.click(); await W(p, 250);
  const s1 = await p.evaluate(() => ({ shown: [...document.querySelectorAll("[data-step]")].filter((e) => e.offsetParent).length, exp: document.querySelector("[data-steps-toggle]").getAttribute("aria-expanded"), first: document.querySelector("[data-step]").innerText.replace(/\s+/g, " ") }));
  ok("H3 one click opens the steps; aria-expanded follows; the line does not jump", s1.shown === 14 && s1.exp === "true" && /^Read apps\/desktop/.test(s1.first) && Math.abs((await tog.boundingBox()).y - y0) < 1, JSON.stringify(s1));
  await shot(p, "extra-ask-13-steps-open.png");
  await p.locator('[data-row][data-id="t2"]').click(); await W(p, 250);
  const other = await p.evaluate(() => [...document.querySelectorAll("[data-step]")].filter((e) => e.offsetParent).length);
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 250);
  const again = await p.evaluate(() => ({ shown: [...document.querySelectorAll("[data-step]")].filter((e) => e.offsetParent).length, exp: document.querySelector("[data-steps-toggle]").getAttribute("aria-expanded") }));
  ok("H4 the choice is remembered per chat: another chat stays folded, this one stays open", other === 0 && again.shown === 14 && again.exp === "true", other + " " + JSON.stringify(again));
  await p.locator("[data-steps-toggle]").first().focus(); await p.keyboard.press("Enter"); await W(p, 200);
  ok("H5 the toggle works from the keyboard and folds again", (await p.evaluate(() => [...document.querySelectorAll("[data-step]")].filter((e) => e.offsetParent).length)) === 0 && (await p.evaluate(() => document.activeElement?.hasAttribute("data-steps-toggle"))));
  const seeds = await p.evaluate(() => Object.values(items).filter((t) => t.kind === "chat" && t.msgs.length && !t.msgs.some((m) => m[0] === "steps" && m[2].length >= 2)).map((t) => t.id));
  ok("H6 every seeded chat has realistic steps", seeds.length === 0, seeds.join());
  // a new turn folds its steps too, and nothing pops up when it is done
  await p.locator("[data-composer]").click(); await p.keyboard.type("Also add a test for nested tabs"); await p.keyboard.press("Enter"); await W(p, 3900);
  const turn = await p.evaluate(() => ({ groups: document.querySelectorAll("#convo .m-steps").length, shown: [...document.querySelectorAll("[data-step]")].filter((e) => e.offsetParent).length, toast: !!document.querySelector(".toast"), live: document.querySelector("#live").textContent + document.querySelector("#asklive").textContent, st: items.t1.status }));
  ok("H7 a finished turn adds a folded steps line and no notification", turn.groups === 2 && turn.shown === 0 && !turn.toast && !/done/i.test(turn.live) && turn.st === "idle", JSON.stringify(turn));
  await ctx.close();
});

await step("I asks follow their chat", async () => {
  const { ctx, page: p } = await open();
  const id = await raise(p, { chat: "t8", kind: "question", text: "Open a patch for the importer?", options: ["Yes", "No"] }); await W(p, 250);
  const n0 = await count(p);
  const st = () => p.evaluate((id) => ({ state: asks[id].state, chat: asks[id].chat, sec: items.t8.section, sp: items.t8.space, par: items.t8.parent, row: document.querySelector('[data-row][data-id="t8"] .meta.needs')?.textContent ?? null }), id);
  const reach = async () => { const seen = new Set(); await p.keyboard.press("Escape"); for (let i = 0; i < 8; i++) { await p.keyboard.press(`${M}+j`); await W(p, 60); const x = await p.evaluate(() => document.querySelector("[data-ask]")?.dataset.askid); if (!x || seen.has(x)) break; seen.add(x); } await p.keyboard.press("Escape"); await W(p, 60); return seen.has(id); };
  const eq = async () => (await count(p)) === (await real(p));
  ok("I0 raised on a Today chat: counted, labelled on its row", n0 === 2 && (await st()).row === "needs you" && (await eq()));
  await p.evaluate(() => focusRowById("t8")); await p.keyboard.press(`${M}+d`); await W(p, 250);
  let s = await st();
  ok("I1 pin: the ask goes with the chat", s.sec === "pinned" && s.row === "needs you" && (await count(p)) === n0 && (await reach()), JSON.stringify(s));
  await p.evaluate(() => focusRowById("t8")); await p.keyboard.press(`${M}+d`); await W(p, 250);
  await p.evaluate(() => focusRowById("t8")); await p.keyboard.press(`Alt+${M}+ArrowRight`); await W(p, 250);
  s = await st();
  ok("I2 nest under another item: still counted and reachable", !!s.par && s.row === "needs you" && (await count(p)) === n0 && (await reach()), JSON.stringify(s));
  await p.evaluate(() => focusRowById("t8")); await p.keyboard.press(`Alt+${M}+ArrowLeft`); await W(p, 250);
  await p.evaluate(() => moveToSpace(nodeI(items.t8), 1)); await W(p, 250);
  s = await st();
  const chip = await p.locator("[data-akchip]").innerText();
  ok("I3 move to another Space: leaves this count, shows as elsewhere, ring on that Space", s.sp === "hb" && (await count(p)) === n0 - 1 && (await eq()) && /1 here · 5 elsewhere/.test(chip.replace(/\s+/g, " ")) && (await p.locator('[data-space="hb"] .pdot').count()) === 1 && (await reach()), JSON.stringify(s) + chip.replace(/\s+/g, " "));
  await p.evaluate(() => switchSpace(1)); await W(p, 250);
  ok("I4 in that Space it is counted and on its row", (await count(p)) === 4 && (await eq()) && (await st()).row === "needs you", await count(p));
  await p.evaluate(() => { moveToSpace(nodeI(items.t8), 0); switchSpace(0); }); await W(p, 250);
  ok("I5 moved back: counted here again", (await count(p)) === n0 && (await eq()));
  await p.evaluate(() => open("t8")); await p.keyboard.press(`${M}+w`); await W(p, 250);
  s = await st();
  ok("I6 close the chat: its ask leaves the count and the queue but is not lost", s.sec === "closed" && s.state === "pending" && (await count(p)) === n0 - 1 && (await eq()) && !(await reach()), JSON.stringify(s));
  await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(`${M}+Shift+t`); await W(p, 250);
  ok("I7 reopen: the ask is back", (await count(p)) === n0 && (await eq()) && (await reach()) && (await st()).row === "needs you");
  await p.evaluate(() => closeItem("t8", { settle: true })); await W(p, 250);
  s = await st();
  ok("I8 settle: out of the count", s.sec === "settled" && s.state === "pending" && (await count(p)) === n0 - 1 && !(await reach()), JSON.stringify(s));
  await p.keyboard.press(`${M}+Shift+l`); await W(p, 250); await p.locator('[data-settled-id="t8"] [data-restore]').click(); await W(p, 250); await p.keyboard.press("Escape");
  ok("I9 restore from the Library: back in the count", (await count(p)) === n0 && (await eq()) && (await reach()));
  await p.locator("[data-clear]").click(); await W(p, 250);
  const c1 = await count(p);
  await p.locator(".toast #undo").click(); await W(p, 250);
  ok("I10 Clear Today takes it out, Undo brings it back", c1 === n0 - 1 && (await count(p)) === n0 && (await eq()) && (await reach()), c1);
  await p.evaluate(() => window.__clock.advance(26 * 3600e3)); await W(p, 250);
  ok("I11 a chat with an open ask never settles by itself", (await st()).sec === "today" && (await count(p)) === n0);
  // card open on an ask whose chat is closed: the card goes, nothing is answered
  await p.evaluate((id) => cardOpen(id), id); await W(p, 150);
  await p.evaluate(() => closeItem("t8")); await W(p, 250);
  ok("I12 closing a chat while its card is open closes the card", !(await vis(p, "[data-ask]")) && (await st()).state === "pending");
  await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(`${M}+Shift+t`); await W(p, 250);
  // countdown running, then the chat is closed: the countdown stops
  await setAuto(p, true); // the countdown is the subject: 3 s option on for this one
  await p.evaluate((id) => cardOpen(id), id); await hold(p); await W(p, 100); await say(p, "yes"); await release(p); await W(p, 150);
  const on = await p.evaluate(() => CD.on);
  await p.evaluate(() => closeItem("t8")); await T(p, 3400); await setAuto(p, AUTO);
  s = await st();
  ok("I13 a countdown stops when its chat is closed; nothing is sent", on && !(await p.evaluate(() => CD.on)) && s.state === "pending" && !(await msgsOf(p, "t8")).includes("yes"), JSON.stringify(s));
  // Space switch with the card open; reload
  await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(`${M}+Shift+t`); await W(p, 250);
  await p.keyboard.press(`${M}+j`); await W(p, 150); await p.keyboard.press("Escape"); await p.locator('[data-space="st"]').click(); await W(p, 250);
  const e3 = await p.evaluate(() => ({ n: document.querySelector("[data-ask-count]")?.innerText, chip: document.querySelector("[data-akchip]")?.innerText.replace(/\s+/g, " ") }));
  ok("I14 in an empty Space the header shows no count and the chip still says what waits elsewhere (item 9: “6 need you · elsewhere”)", e3.n === undefined && /^6 need you · elsewhere/.test(e3.chip), JSON.stringify(e3));
  await p.keyboard.press(`${M}+j`); await W(p, 150);
  const fromEmpty = await p.locator("[data-ask] .ak-hd").innerText().catch(() => "");
  await p.keyboard.press("Escape"); await W(p, 100);
  ok("I14b Ctrl+J reaches them from there, and the card says where each one lives", /Copper Code|Hullabaloo|Favourites/.test(fromEmpty), fromEmpty.replace(/\s+/g, " "));
  await p.locator('[data-space="cc"]').click(); await W(p, 200);
  await p.reload(); await W(p, 400);
  const rl = await p.evaluate(() => Object.values(asks).filter((a) => a.state === "pending").map((a) => a.chat + ":" + a.text.slice(0, 12)));
  ok("I15 a reload keeps the ask that was raised", rl.some((x) => /^t8:Open a patch/.test(x)) && (await count(p)) === n0 && (await eq()), rl.join(" | "));
  await ctx.close();
});

await step("J narrow", async () => {
  for (const w of [390, 480, 720]) {
    const { ctx, page: p } = await open({ w, h: 800 });
    const bad = [];
    const inView = (r, what) => { if (!r) bad.push(what + " missing"); else if (r.x < -0.5 || r.r > w + 0.5 || r.y < 0 || r.b > 800.5) bad.push(`${what} outside ${Math.round(r.x)}..${Math.round(r.r)}`); };
    const clear = async (a, sels, what) => { const ra = await rect(p, a); for (const s of sels) { const rs = await p.evaluate((s) => [...document.querySelectorAll(s)].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== "hidden").map((x) => { const r = x.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; }), s); for (const r of rs) if (hit(ra, r)) bad.push(`${what} over ${s}`); } return ra; };
    // chat
    await p.evaluate(() => { open("t1"); if (S.colOpen) setCol(false, { focus: false }); }); await W(p, 350);
    inView(await clear("[data-akchip]", [".cmp"], "chip/chat"), "chip/chat");
    await raise(p, { chat: "t2", ...Q1 }); await W(p, 300);
    inView(await clear(".akchip.big", [".cmp"], "big chip/chat"), "big chip/chat");
    if (w === 390) await shot(p, "extra-ask-14-narrow-390-chip.png");
    await p.evaluate(() => toast("Pinned · it won't settle", () => {})); await W(p, 200);
    inView(await clear(".toast", ["[data-akchip]", ".cmp"], "toast/chat"), "toast/chat");
    await p.locator("[data-composer]").click(); await p.keyboard.type("one\ntwo"); await p.keyboard.down("Shift"); for (let i = 0; i < 4; i++) await p.keyboard.press("Enter"); await p.keyboard.up("Shift"); await W(p, 150);
    await clear("[data-akchip]", [".cmp"], "chip/tall composer"); await clear(".toast", ["[data-akchip]", ".cmp"], "toast/tall composer");
    const last = await p.evaluate(() => { const c = document.querySelector("#convo"); c.scrollTop = c.scrollHeight; const m = [...c.querySelectorAll(".in > *")].at(-1).getBoundingClientRect(), k = document.querySelector("[data-akchip]").getBoundingClientRect(); return m.bottom <= k.top + 0.5; });
    if (!last) bad.push("chip covers the last message");
    await p.keyboard.press(`${M}+j`); await W(p, 250);
    inView(await clear("[data-ask]", [".cmp"], "card/chat"), "card/chat");
    await clear(".toast", ["[data-ask]", ".cmp"], "toast/card");
    if (w === 390) await shot(p, "extra-ask-15-narrow-390-card.png");
    if (w === 480) await shot(p, "extra-ask-16-narrow-480-card.png");
    await p.keyboard.press("Escape"); await W(p, 150);
    // page with a bottom bar (Back to pinned page + Ask about this page)
    await p.evaluate(() => { open("pt3r"); if (S.colOpen) setCol(false, { focus: false }); A.feat = null; renderDock(); }); await W(p, 350);
    inView(await clear("[data-akchip]", [".botbar > *", ".askchip"], "chip/page"), "chip/page");
    await p.evaluate(() => toast("Pinned · it won't settle", () => {})); await W(p, 200);
    inView(await clear(".toast", ["[data-akchip]", ".botbar > *", ".askchip"], "toast/page"), "toast/page");
    if (w === 720) await shot(p, "extra-ask-17-narrow-720-page.png");
    await raise(p, { chat: "t3", kind: "question", text: "Force-push the rebased branch, or open it as a new PR so the old one stays for reference?", options: ["Force-push", "New PR"] }); await W(p, 300);
    inView(await clear(".akchip.big", [".botbar > *", ".askchip"], "big chip/page"), "big chip/page");
    await clear(".toast", ["[data-akchip]"], "toast/big chip");
    await p.keyboard.press(`${M}+j`); await W(p, 250);
    inView(await clear("[data-ask]", [".botbar > *", ".askchip"], "card/page"), "card/page");
    await p.keyboard.press("Escape"); await W(p, 150);
    // browser ask and driving on a page with a bottom bar
    await raise(p, { chat: "t1", kind: "browser", tab: "pt3r", text: "GitHub wants you to confirm your password before I can edit the release." }); await W(p, 200);
    await p.keyboard.press(`${M}+j`); await W(p, 250);
    inView(await clear("[data-ask]", [".botbar > *", ".askchip"], "browser card/page"), "browser card/page");
    if (w === 390) await shot(p, "extra-ask-18-narrow-390-browser-card.png");
    await p.locator("[data-ask-takeover]").click(); await W(p, 350);
    inView(await clear(".hb", [".botbar > *", ".askchip", ".pinchip"], "hand-back bar"), "hand-back bar");
    await clear("[data-akchip]", [".hb", ".botbar > *"], "chip/hand-back bar"); await clear(".toast", [".hb", "[data-akchip]", ".botbar > *"], "toast/hand-back bar");
    if (w === 390) await shot(p, "extra-ask-19-narrow-390-driving.png");
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (ov > 0) bad.push("horizontal overflow " + ov);
    ok(`J ${w}px: chip, card, toast and hand-back bar never overlap the composer, the bottom bar or each other, and stay on screen`, !bad.length, bad.join("; "));
    await ctx.close();
  }
  // wide: same rules, in split and on a page
  const { ctx, page: p } = await open();
  const bad = [];
  for (const id of ["t1", "pt3r", "phn", "p2"]) {
    await p.evaluate((id) => { open(id); toast("Test toast", () => {}); }, id); await W(p, 250);
    const c = await rect(p, "[data-akchip]"), t = await rect(p, ".toast");
    for (const s of [".cmp", ".pinchip", ".askchip.pri", ".drive"]) { const r = await rect(p, s); if (hit(c, r)) bad.push(`${id}: chip over ${s}`); if (hit(t, r)) bad.push(`${id}: toast over ${s}`); }
    if (hit(c, t)) bad.push(`${id}: toast over chip`);
  }
  ok("J wide: the chip and toast clear the composer, Back to pinned page, Ask about this page and the drive pill", !bad.length, bad.join("; "));
  await ctx.close();
});

/* blended contrast: text colour over every background behind it, opacity included */
const CONTRAST = (sel) => {
  const parse = (c) => { let m = /rgba?\(([^)]+)\)/.exec(c); if (m) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; } m = /color\(srgb ([^)]+)\)/.exec(c); if (m) { const v = m[1].split(/[ /]+/).filter(Boolean).map(Number); return [v[0] * 255, v[1] * 255, v[2] * 255, v[3] ?? 1]; } return [0, 0, 0, 0]; };
  const over = (f, b) => { const a = f[3]; return [f[0] * a + b[0] * (1 - a), f[1] * a + b[1] * (1 - a), f[2] * a + b[2] * (1 - a), 1]; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const out = [];
  for (const el of document.querySelectorAll(sel)) {
    if (el.closest(".mini, .sr") || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden") continue;
    const chain = []; for (let e = el; e; e = e.parentElement) chain.push(e);
    let bg = parse(getComputedStyle(document.body).backgroundColor); bg[3] = 1;
    for (const e of chain.reverse()) bg = over(parse(getComputedStyle(e).backgroundColor), bg);
    let op = 1; for (const e of chain) op *= +getComputedStyle(e).opacity;
    const fg = parse(cs.color), c = over([fg[0], fg[1], fg[2], fg[3] * op], bg), L1 = lum(c), L2 = lum(bg);
    out.push({ t: el.textContent.trim().slice(0, 28), ratio: +((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)).toFixed(2) });
  }
  return out;
};
const SEL = "#akdock *, .hb, .hb *, .m-steps *, .m-qa *, .m-askp, .m-askp *, .toast *, #spname *, [data-popover='settings'] *";

await step("K dark, contrast, reduced motion, keyboard, ARIA", async () => {
  for (const scheme of ["light", "dark"]) {
    const { ctx, page: p } = await open({ scheme });
    const all = [];
    const grab = async (what) => { const r = await p.evaluate(`(${CONTRAST})(${JSON.stringify(SEL)})`); r.forEach((x) => all.push({ ...x, what })); };
    await p.locator('[data-row][data-id="t4"]').click(); await W(p, 250);
    await p.locator("[data-steps-toggle]").first().click(); await W(p, 150);
    await grab("chip, steps open, inline ask");
    if (scheme === "dark") await shot(p, "extra-ask-20-dark-chat-inline-ask.png");
    await raise(p, { chat: "t2", ...Q1 }); await W(p, 300); await grab("big chip");
    if (scheme === "dark") await shot(p, "extra-ask-21-dark-chip.png");
    await p.keyboard.press(`${M}+j`); await W(p, 200); await grab("card");
    await hold(p); await W(p, 100); await say(p, "open a PR and tell me when it is merged"); await grab("listening");
    if (scheme === "dark") await shot(p, "extra-ask-22-dark-listening.png");
    await release(p); await W(p, 150); await grab(AUTO ? "countdown" : "after release, waits for Enter");
    if (scheme === "dark") await shot(p, AUTO ? "extra-ask-23-dark-countdown.png" : "extra-ask-23n-dark-after-release-never.png");
    await sendSpoken(p); await W(p, 300); await grab("sent toast"); // the toast fades in for 0.2 s
    await p.locator('[data-row][data-id="t2"]').click(); await W(p, 250); await grab("question-and-answer pair");
    await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code. I can't see your authenticator, so I've paused on that tab." }); await W(p, 200);
    await p.keyboard.press(`${M}+j`); await W(p, 200); await grab("browser card");
    if (scheme === "dark") await shot(p, "extra-ask-24-dark-browser-card.png");
    await p.keyboard.press("1"); await p.keyboard.press("Enter"); await W(p, 300); await grab("driving");
    await hold(p); await W(p, 100); await say(p, "signed in"); await release(p); await W(p, 150); await grab("hand-back note needs OK");
    if (scheme === "dark") await shot(p, "extra-ask-25-dark-driving.png");
    await p.keyboard.press("Escape"); await W(p, 100);
    await p.locator("#setbtn").click(); await W(p, 200); await grab("settings");
    if (scheme === "light") await shot(p, "extra-ask-26-settings.png");
    const bad = all.filter((x) => x.ratio < 4.5);
    ok(`K1 ${scheme}: every ask, step, hand-back and toast text is ≥4.5:1 with opacity blended in`, !bad.length && all.length > 80, bad.slice(0, 8).map((x) => `${x.what}/${x.t}:${x.ratio}`).join(" | ") + ` (n=${all.length}, min=${Math.min(...all.map((x) => x.ratio))})`);
    if (scheme === "dark") ok("K2 dark mode: card and chip use the dark surface", await p.evaluate(() => { const c = getComputedStyle(document.querySelector("[data-akchip], .hb")).backgroundColor.match(/\d+/g).map(Number); return c[0] < 70; }));
    await ctx.close();
  }
  // reduced motion
  { const { ctx, page: p } = await open({ motion: "reduce" });
    await p.locator('[data-row][data-id="t1"]').click(); await W(p);
    await raise(p, { chat: "t2", ...Q1 }); await W(p, 200);
    const a0 = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    await p.locator("[data-akchip]").click(); await W(p, 150);
    await p.locator("[data-ask-mic]").click(); await W(p, 200);
    const l = await p.evaluate(() => ({ anims: document.getAnimations().filter((a) => a.playState === "running").length, lsn: getComputedStyle(document.querySelector("#ak-in .lsn")).display, txt: document.querySelector("#ak-in .lsn").textContent, bars: [...document.querySelectorAll("#ak-in .ak-meter i")].map((i) => getComputedStyle(i).display).join() }));
    ok("K3 reduced motion: listening shows a static Listening, no running animation", a0 === 0 && l.anims === 0 && l.lsn !== "none" && l.txt === "Listening" && !/[^none,]/.test(l.bars), JSON.stringify(l));
    await shot(p, "extra-ask-27-reduced-motion-listening.png");
    await p.locator("[data-ask-mic]").click(); await p.keyboard.press("Escape"); await W(p, 100);
    await setAuto(p, true); // the countdown is the subject
    await hold(p); await W(p, 100); await say(p, "open a PR"); await release(p); await W(p, 200);
    const c = await p.evaluate(() => ({ anims: document.getAnimations().filter((a) => a.playState === "running").length, n: document.querySelector("[data-cd-n]")?.textContent, bar: document.querySelector(".cdbar") ? getComputedStyle(document.querySelector(".cdbar")).display : "gone" }));
    await T(p, 1000);
    const n2 = await p.evaluate(() => document.querySelector("[data-cd-n]")?.textContent);
    ok("K4 reduced motion: the countdown is numeric (3, 2…) with no animation", c.anims === 0 && c.n === "3" && n2 === "2" && c.bar === "none", JSON.stringify(c) + n2);
    await p.keyboard.press("Escape"); await ctx.close(); }
  // keyboard only + ARIA
  { const { ctx, page: p } = await open();
    await p.evaluate(() => focusRowById("t5"));
    await p.keyboard.press(`${M}+j`); await W(p, 200);
    const aria = await p.evaluate(() => {
      const k = document.querySelector("[data-ask]"), bad = [];
      const ids = [...document.querySelectorAll("[id]")].map((e) => e.id); if (new Set(ids).size !== ids.length) bad.push("duplicate ids " + ids.filter((x, i) => ids.indexOf(x) !== i).join());
      if (k.getAttribute("role") !== "dialog" || !k.getAttribute("aria-label")) bad.push("dialog not labelled");
      for (const b of k.querySelectorAll("button, textarea")) { const name = (b.getAttribute("aria-label") || b.innerText || "").trim(); if (!name) bad.push("unnamed " + b.outerHTML.slice(0, 50)); if (b.querySelector("button, a, input, textarea")) bad.push("nested control"); }
      for (const e of k.querySelectorAll("[aria-describedby], [aria-controls], [aria-labelledby]")) for (const a of ["aria-describedby", "aria-controls", "aria-labelledby"]) { const v = e.getAttribute(a); if (v && !document.getElementById(v)) bad.push(a + " → missing " + v); }
      if (document.querySelector("#ak-hint").getAttribute("role") !== "status") bad.push("hint is not a status");
      if (!["true", "false"].includes(k.querySelector("[data-ask-mic]").getAttribute("aria-pressed"))) bad.push("mic aria-pressed");
      const lr = document.querySelector("#asklive"); if (lr.getAttribute("aria-live") !== "polite") bad.push("live region");
      return bad;
    });
    ok("K5 valid ARIA in the card: labelled dialog, named controls, real id references, no nesting, no duplicate ids", !aria.length, aria.join("; "));
    const order = [];
    for (let i = 0; i < 10; i++) { order.push(await p.evaluate(() => { const e = document.activeElement; return (Object.keys(e.dataset)[0] || e.tagName) + (document.querySelector("#akdock").contains(e) ? "" : "!out"); })); await p.keyboard.press("Tab"); }
    const ring = await p.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e); return s.outlineStyle + " " + s.outlineWidth; });
    ok("K6 Tab moves through the card and stays in it, with a visible focus ring", !order.some((x) => /!out/.test(x)) && new Set(order).size >= 6 && order[0] === "askReply" && order.indexOf("askReply", 1) >= 6, order.join(" → ") + " | " + ring);
    ok("K7 a focused control in the card shows a focus ring", /solid 2px/.test(ring), ring);
    await p.evaluate(() => window.__agent.ask({ chat: "t3", kind: "question", text: "Tag the release?", options: ["Yes"] })); await W(p, 200);
    await p.keyboard.press("Escape"); await W(p, 200);
    ok("K8 Esc returns focus to the row you came from, even after the sidebar redrew", await p.evaluate(() => document.activeElement?.dataset.id === "t5" && document.activeElement.matches("[data-row]")), await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
    // whole flow without the mouse: chip by Tab, answer by key, browser ask by key
    const chipTab = await p.evaluate(() => { const c = document.querySelector("[data-akchip]"); return c.tagName === "BUTTON" && c.tabIndex === 0 && !!c.getAttribute("aria-label"); });
    await p.locator("[data-akchip]").focus(); await p.keyboard.press("Enter"); await W(p, 200);
    const n0 = await count(p);
    await p.keyboard.press("1"); await p.keyboard.press("Enter"); await W(p, 250);
    const k1 = (await count(p)) === n0 - 1;
    await p.evaluate(() => window.__agent.ask({ chat: "t1", kind: "browser", tab: "p1", text: "Sign in to GitHub." })); await W(p, 200);
    await p.keyboard.press(`${M}+j`); await W(p, 150); await p.keyboard.press("1"); await p.keyboard.press("Enter"); await W(p, 300);
    await p.keyboard.press(`${M}+j`); await W(p, 100); await p.keyboard.type("done"); await p.keyboard.press("Enter"); await W(p, 300);
    await p.keyboard.press(`${M}+z`); await W(p, 300);
    const z = await p.evaluate(() => ({ hb: !!document.querySelector("[data-handback]"), note: document.querySelector("[data-hb-note]")?.value }));
    ok("K9 keyboard only: chip → Enter → 1, Enter answers; Ctrl+J, 1, Enter takes over; Ctrl+J, type, Enter hands back; Ctrl+Z undoes", chipTab && k1 && z.hb && z.note === "done", JSON.stringify(z));
    const hbAria = await p.evaluate(() => { const h = document.querySelector(".hb"); return { role: h.getAttribute("role"), label: h.getAttribute("aria-label"), note: h.querySelector("[data-hb-note]").getAttribute("aria-label"), mic: h.querySelector("[data-hb-mic]").getAttribute("aria-pressed"), frame: document.querySelector(".hbframe").getAttribute("aria-hidden") }; });
    ok("K10 the hand-back bar is a labelled group with named controls; the frame is decorative", hbAria.role === "group" && /driving/.test(hbAria.label) && /Note for Claude/.test(hbAria.note) && hbAria.mic === "false" && hbAria.frame === "true", JSON.stringify(hbAria));
    await ctx.close(); }
});

/* ---- bugs carried over from V2C6 (V2C6-carryover-bugs.md) ---- */
await step("CB carry-over bugs", async () => {
  const web = (p) => p.evaluate(() => ({ label: document.querySelector("#main section.web")?.getAttribute("aria-label") ?? null, gh: !!document.querySelector("#main section.web .s-gh"), ex: !!document.querySelector("#main section.web .s-ex, #main section.web .s-gen"), chip: !!document.querySelector("#main .pinchip"), row: document.querySelector('[data-row][data-id="p1"] .t')?.textContent }));
  { const { ctx, page: p } = await open();
    const away = async () => { await p.locator('[data-row][data-id="p1"]').click(); await W(p, 200); await p.keyboard.press(`${M}+l`); await p.keyboard.type("example.org"); await p.keyboard.press("Enter"); await W(p, 300); await p.locator('[data-row][data-id="t1"]').click(); await W(p, 250); };
    await away();
    const b = await web(p);
    await p.locator("#main .pinchip").click(); await W(p, 300);
    const a = await web(p);
    ok("CB1 Back to pinned page with the parent chat selected: the web pane goes back too and the chip goes", b.ex && b.chip && a.gh && !a.ex && !a.chip && /collinrijock\/copper-code/.test(a.label) && a.row === "collinrijock/copper-code", JSON.stringify([b, a]));
    await away();
    await p.evaluate(() => focusRowById("p1")); await p.keyboard.press("Alt+ArrowLeft"); await W(p, 300);
    const a2 = await web(p);
    ok("CB1 same with Alt+Left on the child row", a2.gh && !a2.ex && !a2.chip && (await p.evaluate(() => S.cur)) === "t1", JSON.stringify(a2));
    ok("CB1b (a) pinned page as a chat's right-hand side page: re-rendered", a.gh && a2.gh);
    // (b) the parent page beside a child chat
    await p.locator('[data-row][data-id="pt3r"]').click({ button: "right" }); await W(p, 150); await p.getByRole("menuitem", { name: /Ask about this page/ }).click(); await W(p, 300);
    const pb = await p.evaluate(() => ({ kind: items[S.cur].kind, par: items[S.cur].parent, label: document.querySelector("#main section.web")?.getAttribute("aria-label"), chip: !!document.querySelector("#main section.web .pinchip") }));
    await p.locator("#main section.web .pinchip").click(); await W(p, 300);
    const pa = await p.evaluate(() => ({ label: document.querySelector("#main section.web")?.getAttribute("aria-label"), chip: !!document.querySelector("#main .pinchip"), list: document.querySelectorAll("#main section.web .notif div").length, cur: items[S.cur].kind }));
    ok("CB1b (b) the parent page shown beside a child chat goes back when its chip is clicked", pb.kind === "chat" && pb.par === "pt3r" && /Release v0\.1\.17/.test(pb.label) && pb.chip && /Releases · pingdotgg\/t3code/.test(pa.label) && !pa.chip && pa.list === 3 && pa.cur === "chat", JSON.stringify([pb, pa]));
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    await p.evaluate(() => { open("t1"); splitWith("pt3r"); open("t1"); }); await W(p, 300);
    const b = await p.evaluate(() => ({ cur: S.cur, split: !!document.querySelector(".splitbar"), peek: document.querySelector(".pane.peek")?.getAttribute("aria-label") }));
    await p.evaluate(() => focusRowById("pt3r")); await p.keyboard.press("Alt+ArrowLeft"); await W(p, 300);
    const a = await p.evaluate(() => ({ cur: S.cur, peek: document.querySelector(".pane.peek")?.getAttribute("aria-label"), bar: document.querySelector(".splitbar .sl")?.textContent, list: document.querySelectorAll(".pane.peek .notif div").length }));
    ok("CB1b (c) the other pane of a split view goes back when ← is pressed on its row", b.cur === "t1" && b.split && /Release v0\.1\.17/.test(b.peek) && a.cur === "t1" && /Releases · pingdotgg\/t3code/.test(a.peek) && /Releases · pingdotgg/.test(a.bar) && a.list === 3, JSON.stringify([b, a]));
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    await p.keyboard.press(`${M}+t`); await p.keyboard.type("amber maps"); await p.keyboard.press("Enter"); await W(p, 300);
    const id = await p.evaluate(() => S.cur);
    await p.keyboard.press(`${M}+d`); await W(p, 300);
    await p.keyboard.press(`${M}+l`); await p.keyboard.type("violet apples"); await p.keyboard.press("Enter"); await W(p, 300);
    const b = await p.evaluate(() => ({ q: document.querySelector("#main .s-se .q")?.textContent, t: items[S.cur].title, sec: items[S.cur].section, chip: !!document.querySelector("#main .pinchip") }));
    await p.locator("#main .pinchip").click(); await W(p, 300);
    const a = await p.evaluate((id) => ({ q: document.querySelector("#main .s-se .q")?.textContent, l: document.querySelector("#main .s-se .l")?.textContent, t: items[id].title, url: items[id].url, chip: !!document.querySelector("#main .pinchip") }), id);
    ok("CB2 a pinned search goes back to its own results, not only its URL and title", b.sec === "pinned" && b.q === "violet apples" && b.chip && a.q === "amber maps" && /^Amber maps/.test(a.l) && /amber maps/.test(a.t) && /amber%20maps/.test(a.url) && !a.chip, JSON.stringify([b, a]));
    await p.keyboard.press(`${M}+z`); await W(p, 300);
    const u = await p.evaluate(() => document.querySelector("#main .s-se .q")?.textContent);
    ok("CB2 Undo of that goes forward again, results included", u === "violet apples", u);
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    const today = () => p.evaluate(() => Object.values(items).filter((x) => x.section === "today" && x.space === "cc").map((x) => x.id).sort().join());
    const t0 = await today();
    const gone = await p.evaluate(() => window.__clock.advance(25 * 3600e3)); await W(p, 250);
    await p.locator(".toast #undo").click(); await W(p, 250);
    const t1 = await today();
    const again = await p.evaluate(() => window.__clock.advance(60e3)); await W(p, 200);
    const again2 = await p.evaluate(() => window.__clock.advance(31e3)); await W(p, 200);
    ok("CB3 Undo of the sweep sticks: advancing 1 minute settles nothing", gone.length >= 3 && t1 === t0 && again.length === 0 && again2.length === 0 && (await today()) === t0, `${gone.join()} | again ${again.join()}`);
    await p.locator('[data-row][data-id="pa"]').click({ button: "right" }); await W(p, 150); await p.getByRole("menuitem", { name: /^Settle/ }).click(); await W(p, 250);
    await p.locator(".toast #undo").click(); await W(p, 250);
    const s2 = await p.evaluate(() => window.__clock.advance(60 * 60e3));
    ok("CB3 same after Undo of Settle", s2.length === 0 && (await today()) === t0, s2.join());
    await p.locator("[data-clear]").click(); await W(p, 250); await p.locator(".toast #undo").click(); await W(p, 250);
    const s3 = await p.evaluate(() => window.__clock.advance(60 * 60e3));
    ok("CB3 same after Undo of Clear Today", s3.length === 0 && (await today()) === t0, s3.join());
    await ctx.close(); }
  { const splitInv = (p) => p.evaluate(() => { const bar = document.querySelector(".splitbar"); if (!bar) return { split: false, state: S.split }; return { split: true, state: S.split, rows: S.split.map((id) => document.querySelectorAll(`#col [data-row][data-id="${id}"], #col [data-pin][data-id="${id}"]`).length) }; });
    const { ctx, page: p } = await open();
    await p.evaluate(() => { open("phn"); splitWith("par"); }); await W(p, 300);
    const b = await splitInv(p);
    await p.locator('[data-row][data-id="phn"]').click({ button: "right" }); await W(p, 150);
    await p.getByRole("menuitem", { name: /Move to Space/ }).click(); await W(p, 150); await p.getByRole("menuitem", { name: /Hullabaloo/ }).click(); await W(p, 300);
    const a = await p.evaluate(() => ({ bar: !!document.querySelector(".splitbar"), split: S.split, cur: S.cur, hn: !!document.querySelector("#main .s-hn"), row: document.querySelectorAll('#col [data-row][data-id="phn"]').length, go: !!document.querySelector(".toast #tgo"), txt: document.querySelector("#main").innerText.slice(0, 30) }));
    ok("CB4 moving one side of a split to another Space ends the split; the moved page is off screen", b.split && b.rows.join() === "1,1" && !a.bar && a.split === null && a.cur === "par" && !a.hn && a.row === 0, JSON.stringify(a));
    ok("CB4 Go there is only offered for an item that is no longer on screen", a.go && !a.hn);
    await p.locator(".toast #undo").click(); await W(p, 300);
    const u = await splitInv(p);
    ok("CB4 invariant: whenever a split shows, both sides are in the current sidebar", !u.split || u.rows.join() === "1,1", JSON.stringify(u));
    // the current side moves: the window follows it and the split ends
    await p.evaluate(() => { open("phn"); splitWith("par"); moveToSpace(nodeI(items.par), 1); }); await W(p, 300);
    const c = await p.evaluate(() => ({ bar: !!document.querySelector(".splitbar"), split: S.split, sp: space().id, cur: S.cur, go: !!document.querySelector(".toast #tgo") }));
    ok("CB4 moving the current side follows it, ends the split, and offers no Go there", !c.bar && c.split === null && c.sp === "hb" && c.cur === "par" && !c.go, JSON.stringify(c));
    // a folder moved to another Space takes a split side with it
    await p.evaluate(() => { switchSpace(0); open("t1"); splitWith("t4"); moveToSpace(nodeF(folders["f-cu"]), 1); }); await W(p, 300);
    const f = await splitInv(p);
    ok("CB4 invariant holds when a folder carries one side away", !f.split || f.rows.join() === "1,1", JSON.stringify(f));
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    await p.evaluate(() => { focusRowById("phn"); }); await p.keyboard.press(`${M}+d`); await W(p, 250);
    const pinned = await p.evaluate(() => items.phn.section);
    await W(p, 6300);
    const exp = await p.evaluate(() => ({ toast: !!document.querySelector(".toast"), undo: !!S.undo }));
    await p.evaluate(() => focusRowById("t2")); await p.keyboard.press(`Alt+${M}+ArrowDown`); await W(p, 250);
    await p.keyboard.press(`${M}+z`); await W(p, 300);
    ok("CB5 stale Ctrl+Z: after the toast expires and another row is reordered, Ctrl+Z does not unpin", pinned === "pinned" && !exp.toast && !exp.undo && (await p.evaluate(() => items.phn.section)) === "pinned", JSON.stringify(exp));
    await p.evaluate(() => focusRowById("t8")); await p.keyboard.press(`${M}+d`); await W(p, 250); await p.keyboard.press(`${M}+z`); await W(p, 250);
    ok("CB5 Ctrl+Z still undoes what the visible toast offers", (await p.evaluate(() => items.t8.section)) === "today");
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
    await p.evaluate(() => { S.drafts.t2 = "t2's saved draft"; });
    await p.locator("[data-composer]").click(); await p.keyboard.type("typed into t1's composer");
    const n = await p.evaluate(() => [items.t1.msgs.length, items.t2.msgs.length]);
    await p.evaluate(() => { S.cur = "t2"; }); // the composer on screen now belongs to another chat
    await p.keyboard.press("Enter"); await W(p, 400);
    const a = await p.evaluate(() => ({ n: [items.t1.msgs.length, items.t2.msgs.length], owner: document.querySelector("#main section.chat")?.dataset.owner, v: document.querySelector("[data-composer]").value, st: items.t2.status }));
    ok("CB6 a stale composer re-renders and sends nothing, not even the other chat's saved draft", a.n.join() === n.join() && a.owner === "t2" && a.v === "t2's saved draft" && a.st === "idle", JSON.stringify(a));
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
    const b = await p.locator(".hd-sub .pj").innerText();
    await p.locator('[data-folder="f-cc"]').focus(); await p.keyboard.press("F2"); await W(p, 150); await p.keyboard.type("copper-code-next"); await p.keyboard.press("Enter"); await W(p, 250);
    const a = await p.locator(".hd-sub .pj").innerText();
    await p.locator('[data-folder="f-cc"] [data-folderinfo]').click({ force: true }); await W(p, 200); await p.locator("#fp-name").fill("cc-popover"); await W(p, 200);
    const a2 = await p.locator(".hd-sub .pj").innerText();
    ok("CB7 renaming a folder updates the open chat's header, from F2 and from the folder popover", /^copper-code ·/.test(b) && /^copper-code-next ·/.test(a) && /^cc-popover ·/.test(a2), [b, a, a2].join(" | "));
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    await p.evaluate(() => { focusRowById("phn"); }); await p.keyboard.press(`${M}+d`); await W(p, 250);
    await p.locator('[data-folder="f-cu"] [data-folderinfo]').click({ force: true }); await W(p, 200); await p.locator("[data-fp-def]").click(); await W(p, 150);
    const d1 = await p.evaluate(() => SPACES[0].def);
    await p.locator(".toast #undo").click(); await W(p, 300);
    const a = await p.evaluate(() => ({ def: SPACES[0].def, sec: items.phn.section }));
    ok("CB8 Undo of a pin leaves a Space default that was changed afterwards", d1 === "f-cu" && a.def === "f-cu" && a.sec === "today", JSON.stringify(a));
    await p.evaluate(() => deleteFolder("f-cu")); await W(p, 200);
    const d2 = await p.evaluate(() => SPACES[0].def);
    await p.locator(".toast #undo").click(); await W(p, 300);
    ok("CB8 Undo still restores a default that the undone operation itself changed", d2 === null && (await p.evaluate(() => SPACES[0].def)) === "f-cu", d2);
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    const g = () => p.evaluate(() => { const i = document.querySelector("#palin"), c = i.getAttribute("aria-controls"); return { exp: i.getAttribute("aria-expanded"), ctl: c, there: c ? !!document.getElementById(c) : null, ad: i.getAttribute("aria-activedescendant") }; });
    const c0 = await g();
    await p.keyboard.press(`${M}+k`); await W(p, 200); const c1 = await g();
    await p.keyboard.type("zzzzqqq"); await W(p, 150); const c2 = await g();
    await p.keyboard.press("Escape"); await W(p, 200); const c3 = await g();
    ok("CB9 palette ARIA: collapsed with no dangling aria-controls while closed, expanded with a real listbox while open", c0.exp === "false" && c0.ctl === null && c1.exp === "true" && c1.there === true && c2.there !== false && c3.exp === "false" && c3.ctl === null && !c3.ad, JSON.stringify([c0, c1, c2, c3]));
    await ctx.close(); }
});

/* <<part1 */
/* ================= round 2 ================= */
const pendAll = (p) => p.evaluate(() => Object.values(asks).filter((a) => a.state === "pending").map((a) => `${a.id}@${a.chat}:${a.draft}`).join("|"));
const cardState = (p) => p.evaluate(() => ({ card: document.querySelector("[data-ask]")?.dataset.askid || null, v: document.querySelector("[data-ask-reply]")?.value ?? null, hint: document.querySelector("#ak-hint")?.innerText.replace(/\s+/g, " ") ?? null, hl: [...document.querySelectorAll(".ak-o.hl")].map((x) => x.innerText.replace(/\s+/g, " ")).join("|"), cd: CD.on, mic: document.querySelector("[data-ask-mic]")?.getAttribute("aria-pressed") ?? null, later: document.querySelector("[data-ask-later]")?.innerText.replace(/\s+/g, " ") ?? null }));
const idOf = (p, chat, re) => p.evaluate(([chat, re]) => Object.values(asks).find((a) => a.chat === chat && a.state === "pending" && (!re || new RegExp(re).test(a.text)))?.id, [chat, re || ""]);
const openCard = async (p, id) => { await p.evaluate((id) => cardOpen(id), id); await W(p, 150); };
const digest = (p) => p.evaluate(() => JSON.stringify({ items: Object.values(items).map((i) => [i.id, i.kind, i.title, i.section, i.space, i.parent, i.folder, i.ord, !!i.collapsed, !!i.showSteps, i.status ?? null, i.url ?? null, i.lastActive]).sort(), folders: Object.values(folders).map((f) => [f.id, f.name, f.parent, f.open, f.space, f.ord]).sort(), spaces: SPACES.map((s) => [s.id, s.name, s.emoji, s.def, s.cur]), asks: Object.values(asks).map((a) => [a.id, a.chat, a.kind, a.confirm, a.state, a.draft, a.answer, a.tab]), steps: Object.values(items).filter((i) => i.showSteps).map((i) => i.id).sort(), cur: S.cur, sp: S.sp, off: clockOff, drafts: S.drafts, after: S.after, colHidden: S.colHidden, drive: S.drive }));

await step("R1 reload", async () => {
  { const { ctx, page: p } = await open();
    // (a) half-typed ask reply
    await p.keyboard.press(`${M}+j`); await W(p, 200); await p.keyboard.type("half typed rep"); await W(p, 100);
    const before = await pendAll(p), n0 = await count(p), id = (await cardState(p)).card;
    await p.reload(); await W(p, 400);
    const after = await pendAll(p), c = await cardState(p);
    ok("R1a reload keeps a half-typed ask reply: same pending asks, same draft, and the card is open on it again", before === after && /half typed rep/.test(after) && c.card === id && c.v === "half typed rep" && (await count(p)) === n0, `${before} → ${after} | ${JSON.stringify(c)}`);
    await p.keyboard.press("Escape"); await W(p, 150); await p.reload(); await W(p, 400);
    const c2 = await cardState(p), chipBack = await vis(p, "[data-akchip]");
    await p.keyboard.press(`${M}+j`); await W(p, 200);
    ok("R1a put away with Later, then reload: the chip is back (no pop-up) and Ctrl+J returns to the same ask with its draft", c2.card === null && chipBack && (await cardState(p)).card === id && (await cardState(p)).v === "half typed rep", JSON.stringify(c2));
    await p.keyboard.press("Escape"); await W(p, 100);
    // (b) per-chat steps toggle
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
    await p.locator("[data-steps-toggle]").first().click(); await W(p, 400);
    await p.reload(); await W(p, 400);
    const s1 = await p.evaluate(() => ({ cur: S.cur, exp: document.querySelector("[data-steps-toggle]")?.getAttribute("aria-expanded"), shown: [...document.querySelectorAll("[data-step]")].filter((e) => e.offsetParent).length }));
    await p.locator('[data-row][data-id="t3"]').click(); await W(p, 200);
    const other = await p.evaluate(() => [...document.querySelectorAll("[data-step]")].filter((e) => e.offsetParent).length);
    ok("R1b reload keeps the per-chat steps choice: the chat you opened steps in still shows them, another chat stays folded", s1.cur === "t1" && s1.exp === "true" && s1.shown === 14 && other === 0, JSON.stringify(s1) + other);
    // (c) an answered ask stays answered
    const a4 = await idOf(p, "t4");
    await openCard(p, a4); await p.locator("[data-ask-option]").first().click(); await W(p, 300);
    await p.reload(); await W(p, 300);
    const r1 = await p.evaluate((id) => ({ st: asks[id].state, fin: asks[id].final, you: items.t4.msgs.filter((m) => m[0] === "you" && m[1] === "Yes, go ahead").length, n: document.querySelector("[data-ask-count]")?.innerText ?? "none", row: document.querySelector('[data-row][data-id="t4"] .meta.needs')?.textContent ?? null, status: items.t4.status }), a4);
    await W(p, 900 + 2700 + 300);
    const r2 = await p.evaluate(() => ({ status: items.t4.status, last: items.t4.msgs.slice(-3).map((m) => m[0] + ":" + String(m[1]).slice(0, 12)).join("|") }));
    ok("R1c reload right after answering: the ask does not come back, the answer is in the chat once, the row no longer says needs you", r1.st === "answered" && r1.fin === true && r1.you === 1 && r1.n === "none" && r1.row === null && r1.status === "working", JSON.stringify(r1));
    ok("R1c and the agent still reads the answer and finishes its turn after the reload", r2.status === "idle" && /agent:Got it/.test(r2.last), JSON.stringify(r2));
    // (d) an ask on a chat created after load
    await p.keyboard.press(`${M}+t`); await p.keyboard.type("why is the build red"); await p.keyboard.press(`${M}+Enter`); await W(p, 400);
    const nid = await p.evaluate(() => S.cur);
    await p.evaluate(() => { const t = threadOfCur(); if (t.choosing) chooseProject(t, t.choosing.sel); }); await W(p, 4200);
    const aid = await raise(p, { chat: nid, kind: "question", text: "Re-run the failed job?", options: ["Re-run", "Leave it"] }); await W(p, 400);
    const d0 = await digest(p);
    await p.reload(); await W(p, 400);
    const d1 = await digest(p);
    const nw = await p.evaluate(([nid, aid]) => ({ chat: !!items[nid] && items[nid].kind === "chat" && LIVE(items[nid]), st: asks[aid]?.state, row: document.querySelector(`[data-row][data-id="${nid}"] .meta.needs`)?.textContent ?? null, n: document.querySelector("[data-ask-count]")?.innerText, cur: S.cur, title: document.title }), [nid, aid]);
    ok("R1d reload keeps a chat created after load and the ask raised on it, counted and labelled on its row", nw.chat && nw.st === "pending" && nw.row === "needs you" && /1 needs you/.test(nw.n) && nw.cur === nid && /^Why is the build red/.test(nw.title), JSON.stringify(nw));
    ok("R1d the whole session digest (items, folders, Spaces, asks, steps, current item, clock) is identical after the reload", d0 === d1, d0 === d1 ? "" : `${d0.length} vs ${d1.length}`);
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    // (e) structure, Spaces, clock, drafts
    await p.evaluate(() => { togglePin("phn"); moveToSpace(nodeI(items.t8), 1); toggleFolder("f-cu", false); window.__clock.advance(2 * 3600e3); }); await W(p, 200);
    await p.locator('[data-row][data-id="t2"]').click(); await W(p, 200);
    await p.locator("[data-composer]").click(); await p.keyboard.type("a composer draft"); await W(p, 100);
    await p.locator("#newspace").click(); await W(p, 200); await p.keyboard.type("Reading"); await p.keyboard.press("Enter"); await W(p, 300);
    await p.locator('[data-space="hb"]').click(); await W(p, 200); await p.locator('[data-row][data-id="h4"]').click(); await W(p, 400);
    const d0 = await digest(p), saved = await p.evaluate(() => { const d = JSON.parse(sessionStorage.getItem(SKEY) || "null"); return d ? { cur: d.S.cur, sp: d.S.sp, off: d.clockOff, spaces: d.SPACES.length, phn: d.items.phn.section, draft: d.S.drafts.t2 } : null; });
    ok("R1e a change is saved on a short delay, without waiting for the page to go away", saved && saved.cur === "h4" && saved.sp === 1 && saved.off === 7200000 && saved.spaces === 4 && saved.phn === "pinned" && saved.draft === "a composer draft", JSON.stringify(saved));
    await p.reload(); await W(p, 400);
    const d1 = await digest(p);
    const v = await p.evaluate(() => ({ sp: space().id, cur: document.querySelector('[data-row][aria-current="page"]')?.dataset.id, chips: document.querySelectorAll("[data-space]").length, t8: items.t8.space, fcu: document.querySelector('[data-folder="f-cu"]')?.getAttribute("aria-expanded") ?? "other space", off: window.__clock.now() - Date.now() > 7190000 }));
    await p.locator('[data-space="cc"]').click(); await W(p, 200);
    const v2 = await p.evaluate(() => ({ fcu: document.querySelector('[data-folder="f-cu"]').getAttribute("aria-expanded"), phn: document.querySelector('[data-section="pinned"] [data-row][data-id="phn"]') !== null }));
    await p.locator('[data-row][data-id="t2"]').click(); await W(p, 200);
    ok("R1e reload keeps items, folders, Spaces, the current item and the clock offset", d0 === d1 && v.sp === "hb" && v.cur === "h4" && v.chips === 4 && v.t8 === "hb" && v.off && v2.fcu === "false" && v2.phn, JSON.stringify([v, v2]));
    ok("R1e and a composer draft", (await p.locator("[data-composer]").inputValue()) === "a composer draft");
    // (f) a new window starts from the seed
    const p2 = await ctx.newPage(); await p2.goto(URL); await W(p2, 300);
    const seed = await p2.evaluate(() => ({ cur: S.cur, sp: S.sp, spaces: SPACES.length, phn: items.phn.section, pend: Object.values(asks).filter((a) => a.state === "pending").length, off: clockOff }));
    ok("R1f a new window still starts from the seed", seed.cur === "t1" && seed.sp === 0 && seed.spaces === 3 && seed.phn === "today" && seed.pend === 5 && seed.off === 0, JSON.stringify(seed));
    await p2.close();
    // (g) Reset the prototype
    await p.keyboard.press(`${M}+k`); await p.keyboard.type("reset the proto"); await W(p, 200);
    const item = await p.locator("[data-palette-item]").first().innerText();
    await p.keyboard.press("Enter"); await W(p, 600);
    const rs = await p.evaluate(() => ({ cur: S.cur, sp: S.sp, spaces: SPACES.length, phn: items.phn.section, pend: Object.values(asks).filter((a) => a.state === "pending").length, off: clockOff, stored: sessionStorage.getItem(SKEY) === null || JSON.parse(sessionStorage.getItem(SKEY)).S.cur === "t1" }));
    ok("R1g Ctrl+K “Reset the prototype” goes back to how it first loaded", /Reset the prototype/.test(item) && rs.cur === "t1" && rs.sp === 0 && rs.spaces === 3 && rs.phn === "today" && rs.pend === 5 && rs.off === 0 && rs.stored, item.replace(/\s+/g, " ") + JSON.stringify(rs));
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    // (h) reload while driving, and in the middle of a countdown
    await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
    await p.keyboard.press(`${M}+j`); await W(p, 200); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
    await p.locator("[data-hb-note]").fill("code entered"); await W(p, 350);
    await p.reload(); await W(p, 400);
    const dr = await p.evaluate(() => ({ hb: !!document.querySelector("[data-handback]"), note: document.querySelector("[data-hb-note]")?.value, cur: S.cur, row: document.querySelector('[data-row][data-id="p1"] .meta.needs')?.textContent }));
    ok("R1h reload while driving: still driving the same tab, with the note", dr.hb && dr.note === "code entered" && dr.cur === "p1" && dr.row === "you're driving", JSON.stringify(dr));
    await p.locator("[data-handback]").click(); await W(p, 300);
    await raise(p, { chat: "t2", ...Q1 }); await W(p, 200);
    const n0 = await count(p);
    await setAuto(p, true); // the countdown is the subject
    await hold(p); await W(p, 120); await say(p, "open a PR"); await release(p); await W(p, 700);
    const cdOn = await p.evaluate(() => CD.on);
    await p.reload(); await W(p, 400); await T(p, 3600);
    const cdr = await cardState(p);
    ok("R1i reload in the middle of the 3-second countdown sends nothing: the words are still in the reply and the ask is pending", cdOn && !cdr.cd && cdr.v === "open a PR" && (await count(p)) === n0 && !(await msgsOf(p, "t2")).includes("open a PR"), JSON.stringify(cdr));
    await ctx.close(); }
});

/* part1>> */
/* <<part4 */
await step("S round-2 screenshots and contrast", async () => {
  const SEL2 = SEL + ", #scroll .meta.needs, #scroll [data-row] .t, .hb-more, .hb-more *";
  for (const scheme of ["light", "dark"]) {
    const sfx = scheme === "dark" ? "-dark" : "";
    const { ctx, page: p } = await open({ scheme });
    const all = [];
    const grab = async (what) => { const r = await p.evaluate(`(${CONTRAST})(${JSON.stringify(SEL2)})`); r.forEach((x) => all.push({ ...x, what })); };
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
    await p.locator("[data-composer]").click(); await p.keyboard.type("half a thought");
    // confirm ask: arrival chip, then after release
    const id = await raise(p, { chat: "t2", kind: "question", confirm: true, text: "Deploy to production now?", options: ["Deploy now", "Not yet"] }); await W(p, 300);
    await grab("confirm chip"); await shot(p, `extra-ask-40-confirm-chip${sfx}.png`);
    await hold(p); await W(p, 150); await say(p, "yes deploy it, the checks are green"); await W(p, 100); await release(p); await W(p, 300);
    await grab("confirm after release"); await shot(p, `extra-ask-30-confirm-after-release${sfx}.png`);
    await p.keyboard.press("Escape"); await W(p, 150);
    // silent hold: Didn't catch that
    const a4 = await idOf(p, "t4"); await openCard(p, a4);
    await hold(p); await W(p, 700); await release(p); await W(p, 300);
    await grab("didn't catch that"); await shot(p, `extra-ask-31-didnt-catch${sfx}.png`);
    // digit highlight
    await p.keyboard.type("2"); await W(p, 150);
    await grab("digit highlight"); await shot(p, `extra-ask-32-digit-highlight${sfx}.png`);
    await p.keyboard.press("Backspace"); await W(p, 80);
    // demo voice in the card
    await hold(p); await W(p, 300); await release(p); await W(p, 200);
    await p.locator("[data-demo-on]").click(); await W(p, 2400);
    await grab("demo voice listening"); await shot(p, `extra-ask-37-demo-voice-listening${sfx}.png`);
    await p.keyboard.press("Escape"); await W(p, 200);
    await grab("demo voice stopped"); await shot(p, `extra-ask-38-demo-voice-stopped${sfx}.png`);
    await reply(p).fill(""); await p.keyboard.press("Escape"); await W(p, 150);
    // Settings: the demo-voice switch, on, then off
    await p.locator("#setbtn").click(); await W(p, 250);
    await grab("settings demo on"); await shot(p, `extra-ask-35-settings-demo-voice-on${sfx}.png`);
    await p.locator("[data-demovoice]").click(); await W(p, 200);
    await grab("settings demo off"); await shot(p, `extra-ask-35-settings-demo-voice${sfx}.png`);
    await p.keyboard.press("Escape"); await W(p, 150);
    // sidebar labels: one tab paused for you, one you're driving
    await raise(p, { chat: "t4", kind: "browser", tab: "p3", text: "webkit.org wants a cookie choice before I can read the post." }); await W(p, 150);
    const bid = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code. I can't see your authenticator, so I've paused on that tab." }); await W(p, 200);
    await openCard(p, bid); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
    await p.evaluate(() => { dropToast(); A.feat = null; renderDock(); }); await W(p, 150);
    await grab("driving, labels"); await shot(p, `extra-ask-33-sidebar-labels${sfx}.png`);
    await p.locator('[data-row][data-id="phn"]').click(); await W(p, 300);
    await grab("left the tab, labels"); await shot(p, `extra-ask-33b-sidebar-labels-away${sfx}.png`);
    // one place to answer
    await p.locator('[data-row][data-id="t4"]').click(); await W(p, 250); await openCard(p, a4); await W(p, 150);
    await grab("answer in the card below"); await shot(p, `extra-ask-39-one-place-to-answer${sfx}.png`);
    await p.keyboard.press("Escape"); await W(p, 150);
    // the chip names the Space
    await p.locator('[data-space="hb"]').click(); await W(p, 250);
    await raise(p, { chat: "t3", kind: "question", text: "Force-push the rebased branch?", options: ["Force-push", "New PR"] }); await W(p, 300);
    await grab("chip names the Space"); await shot(p, `extra-ask-41-chip-names-space${sfx}.png`);
    // sidebar hidden: the count is on the chip
    await p.evaluate(() => { A.feat = null; renderDock(); }); await p.locator("#sidetog").click(); await W(p, 350);
    await grab("sidebar hidden"); await shot(p, `extra-ask-42-sidebar-hidden-count${sfx}.png`);
    const bad = all.filter((x) => x.ratio < 4.5);
    ok(`S ${scheme}: every text in the round-2 states is ≥4.5:1 with opacity blended in`, !bad.length && all.length > 150, bad.slice(0, 8).map((x) => `${x.what}/${x.t}:${x.ratio}`).join(" | ") + ` (n=${all.length}, min=${Math.min(...all.map((x) => x.ratio))})`);
    await ctx.close();
    // 390: driving
    { const { ctx, page: q } = await open({ scheme, w: 390, h: 800 });
      await q.evaluate(() => { open("pt3r"); if (S.colOpen) setCol(false, { focus: false }); }); await W(q, 300);
      const id = await raise(q, { chat: "t1", kind: "browser", tab: "pt3r", text: "GitHub wants you to confirm your password before I can edit the release." }); await W(q, 200);
      await openCard(q, id);
      if (scheme === "dark") await shot(q, "extra-ask-43-narrow-390-browser-card-dark.png");
      await q.locator("[data-ask-takeover]").click(); await W(q, 400);
      await q.evaluate(() => { A.feat = null; renderDock(); }); await W(q, 100);
      const r = await q.evaluate(`(${CONTRAST})(${JSON.stringify(SEL2)})`);
      ok(`S ${scheme} 390px driving: contrast holds in the bar and its count`, r.length > 4 && r.every((x) => x.ratio >= 4.5), r.filter((x) => x.ratio < 4.5).map((x) => x.t + ":" + x.ratio).join());
      if (scheme === "dark") await shot(q, "extra-ask-34-narrow-390-driving-dark.png");
      await q.evaluate(() => dropToast()); await W(q, 100);
      await shot(q, `extra-ask-34b-narrow-390-driving-settled${sfx}.png`);
      await ctx.close(); }
  }
});

/* part4>> */
/* <<part2 */
await step("R2 number keys", async () => {
  const { ctx, page: p } = await open();
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
  const a4 = await idOf(p, "t4"), n0 = await count(p);
  await openCard(p, a4);
  const h0 = (await cardState(p)).hint;
  ok("R2 (adjusted for item 4) the idle line is the voice hint for this mode; the digits are on the answers themselves as 1, 2, 3", h0 === IDLE(AUTO) && (await p.evaluate(() => [...document.querySelectorAll("[data-ask-option] kbd")].map((k) => k.textContent).join(""))) === "123", h0);
  // "2 weeks"
  await p.keyboard.type("2"); await W(p, 100);
  const s1 = await cardState(p);
  await T(p, 6400);
  const s1b = await cardState(p);
  await p.keyboard.type(" weeks"); await W(p, 100);
  const s2 = await cardState(p);
  ok("R2 “2 weeks”: typing 2 sends nothing, even after 3.4 s. It highlights the second answer and shows ⏎ to send", s1.card === a4 && s1.v === "2" && s1.hl === "2 Show me the diff first" && /⏎ to send “Show me the diff first”/.test(s1.hint) && s1b.card === a4 && (await count(p)) === n0 && (await msgsOf(p, "t4")).length === 1, JSON.stringify(s1));
  ok("R2 “2 weeks”: typing on turns it into ordinary text and removes the highlight", s2.v === "2 weeks" && s2.hl === "" && s2.hint === IDLE(AUTO) && (await count(p)) === n0, JSON.stringify(s2));
  await p.keyboard.press("Enter"); await W(p, 300);
  const m1 = await msgsOf(p, "t4");
  ok("R2 “2 weeks”: Enter sends the words you typed, not the second answer", m1.includes("2 weeks") && !m1.includes("Show me the diff first") && (await count(p)) === n0 - 1, m1.join("|"));
  await p.locator(".toast #undo").click(); await W(p, 300);
  const u = await cardState(p);
  ok("R2 Undo of that reopens the ask with “2 weeks” back in the reply", u.card === a4 && u.v === "2 weeks" && u.hl === "", JSON.stringify(u));
  // "100%"
  await reply(p).fill(""); await p.keyboard.type("1"); await W(p, 80);
  const p1 = await cardState(p);
  await p.keyboard.type("00%"); await W(p, 80);
  const p2 = await cardState(p);
  ok("R2 “100%”: 1 highlights the first answer and sends nothing; 100% is ordinary text", p1.hl === "1 Yes, go ahead" && p1.card === a4 && p2.v === "100%" && p2.hl === "" && (await count(p)) === n0, JSON.stringify([p1, p2]));
  await p.keyboard.press("Enter"); await W(p, 300);
  ok("R2 “100%”: Enter sends 100%", (await msgsOf(p, "t4")).includes("100%") && !(await msgsOf(p, "t4")).includes("Yes, go ahead"));
  await p.locator(".toast #undo").click(); await W(p, 300);
  // backspace, Later and back
  await reply(p).fill(""); await p.keyboard.type("3"); await W(p, 80);
  const b1 = await cardState(p);
  await p.keyboard.press("Backspace"); await W(p, 80);
  const b2 = await cardState(p);
  await p.keyboard.type("3"); await p.keyboard.press("Escape"); await W(p, 150); await p.keyboard.press(`${M}+j`); await W(p, 200);
  const b3 = await cardState(p);
  ok("R2 Backspace removes the highlight; putting the card away and coming back keeps it", b1.hl === "3 Not now" && b2.hl === "" && b2.v === "" && b3.card === a4 && b3.v === "3" && b3.hl === "3 Not now" && /⏎ to send “Not now”/.test(b3.hint), JSON.stringify([b1, b2, b3]));
  await p.keyboard.press("Enter"); await W(p, 300);
  const m3 = await msgsOf(p, "t4"), via = await p.evaluate((id) => asks[id].via, a4);
  ok("R2 3 then Enter sends the third answer, with Undo", m3.includes("Not now") && !m3.includes("3") && via === "pick" && (await vis(p, ".toast #undo")) && (await count(p)) === n0 - 1, m3.join("|") + via);
  await p.locator(".toast #undo").click(); await W(p, 300);
  ok("R2 Undo of a picked answer reopens the ask with an empty reply", (await cardState(p)).v === "" && (await cardState(p)).card === a4);
  // a digit with no such answer is just text; a click still sends at once
  await p.keyboard.press("Escape"); await W(p, 100);
  const two = await raise(p, { chat: "t2", kind: "question", text: "How many reviewers?", options: ["One", "Two"] }); await W(p, 200);
  await openCard(p, two); await p.keyboard.type("3"); await W(p, 80);
  const t3 = await cardState(p);
  await p.keyboard.press("Enter"); await W(p, 300);
  ok("R2 a digit with no matching answer is ordinary text: 3 on a two-answer ask highlights nothing and Enter sends “3”", t3.hl === "" && !/⏎ to send “/.test(t3.hint) && (await msgsOf(p, "t2")).includes("3"), JSON.stringify(t3));
  await openCard(p, a4);
  await p.locator("[data-ask-option]").nth(1).click(); await W(p, 250);
  ok("R2 clicking an answer still sends at once", (await msgsOf(p, "t4")).includes("Show me the diff first") && !(await vis(p, "[data-ask]")) && (await p.evaluate((id) => asks[id].via, a4)) === "pick");
  const noKs = await p.evaluate(() => { cardOpen(Object.values(asks).find((a) => a.state === "pending" && a.options.length > 1).id); return [...document.querySelectorAll("[data-ask-option]")].every((b) => !b.hasAttribute("aria-keyshortcuts")); });
  ok("R2 the answers no longer claim a one-key shortcut (aria-keyshortcuts gone)", noKs);
  await ctx.close();
});

await step("R3 dictation and edits", async () => {
  const { ctx, page: p } = await open();
  const a4 = await idOf(p, "t4"); await openCard(p, a4);
  await p.locator("[data-ask-mic]").click(); await W(p, 150);
  await say(p, "yes go"); await W(p, 80);
  await p.keyboard.type(" ahead!"); await W(p, 80);
  const e1 = await cardState(p);
  await say(p, "then merge"); await W(p, 80);
  const e2 = await cardState(p);
  ok("R3 edit while the toggle mic is listening: the next recognised words land after your edit instead of wiping it", e1.v === "yes go ahead!" && e2.v === "yes go ahead! then merge" && e2.mic === "true", JSON.stringify([e1.v, e2.v]));
  await p.keyboard.press("Home"); await p.keyboard.type("OK: "); await W(p, 60); await say(p, "today"); await W(p, 80);
  const e3 = await cardState(p);
  ok("R3 an edit in the middle is kept too", e3.v === "OK: yes go ahead! then merge today", e3.v);
  await p.keyboard.press(`${M}+a`); await p.keyboard.type("no"); await W(p, 60); await say(p, "wait for CI"); await W(p, 80);
  const e4 = await cardState(p);
  ok("R3 replacing everything while listening: the old words do not come back", e4.v === "no wait for CI", e4.v);
  await p.locator("[data-ask-mic]").click(); await W(p, 100); await p.keyboard.press("Enter"); await W(p, 300);
  ok("R3 what is sent is exactly what the reply showed", (await msgsOf(p, "t4")).includes("no wait for CI"));
  // the hand-back note
  await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
  await openCard(p, await idOf(p, "t1")); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
  await p.locator("[data-hb-mic]").click(); await W(p, 100); await say(p, "signed in"); await p.keyboard.type("!"); await W(p, 60); await say(p, "carry on"); await W(p, 80);
  const hbv = await p.locator("[data-hb-note]").inputValue();
  ok("R3 the same holds for the hand-back note", hbv === "signed in! carry on", hbv);
  await ctx.close();
});

await step("R4 no invented speech", async () => {
  const { ctx, page: p } = await open();
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
  await p.locator("[data-composer]").click(); await p.keyboard.type("half a thought");
  const n0 = await count(p), all0 = await p.evaluate(() => JSON.stringify(Object.values(items).filter((t) => t.kind === "chat").map((t) => [t.id, t.msgs.length])));
  // silent hold from the composer, held well past the old simulator's 1.4 s
  await hold(p); await W(p, 2600);
  const h = await cardState(p);
  await release(p); await W(p, 250);
  const r = await cardState(p);
  await T(p, 6600);
  const r2 = await cardState(p);
  ok("R4 silent Alt+Space, held 2.6 s: no words are inserted while you hold", h.v === "" && h.mic === "true" && /Release Alt\+Space/.test(h.hint), JSON.stringify(h));
  ok("R4 on release the reply is untouched and the line reads Didn't catch that. Try again or type.", r.v === "" && !r.cd && r.mic === "false" && /^Didn't catch that\. Try again or type\. · Use demo voice$/.test(r.hint), JSON.stringify(r));
  ok("R4 nothing is ever sent: 3.6 s later the ask is still open and no chat got a message", r2.card === r.card && !r2.cd && (await count(p)) === n0 && all0 === (await p.evaluate(() => JSON.stringify(Object.values(items).filter((t) => t.kind === "chat").map((t) => [t.id, t.msgs.length])))), JSON.stringify(r2));
  // with a draft already in the reply
  await p.keyboard.type("keep this"); await W(p, 60);
  await hold(p); await W(p, 1800); await release(p); await W(p, 250);
  const k = await cardState(p);
  ok("R4 a silent hold leaves a draft that was already there exactly as it was", k.v === "keep this" && !k.cd && /Didn't catch that/.test(k.hint), JSON.stringify(k));
  // the toggle mic, stopped with nothing heard
  await reply(p).fill(""); await p.locator("[data-ask-mic]").click(); await W(p, 1800); await p.locator("[data-ask-mic]").click(); await W(p, 150);
  const tg = await cardState(p);
  ok("R4 the mic button, stopped with nothing heard, says the same and types nothing", tg.v === "" && /Didn't catch that/.test(tg.hint), JSON.stringify(tg));
  // Use demo voice: one click from that line
  const lab0 = await p.evaluate(() => { const e = document.querySelector(".ak-demo"); return e.hidden || getComputedStyle(e).display === "none"; });
  await p.locator("[data-demo-on]").click(); await W(p, 2600);
  const dm = await p.evaluate(() => ({ on: S.demoVoice, ls: localStorage.getItem("cc-demovoice"), mic: document.querySelector("[data-ask-mic]").getAttribute("aria-pressed"), v: document.querySelector("[data-ask-reply]").value, label: (() => { const e = document.querySelector(".ak-demo"); return !e.hidden && getComputedStyle(e).display !== "none" ? e.innerText : ""; })(), foc: document.activeElement?.hasAttribute("data-ask-reply") }));
  ok("R4 “Use demo voice” is one click: it turns the switch on, starts listening and types sample words, and the card is labelled demo voice", lab0 && dm.on && dm.ls === "1" && dm.mic === "true" && dm.v.split(" ").length >= 4 && dm.label === "demo voice" && dm.foc, JSON.stringify(dm));
  await p.keyboard.press("Escape"); await W(p, 150);
  const dm2 = await cardState(p);
  await T(p, 6600);
  ok("R4 demo words never send by themselves: after the mic stops the line reads Demo voice typed that · ⏎ to send, and 3.6 s later nothing has gone", /Demo voice typed that · ⏎ to send/.test(dm2.hint) && !dm2.cd && (await cardState(p)).card === dm2.card && (await count(p)) === n0, JSON.stringify(dm2));
  // demo voice + push-to-talk on an ordinary question
  await reply(p).fill(""); await hold(p); await W(p, 1800);
  const dh = await cardState(p);
  await release(p); await W(p, 250);
  const dr = await cardState(p);
  await T(p, 6600);
  ok("R4 demo voice with Alt+Space on an ordinary question: sample words appear, release starts no countdown, nothing is sent", dh.v.split(" ").length >= 3 && !dr.cd && /Demo voice typed that/.test(dr.hint) && (await cardState(p)).card === dr.card && (await count(p)) === n0, JSON.stringify([dh.v, dr]));
  // real words added later to a reply demo voice wrote into still wait for Enter
  await p.evaluate(() => setDemo(false)); await hold(p); await W(p, 150); await say(p, "and ping me"); await release(p); await W(p, 250);
  const mixed = await cardState(p);
  await T(p, 6500);
  ok("R4 real words added to a reply that still holds demo words do not start the countdown either", !mixed.cd && /and ping me$/.test(mixed.v) && mixed.v.split(" ").length >= 6 && /⏎ sends\. Nothing goes until you press it\./.test(mixed.hint) && (await cardState(p)).card === mixed.card && (await count(p)) === n0, JSON.stringify(mixed));
  // Ctrl+Z outside a text box is the app's Undo only: it does not rewrite the reply behind your back
  await reply(p).fill("typed by me"); await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press(`${M}+z`); await W(p, 150);
  ok("R4 Ctrl+Z with focus outside a text box does not change the reply", (await reply(p).inputValue()) === "typed by me");
  // __dictate counts as real speech, demo voice on or off (a fresh ask, one demo voice has not touched)
  await p.keyboard.press("Escape"); await W(p, 100);
  await openCard(p, await raise(p, { chat: "t3", kind: "question", text: "Squash the commits?", options: ["Squash", "Keep them"] }));
  await p.evaluate(() => setDemo(true)); await setAuto(p, true); // the countdown is the subject of this one
  await reply(p).fill(""); await reply(p).focus(); await hold(p); await W(p, 1200);
  const sample = (await cardState(p)).v;
  await say(p, "show me the diff first"); await W(p, 400);
  const real = await cardState(p);
  await release(p); await W(p, 250);
  const realCd = (await cardState(p)).cd, who = await p.evaluate((id) => asks[id].chat, real.card);
  await T(p, 3400); await setAuto(p, AUTO);
  ok("R4 window.__dictate counts as real speech even with demo voice on: its words replace the sample ones, and they do send after the countdown", sample.split(" ").length >= 2 && real.v === "show me the diff first" && realCd && (await msgsOf(p, who)).includes("show me the diff first") && (await p.evaluate((id) => asks[id].via, real.card)) === "auto", JSON.stringify(real));
  // Settings
  await p.locator("#setbtn").click(); await W(p, 200);
  const st = await p.evaluate(() => { const b = document.querySelector("[data-demovoice]"); return { role: b.getAttribute("role"), on: b.getAttribute("aria-checked"), name: document.getElementById(b.getAttribute("aria-labelledby"))?.innerText, help: document.getElementById(b.getAttribute("aria-describedby"))?.innerText }; });
  await p.locator("[data-demovoice]").click(); await W(p, 150);
  const off = await p.evaluate(() => ({ on: S.demoVoice, ls: localStorage.getItem("cc-demovoice"), checked: document.querySelector("[data-demovoice]").getAttribute("aria-checked"), foc: document.activeElement?.hasAttribute("data-demovoice"), help: document.getElementById("demod").innerText }));
  ok("R4 Settings has a Demo voice switch (role switch, named, described) that turns it off again", st.role === "switch" && st.on === "true" && st.name === "Demo voice" && /sample words/.test(st.help) && !off.on && off.ls === "0" && off.checked === "false" && off.foc && /nothing is typed for you/.test(off.help), JSON.stringify([st, off]));
  await p.keyboard.press("Escape"); await W(p, 100);
  { const c2 = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const q = await c2.newPage(); await q.goto(URL); await W(q, 300);
    await q.locator("#setbtn").click(); await W(q, 200);
    const def = await q.evaluate(() => ({ on: S.demoVoice, checked: document.querySelector("[data-demovoice]").getAttribute("aria-checked") }));
    await q.locator("[data-demovoice]").click(); await W(q, 100); await q.reload(); await W(q, 300);
    ok("R4 Demo voice is off by default, and the switch is remembered across a reload", !def.on && def.checked === "false" && (await q.evaluate(() => S.demoVoice)) === true, JSON.stringify(def));
    await c2.close(); }
  // silent hold while driving
  await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
  await openCard(p, await idOf(p, "t1")); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
  await p.locator("[data-hb-note]").fill("my note"); await hold(p); await W(p, 1800); await release(p); await W(p, 250);
  const hb = await p.evaluate(() => ({ st: document.querySelector(".hb-st").innerText.replace(/\s+/g, " "), v: document.querySelector("[data-hb-note]").value }));
  await T(p, 6600);
  ok("R4 a silent hold while driving leaves the note alone, says Didn't catch that, and hands nothing back", hb.v === "my note" && /Didn't catch that\. Try again or type\. · Use demo voice/.test(hb.st) && (await vis(p, "[data-handback]")), JSON.stringify(hb));
  await ctx.close();
});

await step("R5 confirm asks", async () => {
  const { ctx, page: p } = await open();
  const seed = await p.evaluate(() => { const a = Object.values(asks).find((x) => x.confirm); return a ? { chat: a.chat, text: a.text, state: a.state, kind: a.kind, opts: a.options.join("|") } : null; });
  ok("R5 a confirm ask is seeded: Deploy … to production … now?", seed && seed.state === "pending" && /Deploy .*production.* now\?/.test(seed.text) && seed.opts === "Deploy now|Not yet", JSON.stringify(seed));
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200); await p.locator("[data-composer]").click();
  const id = await raise(p, { chat: "t2", kind: "question", confirm: true, text: "Deploy to production now?", options: ["Deploy", "Not yet"] }); await W(p, 300);
  const big = await p.locator(".akchip.big").innerText(), live = await p.locator("#asklive").innerText(), n0 = await count(p);
  ok("R5 the arrival chip and the announcement say it needs your OK", /needs your OK/.test(big) && /It needs your OK\./.test(live), big.replace(/\s+/g, " ") + " | " + live);
  await hold(p); await W(p, 150); await say(p, "yes deploy it"); await W(p, 80); await release(p); await W(p, 250);
  const r = await cardState(p), tag = await p.evaluate(() => { const e = document.querySelector("[data-ask] .ak-ok"); return e && e.offsetParent ? e.innerText : ""; });
  ok("R5 Alt+Space on a confirm ask: after release the words stay, no countdown starts, and the line reads Needs your OK · ⏎ to send", r.card === id && r.v === "yes deploy it" && !r.cd && r.hint === "Needs your OK · ⏎ to send" && !(await vis(p, ".cdbar")), JSON.stringify(r));
  ok("R5 the card is marked Needs your OK", tag === "Needs your OK", tag);
  await T(p, 6800);
  const r2 = await cardState(p);
  ok("R5 a confirm ask never auto-sends: 3.8 s later it is still pending with the words in the reply", r2.card === id && r2.v === "yes deploy it" && (await p.evaluate((id) => asks[id].state, id)) === "pending" && (await count(p)) === n0 && !(await msgsOf(p, "t2")).includes("yes deploy it"), JSON.stringify(r2));
  const guard = await p.evaluate((id) => resolveAsk(asks[id], "answer", "sneaky", { via: "auto" }), id);
  ok("R5 even asked directly, a timer cannot answer a confirm ask", guard === false && (await p.evaluate((id) => asks[id].state, id)) === "pending");
  await p.keyboard.press("Enter"); await W(p, 300);
  const sent = await p.evaluate((id) => ({ st: asks[id].state, via: asks[id].via, ans: asks[id].answer, undo: !!document.querySelector(".toast #undo") }), id);
  ok("R5 Enter sends it, with the usual 5-second Undo", sent.st === "answered" && sent.via === "enter" && sent.ans === "yes deploy it" && sent.undo, JSON.stringify(sent));
  await p.locator(".toast #undo").click(); await W(p, 300);
  await p.locator("[data-ask-option]").first().click(); await W(p, 250);
  ok("R5 clicking an answer on a confirm ask sends at once", (await msgsOf(p, "t2")).includes("Deploy") && (await p.evaluate((id) => asks[id].via, id)) === "pick");
  await T(p, 5200);
  // a browser ask counts as confirm
  const bid = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
  await openCard(p, bid);
  const btag = await p.evaluate(() => document.querySelector("[data-ask] .ak-ok")?.innerText);
  await hold(p); await W(p, 150); await say(p, "skip the sign-in and use the token"); await release(p); await W(p, 250);
  const b = await cardState(p);
  await T(p, 6600);
  ok("R5 (adjusted in round 4) a browser ask always counts as confirm: marked Waits for ⏎ only when auto-send is on, dictated words wait for Enter", btag === (AUTO ? "Waits for ⏎" : undefined) && !b.cd && b.hint === "Waits for ⏎ to send" && (await p.evaluate((id) => asks[id].state, bid)) === "pending", JSON.stringify(b));
  await p.keyboard.press("Escape"); await W(p, 150);
  // an ordinary question keeps the countdown and the Undo
  const oid = await raise(p, { chat: "t3", kind: "question", text: "Squash the commits?", options: ["Squash", "Keep them"] }); await W(p, 200);
  await openCard(p, oid); await setAuto(p, true); // the countdown is the subject
  const otag = await p.evaluate(() => !!document.querySelector("[data-ask] .ak-ok"));
  await hold(p); await W(p, 150); await say(p, "squash them"); await release(p); await W(p, 250);
  const o = await cardState(p);
  await T(p, 3300);
  const os = await p.evaluate((id) => ({ st: asks[id].state, via: asks[id].via, undo: !!document.querySelector(".toast #undo") }), oid);
  await T(p, 4200); const u1 = await vis(p, ".toast #undo"); await T(p, 1000); const u2 = await vis(p, ".toast"); await setAuto(p, AUTO);
  ok("R5 an ordinary question keeps the 3-second countdown and the 5-second Undo", !otag && o.cd && /Sending in 3…/.test(o.hint) && os.st === "answered" && os.via === "auto" && os.undo && u1 && !u2, JSON.stringify([o, os, u1, u2]));
  // the transcript and Settings
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 250);
  const inl = await p.evaluate(() => document.querySelector("#convo [data-askp] .ak-ok")?.innerText);
  await p.locator("#setbtn").click(); await W(p, 200);
  const set = await p.locator('[data-popover="settings"]').innerText();
  ok("R5 (adjusted in round 4) the browser ask in the transcript is marked the same way, and Settings says confirm asks always wait for you", inl === (AUTO ? "Waits for ⏎" : undefined) && /Send dictated replies automatically/.test(set) && /After 3 seconds/.test(set) && /Never/.test(set) && /An ask the agent marks as needing your OK \(for example deploy, delete or pay\), or anything in the browser, always waits for you to press ⏎\./.test(set), inl + " | " + set.replace(/\s+/g, " ").slice(-330));
  await ctx.close();
});

/* part2>> */
/* <<part3 */
await step("R6 sidebar labels", async () => {
  const { ctx, page: p } = await open();
  const lab = (id) => p.evaluate((id) => { const r = document.querySelector(`[data-row][data-id="${id}"]`); return { meta: r?.querySelector(".meta.needs")?.textContent ?? null, aria: r?.getAttribute("aria-label") ?? "", vis: !!r?.querySelector(".meta.needs")?.offsetParent }; }, id);
  const l0 = await lab("p1");
  const id = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 250);
  const l1 = await lab("p1"), chat1 = await lab("t1");
  ok("R6 while its browser ask is pending the tab's row says paused for you, in text, and the chat's row says needs you", l0.meta === null && l1.meta === "paused for you" && l1.vis && /, paused for you/.test(l1.aria) && chat1.meta === "needs you", JSON.stringify([l0.meta, l1, chat1.meta]));
  await openCard(p, id); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
  await p.locator("[data-hb-note]").fill("code entered");
  const l2 = await lab("p1");
  ok("R6 while you drive it the row says you're driving", l2.meta === "you're driving" && /, you're driving/.test(l2.aria), JSON.stringify(l2));
  await p.locator('[data-row][data-id="phn"]').click(); await W(p, 300);
  const l3 = await lab("p1"), away = await p.evaluate(() => ({ hb: !!document.querySelector(".hb"), drive: !!S.drive, cur: S.cur }));
  ok("R6 leaving the tab does not hide the state: the bar is gone but the row still says you're driving", !away.hb && away.drive && away.cur === "phn" && l3.meta === "you're driving" && l3.vis, JSON.stringify([away, l3]));
  await p.locator('[data-row][data-id="p1"]').click(); await W(p, 300);
  const back = await p.evaluate(() => ({ hb: !!document.querySelector("[data-handback]"), note: document.querySelector("[data-hb-note]")?.value, cur: S.cur, frame: !!document.querySelector(".hbframe") }));
  ok("R6 clicking the row returns to the driving view, with Hand back and the note you had typed", back.hb && back.frame && back.cur === "p1" && back.note === "code entered", JSON.stringify(back));
  // from the chat: Take over on an ask you already drive goes back to the same drive, note intact
  await p.locator('[data-row][data-id="phn"]').click(); await W(p, 200);
  await openCard(p, id);
  await p.locator("[data-ask-takeover]").click(); await W(p, 300);
  const again = await p.evaluate(() => ({ hb: !!document.querySelector("[data-handback]"), note: document.querySelector("[data-hb-note]")?.value, toast: document.querySelector(".toast")?.innerText ?? "" }));
  ok("R6 the card's Take over on a tab you already drive returns to it and keeps the note", again.hb && again.note === "code entered", JSON.stringify(again));
  await p.locator("[data-handback]").click(); await W(p, 300);
  const l4 = await lab("p1");
  ok("R6 after Hand back the label is gone", l4.meta === null && !/you're driving|paused for you/.test(l4.aria), JSON.stringify(l4));
  await p.locator(".toast #undo").click(); await W(p, 300);
  ok("R6 Undo of Hand back brings the label back", (await lab("p1")).meta === "you're driving");
  // skipping clears paused for you; the seeded browser ask shows it in its own Space
  await p.locator("[data-handback]").click(); await W(p, 150); await T(p, 5300);
  await p.locator('[data-space="hb"]').click(); await W(p, 250);
  const seedLab = await lab("h5p");
  await openCard(p, await idOf(p, "h5")); await p.locator("[data-ask-skip]").click(); await W(p, 300);
  ok("R6 the seeded paused tab is labelled in its Space, and Skip clears it", seedLab.meta === "paused for you" && (await lab("h5p")).meta === null, JSON.stringify(seedLab));
  await ctx.close();
});

await step("R7 one place to answer", async () => {
  const { ctx, page: p } = await open();
  await p.locator('[data-row][data-id="t4"]').click(); await W(p, 250);
  const a4 = await idOf(p, "t4"), second = await raise(p, { chat: "t4", kind: "question", text: "Also bump the minimum macOS version?", options: ["Bump it", "Leave it"] }); await W(p, 250);
  const blk = (id) => p.evaluate((id) => { const b = document.querySelector(`#convo [data-askp="${id}"]`); if (!b) return null; const vis = (e) => !!e && e.getClientRects().length > 0; return { btns: [...b.querySelectorAll("[data-askin]")].filter(vis).length, note: vis(b.querySelector(".m-incard")) ? b.querySelector(".m-incard").innerText : "" }; }, id);
  const b0 = await blk(a4);
  await openCard(p, a4);
  const b1 = await blk(a4), o1 = await blk(second);
  ok("R7 while the card is open for an ask, the same ask's buttons in the transcript are replaced by Answer in the card below", b0.btns === 3 && b0.note === "" && b1.btns === 0 && b1.note === "Answer in the card below", JSON.stringify([b0, b1]));
  ok("R7 another ask in the same transcript keeps its buttons", o1.btns === 2 && o1.note === "", JSON.stringify(o1));
  await p.keyboard.press(`${M}+j`); await W(p, 200);
  const sw = [await blk(a4), await blk(second), (await cardState(p)).card];
  ok("R7 stepping the card to the other ask moves the note with it", sw[2] === second && sw[0].btns === 3 && sw[1].btns === 0 && sw[1].note === "Answer in the card below", JSON.stringify(sw));
  await p.keyboard.press("Escape"); await W(p, 200);
  const b2 = await blk(a4), o2 = await blk(second);
  ok("R7 putting the card away brings the buttons back", b2.btns === 3 && b2.note === "" && o2.btns === 2, JSON.stringify([b2, o2]));
  await openCard(p, a4); await raise(p, { chat: "t4", kind: "question", text: "Third thing?", options: ["Yes"] }); await W(p, 250);
  ok("R7 the note survives a redraw of the transcript while the card stays open", (await blk(a4)).btns === 0 && (await blk(a4)).note === "Answer in the card below");
  await p.locator("[data-ask-option]").first().click(); await W(p, 300);
  ok("R7 answering in the card clears that block and leaves the others", (await blk(a4)) === null && (await blk(second)).btns === 2);
  await ctx.close();
});

await step("R8 narrow", async () => {
  { const { ctx, page: p } = await open({ w: 390, h: 800 });
    const bad = [];
    const boxes = (sels) => p.evaluate((sels) => sels.map((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && getComputedStyle(x).visibility !== "hidden"); if (!e) return null; const r = e.getBoundingClientRect(); return { s, x: r.left, y: r.top, r: r.right, b: r.bottom }; }), sels);
    const c0 = await p.evaluate(() => { const e = [...document.querySelectorAll("[data-ask-count]")]; return { n: e.length, vis: e.map((x) => !!x.offsetParent && x.getBoundingClientRect().width > 0), txt: e.map((x) => x.innerText), where: e.map((x) => (x.closest("#akdock") ? "chip" : x.closest("#col") ? "column" : "other")) }; });
    ok("R8 390px, column collapsed: the count is on a visible element, the chip", c0.n === 1 && c0.vis[0] && c0.where[0] === "chip" && /^1 here$/.test(c0.txt[0]) && (await count(p)) === 1, JSON.stringify(c0));
    await p.keyboard.press(`${M}+j`); await W(p, 250);
    const cc = await p.evaluate(() => { const e = [...document.querySelectorAll("[data-ask-count]")]; return { n: e.length, vis: e.map((x) => !!x.offsetParent && x.getBoundingClientRect().width > 0), txt: e.map((x) => x.innerText.trim()), where: e.map((x) => (x.closest("[data-ask]") ? "card" : "other")), fits: (() => { const h = document.querySelector(".ak-hd").getBoundingClientRect(), k = document.querySelector(".ak-nav").getBoundingClientRect(); return k.right <= h.right + 0.5 && k.left >= h.left; })() }; });
    ok("R8 390px with the card open: the card carries the count, so it is still on something visible", cc.n === 1 && cc.vis[0] && cc.where[0] === "card" && cc.txt[0] === "1 needs you" && cc.fits && (await count(p)) === 1, JSON.stringify(cc));
    await shot(p, "extra-ask-44-narrow-390-card-count.png");
    await p.keyboard.press("Escape"); await W(p, 200);
    await p.locator("#sidetog2").click(); await W(p, 350);
    const c1 = await p.evaluate(() => { const e = [...document.querySelectorAll("[data-ask-count]")]; return { n: e.length, where: e.map((x) => (x.closest("#akdock") ? "chip" : x.closest("#col") ? "column" : "other")), vis: e.map((x) => !!x.offsetParent) }; });
    await p.keyboard.press("Escape"); await W(p, 300);
    ok("R8 with the column overlay open the count is the header's again, and only one element carries it", c1.n === 1 && c1.where[0] === "column" && c1.vis[0], JSON.stringify(c1));
    // driving on a page that also has Back to pinned page
    await p.evaluate(() => { open("pt3r"); if (S.colOpen) setCol(false, { focus: false }); }); await W(p, 300);
    const id = await raise(p, { chat: "t1", kind: "browser", tab: "pt3r", text: "GitHub wants you to confirm your password before I can edit the release." }); await W(p, 200);
    await openCard(p, id); await p.locator("[data-ask-takeover]").click(); await W(p, 400);
    await p.evaluate(() => { A.feat = null; renderDock(); }); await W(p, 100);
    const d = await p.evaluate(() => { const m = document.querySelector("[data-hb-more]"); return { chip: !!document.querySelector("#akdock [data-akchip]"), more: m ? m.innerText.replace(/\s+/g, " ") : null, moreVis: !!m?.offsetParent, counts: [...document.querySelectorAll("[data-ask-count]")].map((x) => [x.closest(".hb") ? "bar" : "other", x.innerText, !!x.offsetParent]), tight: document.querySelector(".hb").classList.contains("tight"), toast: !!document.querySelector(".toast"), pin: !!document.querySelector(".pinchip")?.offsetParent }; });
    ok("R8 390px while driving: the chip is gone and the driving bar carries the count itself", !d.chip && d.tight && d.moreVis && /^2 need you$/.test(d.more) && d.counts.length === 1 && d.counts[0][0] === "bar" && d.counts[0][2] && (await count(p)) === 2, JSON.stringify(d));
    const bx = (await boxes([".toast", ".hb", ".pinchip", "#akdock > *"])).filter(Boolean);
    for (let i = 0; i < bx.length; i++) { if (bx[i].x < -0.5 || bx[i].r > 390.5 || bx[i].b > 800.5) bad.push(bx[i].s + " off screen"); for (let j = i + 1; j < bx.length; j++) if (hit(bx[i], bx[j])) bad.push(`${bx[i].s} over ${bx[j].s}`); }
    ok("R8 390px while driving: at most the toast, the bar and Back to pinned page are stacked, none overlapping, all on screen", !bad.length && bx.length <= 3 && d.pin, bad.join("; ") + " " + bx.map((b) => b.s).join());
    await shot(p, "extra-ask-34-narrow-390-driving.png");
    await p.locator("[data-hb-more]").click(); await W(p, 300);
    const viaBar = await cardState(p);
    const both = await p.evaluate(() => [...document.querySelectorAll("[data-ask-count]")].map((x) => [x.closest("[data-ask]") ? "card" : x.closest(".hb") ? "bar" : "other", !!x.offsetParent]));
    ok("R8 the count in the bar opens the next ask that isn't the one you're driving, and the count is still carried once", viaBar.card && viaBar.card !== id && both.length === 1 && both[0][0] === "card" && both[0][1] && (await count(p)) === 2, JSON.stringify([viaBar, both]));
    // footer hints at 390
    const fits = () => p.evaluate(() => { const h = document.querySelector("#ak-hint"), c = document.querySelector("[data-ask]").getBoundingClientRect(); const kids = [...h.querySelectorAll("button, span")].filter((e) => e.getClientRects().length && !e.classList.contains("sr")); let t = h.innerText; h.querySelectorAll(".sr").forEach((x) => (t = t.replace(x.innerText, ""))); return { t: t.replace(/\s+/g, " ").trim(), clipped: [...h.children].some((e) => !e.classList.contains("sr") && e.scrollWidth > e.clientWidth + 1), out: kids.some((e) => e.getBoundingClientRect().right > c.right + 0.5), over: (() => { const r = document.querySelector(".ak-r").getBoundingClientRect(); return kids.some((e) => e.getBoundingClientRect().right > r.left + 0.5); })() }; });
    const f1 = await fits(), plain = await p.evaluate(() => autoFor(asks[A.open]));
    ok("R8 (adjusted for item 4) below 440px the idle voice hint is the short form and is not cut off", f1.t === (plain ? "Hold Alt+Space · sends after 3 s" : "Hold Alt+Space · ⏎ sends") && !f1.clipped && !f1.out && !f1.over, JSON.stringify(f1));
    await p.locator("[data-ask-mic]").click(); await W(p, 150); const f2 = await fits();
    await p.locator("[data-ask-mic]").click(); await W(p, 150); const f3 = await fits();
    ok("R8 so are the listening line and Didn't catch that · Use demo voice", f2.t === "Listening · esc stops" && !f2.clipped && !f2.over && f3.t === "Didn't catch that. · Use demo voice" && !f3.clipped && !f3.out && !f3.over, JSON.stringify([f2, f3]));
    await shot(p, "extra-ask-36-narrow-390-didnt-catch.png");
    await p.keyboard.type("2"); await W(p, 100); const f4 = await fits();
    await setAuto(p, true); await reply(p).fill(""); await hold(p); await W(p, 120); const f5h = await fits(); await say(p, "ok"); await release(p); await W(p, 200); const f5 = await fits();
    ok("R8 and the digit line and the countdown", f4.t === "⏎ to send" && !f4.clipped && !f4.over && f5.t === "Sending in 3… · Edit · Cancel" && !f5.clipped && !f5.out && !f5.over && f5h.t === "Release to send in 3 s · esc discards" && !f5h.clipped && !f5h.out && !f5h.over, JSON.stringify([f4, f5h, f5]));
    await p.keyboard.press("Escape"); await W(p, 100);
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    const where = () => p.evaluate(() => [...document.querySelectorAll("[data-ask-count]")].map((x) => [x.closest("#akdock") ? "chip" : x.closest("#col") ? "column" : "other", !!x.offsetParent && x.getBoundingClientRect().width > 0, x.innerText.replace(/\s+/g, " ")]));
    const w0 = await where();
    await p.locator("#sidetog").click(); await W(p, 350);
    const w1 = await where(), n1 = await count(p);
    await raise(p, { chat: "t2", ...Q1 }); await W(p, 300);
    const wb = await where(), nb = await count(p), bigTxt = (await p.locator(".akchip.big").innerText()).replace(/\s+/g, " ");
    await shot(p, "extra-ask-45-sidebar-hidden-arrival.png");
    ok("R8 with the sidebar hidden, the arrival chip carries the count as well", wb.length === 1 && wb[0][0] === "chip" && wb[0][1] && wb[0][2] === "2" && nb === 2 && /Ship the fix/.test(bigTxt), JSON.stringify(wb) + bigTxt);
    await T(p, 12000);
    const w2 = await where(), n2 = await count(p);
    await p.locator("#sidetog2").click(); await W(p, 350);
    const w3 = await where();
    ok("R8 1440px with the sidebar hidden: the count moves to the chip, stays right as asks arrive, and goes back to the header when the sidebar returns", w0.length === 1 && w0[0][0] === "column" && w1.length === 1 && w1[0][0] === "chip" && w1[0][1] && n1 === 1 && w2.length === 1 && w2[0][0] === "chip" && n2 === 2 && w3.length === 1 && w3[0][0] === "column" && w3[0][1], JSON.stringify([w0, w1, w2, w3]));
    // sidebar hidden, driving, and the driven ask is the only one in this Space
    await p.locator("#sidetog").click(); await W(p, 300);
    await p.evaluate(() => { for (const a of Object.values(asks)) if (a.state === "pending") resolveAsk(a, "answer", "ok", { quiet: true }); }); await W(p, 200);
    const only = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
    await openCard(p, only); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
    await p.evaluate(() => { A.feat = null; renderDock(); }); await W(p, 100);
    const wd = await where(), bar = await p.evaluate(() => { const b = document.querySelector("[data-hb-more]"); return b ? { t: b.innerText.replace(/\s+/g, " ").trim(), dis: b.disabled, inBar: !!b.closest(".hb"), chip: !!document.querySelector("#akdock [data-akchip]:not(.big)") } : null; });
    await shot(p, "extra-ask-46-sidebar-hidden-driving.png");
    ok("R8 sidebar hidden while driving the only ask in this Space: the bar still shows the count (not a button, there is nothing else to open)", wd.length === 1 && wd[0][1] && bar && bar.inBar && bar.dis && /^1 needs you$/.test(bar.t) && (await count(p)) === 1, JSON.stringify([wd, bar]));
    await raise(p, { chat: "t3", kind: "question", text: "Tag the release?", options: ["Tag it"] }); await W(p, 200); await p.evaluate(() => { A.feat = null; renderDock(); }); await W(p, 100);
    const bar2 = await p.evaluate(() => { const b = document.querySelector("[data-hb-more]"); return { t: b.innerText.replace(/\s+/g, " ").trim(), dis: b.disabled, chip: !!document.querySelector("#akdock [data-akchip]"), n: document.querySelectorAll("[data-ask-count]").length }; });
    ok("R8 another ask arrives: the same count becomes a button, and no separate chip stacks on the bar", bar2.t === "2 need you" && !bar2.dis && !bar2.chip && bar2.n === 1 && (await count(p)) === 2, JSON.stringify(bar2));
    await p.locator("[data-handback]").click(); await W(p, 300); await p.locator("#sidetog2").click(); await W(p, 300);
    const wide = (await (async () => { await p.keyboard.press(`${M}+j`); await W(p, 200); return cardState(p); })()).hint;
    ok("R8 (adjusted for item 4) at full width the hint keeps the long form", wide === IDLE(await p.evaluate(() => autoFor(asks[A.open]))), wide);
    await ctx.close(); }
});

await step("R9 aria-live", async () => {
  const { ctx, page: p } = await open();
  await p.evaluate(() => { window.__said = []; new MutationObserver(() => window.__said.push(document.querySelector("#asklive").textContent)).observe(document.querySelector("#asklive"), { childList: true, characterData: true, subtree: true }); });
  const o = { chat: "t2", kind: "question", text: "Run the migration?", options: ["Run it"] };
  await raise(p, o); await W(p, 400); await raise(p, o); await W(p, 400);
  const said = await p.evaluate(() => window.__said);
  const texts = said.filter(Boolean);
  ok("R9 two identical announcements are both announced: the live region is cleared, then set a beat later", texts.length === 2 && texts[0] === texts[1] && /Run the migration\?/.test(texts[0]) && said.length === 3 && said[1] === "", JSON.stringify(said.map((x) => x.slice(0, 30))));
  const timing = await p.evaluate(async () => { window.__agent.ask({ chat: "t3", kind: "question", text: "Tag it?", options: [] }); const now = document.querySelector("#asklive").textContent; await new Promise((r) => setTimeout(r, 150)); return [now, document.querySelector("#asklive").textContent.slice(0, 40)]; });
  ok("R9 it is empty at once and filled within 150 ms, so the arrival check at 500 ms still sees it", timing[0] === "" && /Tag it\?|has a question/.test(timing[1]), JSON.stringify(timing));
  await ctx.close();
});

await step("R10 labels and Esc", async () => {
  const { ctx, page: p } = await open();
  const id = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
  const texts = [];
  const grab = async (what) => texts.push([what, await p.evaluate(() => document.body.innerText + " " + [...document.querySelectorAll("[aria-label], [title]")].map((e) => (e.getAttribute("aria-label") || "") + " " + (e.getAttribute("title") || "")).join(" "))]);
  await openCard(p, id); await grab("card");
  const t1 = await p.locator("[data-ask-takeover]").innerText();
  await p.locator("[data-ask-takeover]").click(); await W(p, 300); await grab("driving");
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 300); await grab("chat while driving");
  const inl = await p.locator('#convo [data-askin][data-do="takeover"]').innerText();
  await p.locator('[data-row][data-id="phn"]').click(); await W(p, 200); await openCard(p, id); await grab("card while driving");
  const t2 = await p.locator("[data-ask-takeover]").innerText();
  const bad = texts.filter(([, t]) => /Go (back )?to the tab/i.test(t)).map(([w]) => w);
  ok("R10 (adjusted for item 3) it is Take over this tab in the card and the transcript; while you already drive the tab both read Back to the tab. Go to the tab is gone", !bad.length && /Take over this tab/.test(t1) && inl === "Back to the tab" && /Back to the tab/.test(t2), bad.join() + ` | ${t1} | ${inl} | ${t2}`.replace(/\s+/g, " "));
  await p.keyboard.press("Escape"); await W(p, 150);
  // Esc says what it does
  const q = await raise(p, { chat: "t2", ...Q1 }); await W(p, 200); await openCard(p, q);
  const idle = await cardState(p);
  await p.locator("[data-ask-mic]").click(); await W(p, 150);
  const lis = await cardState(p);
  await say(p, "open a PR"); await p.keyboard.press("Escape"); await W(p, 150);
  const stopped = await cardState(p);
  ok("R10 idle: Later carries esc. Listening on the mic: the line says esc stops, Later drops its esc, and Esc does stop and keep the words", /^Later esc$/.test(idle.later) && !/esc/.test(idle.hint) && /esc stops/.test(lis.hint) && lis.later === "Later" && stopped.mic === "false" && stopped.v === "open a PR" && stopped.card === q && /^Later esc$/.test(stopped.later), JSON.stringify([idle.later, lis, stopped.later]));
  await setAuto(p, true); await reply(p).fill(""); await hold(p); await W(p, 150);
  const held = await cardState(p);
  await say(p, "ship it"); await release(p); await W(p, 200);
  const cd = await cardState(p);
  await p.keyboard.press("Escape"); await W(p, 200);
  const disc = await cardState(p);
  ok("R10 (adjusted in round 4) holding Alt+Space: the line says esc discards; the countdown line ends Cancel (esc), once; and Esc does discard", /esc discards/.test(held.hint) && held.later === "Later" && cd.cd && /Cancel \(esc\)$/.test(cd.hint) && !/discards/.test(cd.hint) && cd.later === "Later" && !disc.cd && disc.v === "" && /Discarded\. Nothing was sent\./.test(disc.hint) && (await p.evaluate((q) => asks[q].state, q)) === "pending", JSON.stringify([held.hint, cd.hint, disc]));
  await p.keyboard.press("Escape"); await W(p, 150);
  await p.evaluate(() => open(S.drive.tab)); await W(p, 250);
  await p.locator("[data-hb-mic]").click(); await W(p, 150);
  const hb = await p.locator(".hb-st").innerText();
  ok("R10 the hand-back note says esc stops while its mic listens", /Listening · esc stops · ⏎ hands back/.test(hb.replace(/\s+/g, " ")), hb);
  await ctx.close();
});

await step("R11 the chip names the Space", async () => {
  const { ctx, page: p } = await open();
  await raise(p, { chat: "h2", kind: "question", text: "Keep the old lobby scene as a fallback?", options: ["Keep it", "Delete it"] }); await W(p, 300);
  const c1 = (await p.locator(".akchip.big").innerText()).replace(/\s+/g, " "), a1 = await p.locator(".akchip.big").getAttribute("aria-label");
  ok("R11 an ask from another Space: the chip reads needs you in 🎲 Hullabaloo", /Port lobby UI to Godot 4\.6 needs you in 🎲 Hullabaloo/.test(c1) && /, Hullabaloo:/.test(a1), c1 + " | " + a1);
  await p.locator('[data-space="hb"]').click(); await W(p, 250);
  await raise(p, { chat: "t2", ...Q1 }); await W(p, 300);
  const c2 = (await p.locator(".akchip.big").innerText()).replace(/\s+/g, " ");
  await raise(p, { chat: "h2", kind: "question", text: "Use containers everywhere?", options: ["Yes"] }); await W(p, 300);
  const c3 = (await p.locator(".akchip.big").innerText()).replace(/\s+/g, " ");
  ok("R11 from Hullabaloo, an ask in Copper Code reads needs you in 🟠 Copper Code; one in this Space names no Space", /⌘K searches open tabs needs you in 🟠 Copper Code/.test(c2) && /Port lobby UI to Godot 4\.6 needs you Use containers/.test(c3), c2 + " | " + c3);
  await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 300);
  const c4 = (await p.locator(".akchip.big").innerText()).replace(/\s+/g, " ");
  ok("R11 a browser ask elsewhere names both: needs you in the browser · 🟠 Copper Code", /needs you in the browser · 🟠 Copper Code/.test(c4), c4);
  // the compact chip: one other place is named, several are "elsewhere"
  await p.locator('[data-space="st"]').click(); await W(p, 250);
  await p.evaluate(() => { A.feat = null; renderDock(); }); await W(p, 100);
  const m1 = (await p.locator("[data-akchip]").innerText()).replace(/\s+/g, " ");
  await p.evaluate(() => { for (const a of Object.values(asks)) if (a.state === "pending" && items[a.chat].space !== "hb") resolveAsk(a, "answer", "ok", { quiet: true }); }); await W(p, 300);
  const m2 = (await p.locator("[data-akchip]").innerText()).replace(/\s+/g, " "), al = await p.locator("[data-akchip]").getAttribute("aria-label");
  ok("R11 (adjusted for item 9) the compact chip says · elsewhere for several places and names the Space when there is only one", /^\d+ need you · elsewhere/.test(m1) && /^5 need you · in 🎲 Hullabaloo/.test(m2) && /5 in 🎲 Hullabaloo/.test(al), m1 + " | " + m2 + " | " + al);
  await ctx.close();
});

await step("R12 room for the card", async () => {
  for (const [w, h] of [[1440, 900], [390, 800]]) {
    const { ctx, page: p } = await open({ w, h });
    await p.evaluate(() => { open("t1"); if (S.colOpen) setCol(false, { focus: false }); const t = items.t1; for (let i = 0; i < 6; i++) t.msgs.push(["agent", "A longer update number " + i + " so the transcript scrolls well past the bottom of the window."]); t.msgs.push(["agent", "THE LAST LINE"]); renderMain(); }); await W(p, 300);
    const gap = () => p.evaluate(() => { const c = document.querySelector("#convo"); c.scrollTop = c.scrollHeight; const last = [...c.querySelectorAll(".in > *")].at(-1).getBoundingClientRect(), d = document.querySelector("#akdock > *").getBoundingClientRect(); return { lastBottom: Math.round(last.bottom), dockTop: Math.round(d.top), dockH: Math.round(d.height), pad: main.dataset.akpad, clear: last.bottom <= d.top + 0.5, text: [...c.querySelectorAll(".in > *")].at(-1).innerText.slice(0, 30) }; });
    const chip = await gap();
    await p.keyboard.press(`${M}+j`); await W(p, 300);
    const card = await gap();
    const top = await p.evaluate(() => { const c = document.querySelector("#convo"); c.scrollTop = 0; const first = c.querySelector(".in > *").getBoundingClientRect(), cr = c.getBoundingClientRect(); return first.top >= cr.top - 1; });
    await p.keyboard.press("Escape"); await W(p, 250);
    const after = await gap();
    ok(`R12 ${w}px: with the card open the last message scrolls clear above it, the top is still reachable, and the room shrinks back for the chip`, chip.clear && card.clear && card.dockH > 150 && +card.pad > +chip.pad + 100 && top && after.clear && after.pad === chip.pad, JSON.stringify([chip, card, after]));
    await ctx.close();
  }
});

await step("R13 Alt+Space while typing", async () => {
  const { ctx, page: p } = await open();
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
  await p.locator("[data-composer]").click(); await p.keyboard.type("half a thought"); for (let i = 0; i < 4; i++) await p.keyboard.press("ArrowLeft");
  const b = await mark(p);
  await hold(p); await W(p, 400);
  const during = await p.evaluate(() => ({ cmp: document.querySelector("[data-composer]").value, draft: S.drafts.t1, reply: document.querySelector("[data-ask-reply]")?.value }));
  await release(p); await W(p, 200); await p.keyboard.press("Escape"); await W(p, 200);
  const a = await same(p);
  ok("R13 composer: Alt+Space inserts no character, and after Esc the same element has the same text and caret", during.cmp === "half a thought" && during.draft === "half a thought" && during.reply === "" && a.same && a.v === b.v && a.s === b.s, JSON.stringify([during, b, a]));
  await p.locator('[data-row][data-id="phn"]').click(); await W(p, 150); await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
  ok("R13 the composer draft is still there after going away and coming back", (await p.locator("[data-composer]").inputValue()) === "half a thought");
  await p.keyboard.press(`${M}+l`); await p.keyboard.type("arc he"); await W(p, 150);
  const fb = await mark(p);
  await hold(p); await W(p, 400);
  const fd = await p.evaluate(() => document.querySelector("#field").value);
  await release(p); await W(p, 200); await p.keyboard.press("Escape"); await W(p, 200);
  const fa = await same(p);
  ok("R13 field: the same. No character goes in, and Esc gives the field back with what you had typed and the caret at the end", !/arc he[\s\u00a0]/.test(fd) && fa.same && fa.v === "arc he" && fa.s === 6 && fb.tag === "INPUT" && (await vis(p, "#sugg")), JSON.stringify([fd, fa]));
  await p.keyboard.type("lp"); await W(p, 100);
  ok("R13 and you can carry on typing where you left off", (await p.locator("#field").inputValue()) === "arc help");
  // in the reply itself, and with Space still down after Alt comes up
  await p.keyboard.press("Escape"); await p.keyboard.press(`${M}+j`); await W(p, 200); await p.keyboard.type("abc");
  await hold(p); await W(p, 200); await p.keyboard.up("Alt"); await W(p, 100); await p.keyboard.press("Space").catch(() => {}); await p.keyboard.up("Space"); await W(p, 200);
  const rv = await cardState(p);
  ok("R13 in the ask reply too: holding and letting go types no space into the draft", rv.v === "abc", JSON.stringify(rv));
  await ctx.close();
});

/* part3>> */
/* ================= round 3 ================= */
const takeOver = async (p, id) => { await openCard(p, id); await p.locator("[data-ask-takeover]").click(); await W(p, 300); };
const hbNote = (p) => p.locator("[data-hb-note]").inputValue().catch(() => null);
const toastText = (p) => p.evaluate(() => document.querySelector(".toast")?.innerText.replace(/\s+/g, " ").trim() ?? "");

await step("X1 two takeovers keep both hand-back notes", async () => {
  const { ctx, page: p } = await open();
  const a1 = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." });
  const a2 = await raise(p, { chat: "t1", kind: "browser", tab: "p2", text: "The dev server wants you to accept its certificate." }); await W(p, 250);
  // the exact repro: take over p1, type a note; take over p2, type a note; reload
  await takeOver(p, a1); await p.locator("[data-hb-note]").click(); await p.keyboard.type("UNIQUE-p1"); await W(p, 100);
  await takeOver(p, a2); await p.locator("[data-hb-note]").click(); await p.keyboard.type("UNIQUE-p2"); await W(p, 400);
  const look = () => p.evaluate(([a1, a2]) => ({ n1: asks[a1].draft, n2: asks[a2].draft, st1: asks[a1].state, st2: asks[a2].state, drive: S.drive?.ask ?? null, bar: document.querySelector("[data-hb-note]")?.value ?? null, saved: (sessionStorage.getItem(SKEY) || "").match(/UNIQUE-p[12]/g)?.sort().filter((x, i, l) => l.indexOf(x) === i).join() ?? "" }), [a1, a2]);
  const before = await look();
  await p.reload(); await W(p, 400);
  const after = await look();
  ok("X1 exact repro (take over p1, note UNIQUE-p1; take over p2, note UNIQUE-p2; reload): the first note is still in the saved session, with its pending ask", before.n1 === "UNIQUE-p1" && before.n2 === "UNIQUE-p2" && after.n1 === "UNIQUE-p1" && after.n2 === "UNIQUE-p2" && after.st1 === "pending" && after.st2 === "pending" && after.saved === "UNIQUE-p1,UNIQUE-p2" && after.drive === a2 && after.bar === "UNIQUE-p2", JSON.stringify([before, after]));
  await p.evaluate(() => { dropToast(); }); await takeOver(p, a1); await p.evaluate(() => { dropToast(); A.feat = null; renderDock(); }); await W(p, 100);
  const back1 = await hbNote(p), cur1 = await p.evaluate(() => S.cur);
  await shot(p, "extra-ask-50-two-takeovers-note-p1.png");
  await takeOver(p, a2); await p.evaluate(() => { dropToast(); A.feat = null; renderDock(); }); await W(p, 100);
  const back2 = await hbNote(p), cur2 = await p.evaluate(() => S.cur);
  await shot(p, "extra-ask-51-two-takeovers-note-p2.png");
  ok("X1 back on each tab, its own note is in the bar again", back1 === "UNIQUE-p1" && cur1 === "p1" && back2 === "UNIQUE-p2" && cur2 === "p2", JSON.stringify([back1, cur1, back2, cur2]));
  // Undo of the second takeover puts you back in the first drive
  await takeOver(p, a1); await p.locator(".toast #undo").click(); await W(p, 300);
  const u = await p.evaluate(() => ({ drive: S.drive?.ask ?? null, cur: S.cur, bar: document.querySelector("[data-hb-note]")?.value ?? null, card: A.open }));
  ok("X1 Undo of a takeover made while driving another tab returns you to that drive, with its note, and reopens the ask", u.drive === a2 && u.cur === "p2" && u.bar === "UNIQUE-p2" && u.card === a1 && (await p.evaluate((id) => asks[id].draft, a1)) === "UNIQUE-p1", JSON.stringify(u));
  await p.keyboard.press("Escape"); await W(p, 150);
  // a completed hand-back uses the note and, once final, clears it; the other note stays
  await takeOver(p, a1); await p.locator("[data-handback]").click(); await W(p, 300);
  const hb1 = await p.evaluate(([a1, a2]) => ({ msg: items.t1.msgs.at(-1)[1], n2: asks[a2].draft, st1: asks[a1].state }), [a1, a2]);
  await p.locator(".toast #undo").click(); await W(p, 300);
  const un = await p.evaluate((a1) => ({ drive: S.drive?.ask ?? null, bar: document.querySelector("[data-hb-note]")?.value ?? null, n1: asks[a1].draft }), a1);
  await p.locator("[data-handback]").click(); await W(p, 150); await T(p, 5200);
  const fin = await p.evaluate(([a1, a2]) => ({ st1: asks[a1].state, fin1: asks[a1].final, n1: asks[a1].draft, n2: asks[a2].draft, st2: asks[a2].state }), [a1, a2]);
  ok("X1 handing p1 back sends its note, Undo brings the drive and the note back, and the other tab's note is untouched throughout", hb1.msg === "Handed back: UNIQUE-p1" && hb1.st1 === "handed" && hb1.n2 === "UNIQUE-p2" && un.drive === a1 && un.bar === "UNIQUE-p1" && un.n1 === "UNIQUE-p1" && fin.st1 === "handed" && fin.fin1 === true && fin.n1 === "" && fin.n2 === "UNIQUE-p2" && fin.st2 === "pending", JSON.stringify([hb1, un, fin]));
  // closing the tab you drive ends the drive but keeps the note with the ask; clearing the field is the deliberate discard
  await takeOver(p, a2); await p.keyboard.press(`${M}+w`); await W(p, 300);
  const closed = await p.evaluate((a2) => ({ drive: !!S.drive, n2: asks[a2].draft, st: asks[a2].state }), a2);
  await takeOver(p, a2);
  const reopened = await hbNote(p);
  await p.locator("[data-hb-note]").click(); await p.keyboard.press(`${M}+a`); await p.keyboard.press("Backspace"); await W(p, 100);
  ok("X1 closing the driven tab keeps the note with its ask (Take over again shows it); clearing the field yourself is what discards it", !closed.drive && closed.n2 === "UNIQUE-p2" && closed.st === "pending" && reopened === "UNIQUE-p2" && (await p.evaluate((a2) => asks[a2].draft, a2)) === "", JSON.stringify([closed, reopened]));
  await ctx.close();
});

await step("X2 Ctrl+Z after a voice reply sent from the composer", async () => {
  const { ctx, page: p } = await open();
  await p.evaluate(() => open("t2")); await W(p);
  await p.locator("[data-composer]").click(); await p.keyboard.type("abc");
  const id = await idOf(p, "t4");
  const st = () => p.evaluate((id) => ({ st: asks[id].state, foc: document.activeElement?.matches?.("[data-composer]") || false, focId: document.activeElement?.id || "", cmp: document.querySelector("[data-composer]").value, card: A.open, reply: document.querySelector("[data-ask-reply]")?.value ?? null, toast: document.querySelector(".toast")?.innerText.replace(/\s+/g, " ").trim() ?? "", kbd: (() => { const k = document.querySelector(".toast #undo kbd"); return !!k && !k.hidden && k.getClientRects().length > 0; })() }), id);
  // the exact repro
  await hold(p); await W(p, 200); await say(p, "yes go ahead"); await release(p); await W(p, 150); await sendSpoken(p); await W(p, 150);
  const sent = await st();
  await p.keyboard.press("Control+z"); await W(p, 300);
  const z = await st();
  ok("X2 exact repro (composer “abc”, hold Alt+Space, say “yes go ahead”, it sends, focus is back in the composer, Ctrl+Z): the reply is pulled back and the composer still reads abc", sent.st === "answered" && sent.foc && sent.cmp === "abc" && z.st === "pending" && z.cmp === "abc" && z.card === id && z.reply === "yes go ahead" && z.toast === "", JSON.stringify([sent, z]));
  ok("X2 the toast states the shortcut next to Undo while it applies", /“yes go ahead” Undo Ctrl\+Z$/.test(sent.toast) && sent.kbd, sent.toast);
  // once you have typed since the send, Ctrl+Z is the text box's own undo again
  await p.keyboard.press("Enter"); await W(p, 250);
  const again = await st();
  await p.keyboard.type("d"); await W(p, 80);
  const typed = await st();
  await p.keyboard.press("Control+z"); await W(p, 300);
  const tz = await st();
  ok("X2 once you have typed in the box since the send, Ctrl+Z is text undo again: it takes back your typing, the reply stays sent, and the toast stops showing the shortcut", again.st === "answered" && again.foc && again.kbd && typed.cmp === "abcd" && !typed.kbd && tz.st === "answered" && tz.cmp !== "abcd" && "abcd".startsWith(tz.cmp) && tz.card === null && /Undo/.test(tz.toast), JSON.stringify([again, typed, tz]));
  // Undo is one Tab away from where focus is, and Tab again goes back
  await p.keyboard.press("Tab"); await W(p, 80);
  const tab1 = await st();
  const ring = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + " " + s.outlineWidth; });
  await p.keyboard.press("Tab"); await W(p, 80);
  const tab2 = await st();
  await p.keyboard.press("Tab"); await W(p, 80);
  const tab3 = await st();
  ok("X2 one Tab from the composer lands on the toast's Undo (with a focus ring); Tab again returns to the composer; after that Tab moves on as usual", tab1.focId === "undo" && /solid 2px/.test(ring) && tab2.foc && tab3.focId !== "undo" && !tab3.foc, JSON.stringify([tab1.focId, ring, tab2.foc, tab3.focId]));
  await p.locator("[data-composer]").focus(); await p.locator(".toast #undo").click(); await W(p, 300); await p.keyboard.press("Enter"); await W(p, 250);
  await p.keyboard.press("Tab"); await W(p, 80); await p.keyboard.press("Enter"); await W(p, 300);
  const viaTab = await st();
  await p.keyboard.press("Escape"); await W(p, 200);
  const esc = await st();
  ok("X2 Tab then Enter undoes the reply from the keyboard, and Esc on the reopened card goes back to the composer", viaTab.st === "pending" && viaTab.card === id && viaTab.reply === "yes go ahead" && esc.foc && esc.card === null, JSON.stringify([viaTab, esc]));
  // an ordinary Undo toast (not an ask) leaves Ctrl+Z in a text box alone
  await p.evaluate(() => togglePin("phn")); await W(p, 200);
  const pinToast = await toastText(p);
  await p.locator("[data-composer]").focus(); await p.keyboard.type("e"); await p.keyboard.press("Control+z"); await W(p, 200);
  ok("X2 a toast that is not about an ask does not take Ctrl+Z away from a text box", /Undo$/.test(pinToast) && (await p.evaluate(() => items.phn.section)) === "pinned", pinToast);
  await ctx.close();
});

await step("X3 Back to the tab", async () => {
  const { ctx, page: p } = await open();
  const a = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code. I can't see your authenticator, so I've paused on that tab." }); await W(p, 250);
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 250);
  const btns = () => p.evaluate((a) => [...document.querySelectorAll(`#convo [data-askp="${a}"] [data-askin]`)].map((b) => b.innerText.trim()), a);
  const b0 = await btns(), badge0 = await p.evaluate((a) => document.querySelector(`#convo [data-askp="${a}"] .ak-ok`)?.innerText, a);
  await takeOver(p, a); await p.locator("[data-hb-note]").click(); await p.keyboard.type("almost there"); await W(p, 100);
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 300);
  await p.evaluate(() => { dropToast(); A.feat = null; renderDock(); }); await W(p, 100);
  const b1 = await btns();
  await shot(p, "extra-ask-52-back-to-the-tab.png");
  await openCard(p, a);
  const card = await p.evaluate(() => ({ btn: document.querySelector("[data-ask-takeover]").innerText.replace(/\s+/g, " ").trim(), note: document.querySelector(".ak-acts .note").innerText, badge: document.querySelector("[data-ask] .ak-ok")?.innerText }));
  const cs0 = await cardState(p); await p.keyboard.press("1"); await W(p, 100);
  const cs1 = await cardState(p), hl = await p.locator("[data-ask] .ak-o.hl").count();
  await p.keyboard.press("Backspace"); await p.keyboard.press("Escape"); await W(p, 200);
  ok("X3 before you take over the transcript offers Take over this tab, then Skip this step", b0.join("|") === "Take over this tab|Skip this step", b0.join("|"));
  ok("X3 while you already drive the tab the transcript's first button reads Back to the tab, with Hand back to Claude second", b1.join("|") === "Back to the tab|Hand back to Claude", b1.join("|"));
  ok("X3 (adjusted in round 5) the card says the same while you drive: Back to the tab; its reply holds your hand-back note and the line says ⏎ hands back; a 1 typed there is note text, not a pick", card.btn === "Back to the tab" && /You're driving it/.test(card.note) && cs0.v === "almost there" && cs0.hint === "Hold Alt+Space to talk · ⏎ hands back" && cs1.v === "almost there1" && cs1.hint === cs0.hint && hl === 0, JSON.stringify([card, cs0, cs1, hl]));
  ok("X-nit (adjusted in round 4) a browser ask's badge reads Waits for ⏎ in the transcript and in the card when auto-send is on, and is absent when it is off", badge0 === (AUTO ? "Waits for ⏎" : undefined) && card.badge === badge0, badge0 + " | " + card.badge);
  ok("X3 (audit A) with the bar on screen the block beside it is one line that points at the bar, with no buttons or reply of its own", await p.locator(`#convo [data-askp="${a}"] .m-drv`).isVisible() && !(await p.locator(`#convo [data-askp="${a}"] :is([data-askin], .ak-rp)`).evaluateAll((l) => l.some((e) => e.getClientRects().length))));
  await openCard(p, a); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
  const back = await p.evaluate(() => ({ cur: S.cur, hb: !!document.querySelector("[data-handback]"), note: document.querySelector("[data-hb-note]")?.value, toast: !!document.querySelector(".toast"), foc: document.activeElement?.hasAttribute("data-hb-note") }));
  ok("X3 (adjusted in round 4) Back to the tab, with the tab already beside the chat, puts focus in its hand-back bar with the note, stays where you are, and announces no new takeover", back.cur === "t1" && back.hb && back.foc && back.note === "almost there" && !back.toast, JSON.stringify(back));
  const c = await raise(p, { chat: "t2", kind: "question", confirm: true, text: "Deploy to production now?", options: ["Deploy now", "Not yet"] }); await W(p, 200); await openCard(p, c);
  ok("X-nit an ask the agent marks confirm still reads Needs your OK", (await p.evaluate(() => document.querySelector("[data-ask] .ak-ok")?.innerText)) === "Needs your OK");
  await ctx.close();
});

await step("X4 auto-send: one constant, both modes", async () => {
  // the constant decides only when Settings has no stored choice
  { const { ctx, page: p } = await open({ auto: "default" });
    const c = await p.evaluate(() => ({ k: AUTO_SEND_DEFAULT, s: S.autoSend, ls: localStorage.getItem("cc-autosend") }));
    await openCard(p, await idOf(p, "t4"));
    const hint = (await cardState(p)).hint;
    await p.keyboard.press("Escape"); await p.locator("#setbtn").click(); await W(p, 200);
    const radio = await p.evaluate(() => document.querySelector('[data-autosend][aria-checked="true"]').dataset.autosend);
    const on = c.k === "3s";
    ok(`X4 with nothing stored, AUTO_SEND_DEFAULT ("${c.k}") decides: Settings shows it selected and the card's idle hint matches`, ["3s", "never"].includes(c.k) && c.ls === null && c.s === (on ? 3 : 0) && radio === (on ? "3" : "0") && hint === IDLE(on), JSON.stringify(c) + radio + " | " + hint);
    await p.locator(`[data-autosend="${on ? 0 : 3}"]`).click(); await W(p, 150); await p.reload(); await W(p, 400);
    await openCard(p, await idOf(p, "t4"));
    ok("X4 a stored Settings choice wins over the constant after a reload", (await p.evaluate(() => S.autoSend)) === (on ? 0 : 3) && (await cardState(p)).hint === IDLE(!on), (await cardState(p)).hint);
    await ctx.close(); }
  // both modes, start to finish
  for (const auto of ["3s", "never"]) {
    const on = auto === "3s";
    const { ctx, page: p } = await open({ auto });
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
    await p.locator("[data-composer]").click(); await p.keyboard.type("half a thought");
    const id = await idOf(p, "t4"), n0 = await count(p);
    await openCard(p, id);
    const idle = (await cardState(p)).hint;
    await shot(p, `extra-ask-53-idle-hint-${auto}.png`);
    ok(`X4 [${auto}] before you talk, the card's idle hint reads “${IDLE(on)}”`, idle === IDLE(on), idle);
    await p.keyboard.press("Escape"); await W(p, 150);
    await hold(p); await W(p, 200);
    const held = (await cardState(p)).hint;
    await say(p, "yes go ahead"); await W(p, 100); await release(p); await W(p, 200);
    const rel = await cardState(p);
    ok(`X4 [${auto}] while you hold, the line says what letting go will do`, held === (on ? "Release Alt+Space to send in 3 s · esc discards" : "Release Alt+Space, then ⏎ sends · esc discards"), held);
    if (on) {
      await T(p, 2300); const not = await p.evaluate((id) => asks[id].state, id); await T(p, 800);
      const s = await p.evaluate((id) => ({ st: asks[id].state, via: asks[id].via, foc: document.activeElement?.matches("[data-composer]"), cmp: document.querySelector("[data-composer]").value }), id);
      ok("X4 [3s] release starts Sending in 3…, nothing goes before the 3 seconds are up, then it sends and focus is back in the composer", rel.cd && /^Sending in 3…/.test(rel.hint) && not === "pending" && s.st === "answered" && s.via === "auto" && s.foc && s.cmp === "half a thought", JSON.stringify([rel.hint, not, s]));
    } else {
      await T(p, 8000);
      const wait = await p.evaluate((id) => ({ st: asks[id].state, card: A.open, cd: CD.on }), id);
      await p.keyboard.press("Enter"); await W(p, 250);
      const s = await p.evaluate((id) => ({ st: asks[id].state, via: asks[id].via, foc: document.activeElement?.matches("[data-composer]"), cmp: document.querySelector("[data-composer]").value }), id);
      ok("X4 [never] release starts no countdown: the words stay, the line reads ⏎ sends, 8 s later nothing has gone; Enter sends and focus is back in the composer", !rel.cd && rel.v === "yes go ahead" && /^⏎ sends\. Nothing goes until you press it\.$/.test(rel.hint) && wait.st === "pending" && wait.card === id && !wait.cd && s.st === "answered" && s.via === "enter" && s.foc && s.cmp === "half a thought", JSON.stringify([rel, wait, s]));
    }
    const t = await toastText(p);
    await p.locator(".toast #undo").click(); await W(p, 300);
    const u = await cardState(p);
    ok(`X4 [${auto}] either way the answer has the same Undo, which reopens the ask with your words`, /^Sent to \w+ · “yes go ahead” Undo/.test(t) && u.card === id && u.v === "yes go ahead" && (await count(p)) === n0, t + JSON.stringify(u));
    // asks that wait for ⏎ say so in both modes
    await p.keyboard.press("Escape"); await W(p, 100);
    const c = await raise(p, { chat: "t2", kind: "question", confirm: true, text: "Deploy to production now?", options: ["Deploy now", "Not yet"] }); await W(p, 150); await openCard(p, c);
    const ch = (await cardState(p)).hint;
    await hold(p); await W(p, 150); const chHeld = (await cardState(p)).hint; await release(p); await W(p, 150); await p.keyboard.press("Escape"); await W(p, 100);
    const b = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 150); await openCard(p, b);
    const bh = (await cardState(p)).hint;
    ok(`X4 [${auto}] a confirm ask and a browser ask always read ⏎ sends, at rest and while you hold`, ch === IDLE(false) && bh === IDLE(false) && chHeld === "Release Alt+Space, then ⏎ sends · esc discards", [ch, chHeld, bh].join(" | "));
    await ctx.close();
  }
  // the countdown scales with length: 3 s, plus 1 s per 12 words, at most 6 s
  { const { ctx, page: p } = await open({ auto: "3s" });
    const id = await idOf(p, "t4"); await openCard(p, id);
    const words = (n) => Array.from({ length: n }, (_, i) => "w" + i).join(" "), got = [];
    for (const n of [11, 12, 24, 36, 80]) {
      await reply(p).fill(""); await reply(p).focus(); await hold(p); await W(p, 100); await say(p, words(n)); await W(p, 80);
      const held = (await cardState(p)).hint;
      await release(p); await W(p, 150);
      const s = await p.evaluate(() => ({ n: CD.n, shown: document.querySelector("[data-cd-n]")?.textContent, sr: document.querySelector("#ak-hint .sr")?.textContent }));
      got.push([n, s.n, s.shown, (held.match(/in (\d) s/) || [])[1], (s.sr.match(/in (\d) seconds/) || [])[1]].join(":"));
      await p.keyboard.press("Escape"); await W(p, 100);
    }
    ok("X4 the countdown scales with length (11 words 3 s, 12 → 4, 24 → 5, 36 → 6, 80 → 6), and the held line, the number and the spoken text agree", got.join(" ") === "11:3:3:3:3 12:4:4:4:4 24:5:5:5:5 36:6:6:6:6 80:6:6:6:6", got.join(" "));
    await reply(p).fill(""); await reply(p).focus(); await hold(p); await W(p, 100); await say(p, words(24)); await release(p); await W(p, 150);
    await T(p, 4000); const mid = await p.evaluate((id) => ({ st: asks[id].state, n: CD.n }), id); await T(p, 1000);
    ok("X4 a 24-word reply really waits 5 seconds: still pending at 4 s with 1 showing, sent at 5 s", mid.st === "pending" && mid.n === 1 && (await p.evaluate((id) => asks[id].via, id)) === "auto", JSON.stringify(mid));
    await ctx.close(); }
  // the same timers in real time, with the clock left alone: this is what a person gets
  { const { ctx, page: p } = await open({ auto: "3s" });
    const id = await idOf(p, "t4");
    await hold(p); await W(p, 150); await say(p, "yes go ahead"); await release(p); await W(p, 100);
    const t0 = Date.now(); await W(p, 2500); const early = await p.evaluate((id) => asks[id].state, id);
    await p.waitForFunction((id) => asks[id].state === "answered", id, { timeout: 3000 }); const sentAt = Date.now() - t0;
    await W(p, 4300); const still = await p.evaluate((id) => ({ undo: !!document.querySelector(".toast #undo"), fin: asks[id].final }), id);
    await W(p, 1200); const gone = await p.evaluate((id) => ({ toast: !!document.querySelector(".toast"), fin: asks[id].final }), id);
    ok("X4 real time, clock untouched: the countdown sends after about 3 s, Undo stays about 5 s, then the answer is final", early === "pending" && sentAt > 2600 && sentAt < 3600 && still.undo && !still.fin && !gone.toast && gone.fin === true, JSON.stringify([early, sentAt, still, gone]));
    await ctx.close(); }
});

await step("X5 chip click while driving", async () => {
  const { ctx, page: p } = await open();
  const a = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
  await takeOver(p, a); await p.evaluate(() => { dropToast(); }); await W(p, 100);
  const chip = await p.locator("[data-akchip]").innerText();
  await p.locator("[data-akchip]").click(); await W(p, 300);
  const c1 = await p.evaluate(() => ({ card: A.open, foc: document.activeElement?.hasAttribute("data-ask-reply"), note: document.activeElement?.hasAttribute("data-hb-note") }));
  await p.keyboard.press("Escape"); await W(p, 200);
  await p.locator("#needs").click(); await W(p, 300);
  const c2 = await p.evaluate(() => ({ card: A.open, foc: document.activeElement?.hasAttribute("data-ask-reply") }));
  await p.keyboard.press("Escape"); await W(p, 200);
  ok("X5 while driving, one click on the ask chip opens the next ask (not the one you drive) instead of only focusing the note", !!c1.card && c1.card !== a && c1.foc && !c1.note, chip.replace(/\s+/g, " ") + JSON.stringify(c1));
  ok("X5 and one click on the header's N need you does the same", !!c2.card && c2.card !== a && c2.foc, JSON.stringify(c2));
  await p.evaluate(() => document.querySelector("#main").focus()); await p.keyboard.press(`${M}+j`); await W(p, 150);
  ok("X5 from the keyboard, Ctrl+J still goes to the hand-back note first", await p.evaluate(() => document.activeElement?.hasAttribute("data-hb-note") && !A.open));
  await ctx.close();
});

await step("X6 Settings on a short window", async () => {
  for (const h of [500, 550, 900]) {
    const { ctx, page: p } = await open({ w: 1440, h });
    await p.locator("#setbtn").click(); await W(p, 250);
    const r = await p.evaluate(() => { const d = document.querySelector('[data-popover="settings"]'), b = d.getBoundingClientRect(); const last = d.querySelector("[data-demovoice]"); last.focus(); const l = last.getBoundingClientRect(), b2 = d.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), sh: d.scrollHeight, ch: d.clientHeight, oy: getComputedStyle(d).overflowY, lastIn: l.top >= b2.top - 0.5 && l.bottom <= b2.bottom + 0.5 }; });
    if (h === 500) await shot(p, "extra-ask-60-settings-short-window.png");
    ok(`X6 ${h}px tall: the Settings popover stays on screen${h === 500 ? ", scrolls inside itself, and its last control can be reached" : h === 900 ? " and needs no scrolling" : " and its last control can be reached"}`, r.top >= 8 && r.bottom <= h - 7 && r.oy === "auto" && r.lastIn && (h === 500 ? r.sh > r.ch : h === 900 ? r.sh <= r.ch + 1 : true), JSON.stringify(r));
    await ctx.close();
  }
});

await step("X7 reload inside the Undo window", async () => {
  const { ctx, page: p } = await open();
  const id = await idOf(p, "t4"); await openCard(p, id); await p.locator("[data-ask-option]").first().click(); await W(p, 300);
  const b = await p.evaluate((id) => ({ st: asks[id].state, fin: asks[id].final, undo: !!document.querySelector(".toast #undo") }), id);
  await p.reload(); await W(p, 400);
  const a = await p.evaluate((id) => ({ st: asks[id].state, fin: asks[id].final, toast: document.querySelector(".toast")?.innerText.replace(/\s+/g, " ").trim() ?? "", undo: !!document.querySelector(".toast #undo"), live: document.querySelector("#live").textContent, role: document.querySelector(".toast")?.getAttribute("role") }), id);
  await W(p, 3700);
  ok("X7 reload inside the 5-second Undo window: the answer is final and a short note says so: Sent to Codex · “Yes, go ahead”, with no Undo, also announced", b.st === "answered" && !b.fin && b.undo && a.st === "answered" && a.fin === true && /^Sent to \w+ · “Yes, go ahead”$/.test(a.toast) && !a.undo && a.role === "status" && /Sent to \w+ · “Yes, go ahead”/.test(a.live), JSON.stringify([b, a]));
  ok("X7 the note goes away by itself", !(await vis(p, ".toast")));
  await p.reload(); await W(p, 400);
  ok("X7 a later reload shows nothing: the note is only for an answer that became final because of the reload", !(await vis(p, ".toast")));
  await ctx.close();
});

await step("X8 Alt+Space after the arrival chip has faded", async () => {
  const { ctx, page: p } = await open();
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
  const seed = await idOf(p, "t4");
  const x = await raise(p, { chat: "t2", ...Q1 }), y = await raise(p, { chat: "t3", kind: "question", text: "Force-push the rebase?", options: ["Yes", "No"] }); await W(p, 250);
  // put Y away, then let the arrival chip fade
  await openCard(p, y); await p.keyboard.press("Escape"); await W(p, 150); await T(p, 12200);
  const faded = await p.evaluate(() => ({ big: !!document.querySelector(".akchip.big"), feat: A.feat, last: A.last }));
  await p.keyboard.press(`${M}+j`); await W(p, 150); const o0 = await p.evaluate(() => A.open); await p.keyboard.press("Escape"); await W(p, 150);
  await hold(p); await W(p, 150); const o1 = await p.evaluate(() => A.open); await release(p); await W(p, 150); await p.keyboard.press("Escape"); await W(p, 150);
  ok("X8 exact repro (put an ask away, the chip fades, hold Alt+Space): it opens the oldest pending ask in this Space, not the card you last put away", !faded.big && faded.feat === null && faded.last === y && o1 === seed, JSON.stringify(faded) + o1);
  ok("X8 Ctrl+J is unchanged: it still returns to the ask you last put away", o0 === y, o0);
  // a chip is showing: the ask it names
  const z = await raise(p, { chat: "t5", kind: "question", text: "Migrate old session files now?", options: ["Yes", "Later"] }); await W(p, 250);
  const named = await p.locator(".akchip.big").getAttribute("data-askid");
  await hold(p); await W(p, 150); const o2 = await p.evaluate(() => A.open); await release(p); await W(p, 150); await p.keyboard.press("Escape"); await W(p, 150);
  ok("X8 while an arrival chip is showing, Alt+Space opens the ask that chip names", named === z && o2 === z, named + " " + o2);
  // nothing in this Space: the oldest elsewhere
  await p.locator('[data-space="st"]').click(); await W(p, 250); await T(p, 12200);
  const firstElsewhere = await p.evaluate(() => askQueue()[0].id);
  await hold(p); await W(p, 150); const o3 = await p.evaluate(() => ({ open: A.open, here: asksHere(), oldest: Object.values(asks).filter(askOK).sort((a, b) => a.seq - b.seq)[0].id })); await release(p); await W(p, 150);
  ok("X8 with nothing waiting in this Space, it opens the oldest ask elsewhere", o3.here === 0 && o3.open === firstElsewhere && o3.open === o3.oldest, JSON.stringify(o3));
  await ctx.close();
});

await step("X9 chip text", async () => {
  const { ctx, page: p } = await open();
  await p.locator('[data-space="st"]').click(); await W(p, 250);
  const m1 = (await p.locator("[data-akchip]").innerText()).replace(/\s+/g, " ").replace(/ ?Ctrl\+J$/, "");
  await p.evaluate(() => { for (const a of Object.values(asks)) if (a.state === "pending" && items[a.chat].space !== "hb") resolveAsk(a, "answer", "ok", { quiet: true }); }); await W(p, 300);
  const m2 = (await p.locator("[data-akchip]").innerText()).replace(/\s+/g, " ").replace(/ ?Ctrl\+J$/, "");
  await shot(p, "extra-ask-61-chip-names-one-space.png");
  await p.locator('[data-space="cc"]').click(); await W(p, 200);
  await raise(p, { chat: "t2", ...Q1 }); await W(p, 200); await p.evaluate(() => { A.feat = null; renderDock(); }); await W(p, 100);
  const m3 = (await p.locator("[data-akchip]").innerText()).replace(/\s+/g, " ").replace(/ ?Ctrl\+J$/, "");
  ok("X9 (adjusted in round 4) with asks in several other places the chip reads “5 need you · elsewhere”; with one place it names it; with some here it reads “1 here · 3 in 🎲 Hullabaloo”", m1 === "5 need you · elsewhere" && m2 === "3 need you · in 🎲 Hullabaloo" && m3 === "1 here · 3 in 🎲 Hullabaloo", [m1, m2, m3].join(" | "));
  await ctx.close();
});

await step("X10 the driving toast sits in the pane you drive", async () => {
  const { ctx, page: p } = await open();
  const geo = () => p.evaluate(() => { const t = document.querySelector(".toast").getBoundingClientRect(), pane = document.querySelector(`#main [data-tab="${S.drive.tab}"]`).getBoundingClientRect(), m = document.querySelector("#main").getBoundingClientRect(), chat = document.querySelector("#main .chat, #main .pane.peek")?.getBoundingClientRect(); return { toast: Math.round(t.left + t.width / 2), pane: Math.round(pane.left + pane.width / 2), main: Math.round(m.left + m.width / 2), inPane: t.left >= pane.left && t.right <= pane.right, overOther: !!chat && t.left < chat.right && t.right > chat.left, text: document.querySelector(".toast .tt").textContent }; });
  // a chat with its tab beside it
  const a = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200); await takeOver(p, a);
  const g1 = await geo();
  await shot(p, "extra-ask-62-driving-toast-in-pane.png");
  ok("X10 chat and tab side by side: the You're driving toast is centred in the tab's pane, inside it, and does not straddle the seam with the chat", /You're driving this tab/.test(g1.text) && Math.abs(g1.toast - g1.pane) <= 1 && g1.inPane && !g1.overOther && Math.abs(g1.pane - g1.main) > 100, JSON.stringify(g1));
  await p.locator("[data-handback]").click(); await W(p, 200);
  const hbToast = await p.evaluate(() => { const t = document.querySelector(".toast").getBoundingClientRect(), m = document.querySelector("#main").getBoundingClientRect(); return Math.abs(t.left + t.width / 2 - (m.left + m.width / 2)); });
  ok("X10 other toasts keep their place in the middle of the main view", hbToast <= 1, hbToast);
  await T(p, 5200);
  // split view: the pane being driven is the front one
  await p.evaluate(() => { open("phn"); splitWith("par"); open("phn"); }); await W(p, 250);
  const b = await raise(p, { chat: "t1", kind: "browser", tab: "phn", text: "Hacker News wants you to log in." }); await W(p, 200);
  await takeOver(p, b);
  const g2 = await geo(), split = await p.evaluate(() => !!document.querySelector(".splitbar"));
  await shot(p, "extra-ask-63-driving-toast-split-view.png");
  ok("X10 split view: the toast is centred in the pane being driven, not across the seam", split && Math.abs(g2.toast - g2.pane) <= 1 && g2.inPane && !g2.overOther, JSON.stringify(g2));
  await ctx.close();
});

await step("X11 a later toast and an earlier answer's Undo", async () => {
  const { ctx, page: p } = await open();
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
  const a = await idOf(p, "t4"), b = await raise(p, { chat: "t2", ...Q1 }); await W(p, 200);
  await openCard(p, a); await p.locator("[data-ask-option]").first().click(); await W(p, 200);
  const s0 = await p.evaluate((a) => ({ fin: asks[a].final, undoFor: S.undoAsk }), a);
  await T(p, 2000);
  await openCard(p, b); await p.keyboard.type("second answer"); await p.keyboard.press("Enter"); await W(p, 200);
  const s1 = await p.evaluate(([a, b]) => ({ aFin: asks[a].final, aSt: asks[a].state, bFin: asks[b].final, undoFor: S.undoAsk, toast: document.querySelector(".toast .tt").textContent, says: document.querySelector(".toast .tf")?.textContent ?? "", n: document.querySelectorAll(".toast").length }), [a, b]);
  await shot(p, "extra-ask-64-earlier-reply-final.png");
  ok("X11 a second answer inside the first one's 5 seconds: the first becomes final at that moment and the toast says so; the Undo on screen is the second one's", s0.fin === false && s0.undoFor === a && s1.aFin === true && s1.aSt === "answered" && s1.bFin === false && s1.undoFor === b && /“second answer”/.test(s1.toast) && s1.says === "Earlier reply is final" && s1.n === 1, JSON.stringify([s0, s1]));
  await p.locator(".toast #undo").click(); await W(p, 300);
  const s2 = await p.evaluate(([a, b]) => ({ a: asks[a].state, b: asks[b].state, card: A.open, v: document.querySelector("[data-ask-reply]")?.value }), [a, b]);
  ok("X11 that Undo pulls back the second answer only", s2.a === "answered" && s2.b === "pending" && s2.card === b && s2.v === "second answer", JSON.stringify(s2));
  await W(p, 900 + 2700 + 300);
  const ag = await p.evaluate(() => ({ st: items.t4.status, last: items.t4.msgs.slice(-3).map((m) => m[0] + ":" + String(m[1]).slice(0, 12)).join("|") }));
  ok("X11 the agent read the first answer when it became final, not 5 seconds after it was given", ag.st === "idle" && /agent:Got it/.test(ag.last), JSON.stringify(ag));
  // any toast that takes the place of an answer's Undo does the same
  await p.keyboard.press("Enter"); await W(p, 200); await p.evaluate(() => togglePin("phn")); await W(p, 200);
  const s3 = await p.evaluate((b) => ({ fin: asks[b].final, says: document.querySelector(".toast .tf")?.textContent ?? "", undoFor: S.undoAsk, toast: document.querySelector(".toast .tt").textContent }), b);
  ok("X11 a Pinned toast that replaces an answer's Undo makes that answer final and says so too", s3.fin === true && s3.says === "Earlier reply is final" && s3.undoFor === null && /Pinned/.test(s3.toast), JSON.stringify(s3));
  // three in a row: at no moment is an answer neither final nor undoable
  const ids = [await raise(p, { chat: "t3", kind: "question", text: "One?", options: ["Yes"] }), await raise(p, { chat: "t5", kind: "question", text: "Two?", options: ["Yes"] }), await raise(p, { chat: "t2", kind: "question", text: "Three?", options: ["Yes"] })], bad = [];
  for (const id of ids) { await p.evaluate((id) => { cardOpen(id); document.querySelector("[data-ask-option]").click(); const n = Object.values(asks).filter((x) => x.state !== "pending" && !x.final && S.undoAsk !== x.id).map((x) => x.id); window.__n = (window.__n || []).concat(n); }, id); }
  const neither = await p.evaluate(() => window.__n);
  await T(p, 5100);
  ok("X11 three answers in a row: none is ever neither final nor undoable, and all are final once the last Undo runs out", neither.length === 0 && (await p.evaluate((ids) => ids.every((id) => asks[id].final === true), ids)) && !(await vis(p, ".toast")), JSON.stringify(neither));
  await ctx.close();
});

await step("X12 interim results revised in place after an edit", async () => {
  const { ctx, page: p } = await open({ sr: true });
  const id = await idOf(p, "t4"); await openCard(p, id);
  await p.locator("[data-ask-mic]").click(); await W(p, 150);
  const emit = async (list) => { await p.evaluate((list) => window.__sr.emit(list), list); await W(p, 60); return reply(p).inputValue(); };
  const started = await p.evaluate(() => !!window.__sr && D.started && !D.noReal);
  const v1 = await emit([["yes go", false]]);
  await p.keyboard.type(" ahead!"); await W(p, 60);
  const v2 = await reply(p).inputValue();
  const v3 = await emit([["yes go and then merge", false]]); // the same result, revised in place
  const v4 = await emit([["yes go and then merge it", true]]); // and made final
  const v5 = await emit([["yes go and then merge it", true], ["today", false]]);
  ok("X12 the mock recogniser is the one the prototype listens to", started && v1 === "yes go", String(started) + v1);
  ok("X12 a real edit while a phrase is still interim: when the recogniser revises that phrase in place, only its remaining words land, after the edit, once", v2 === "yes go ahead!" && v3 === "yes go ahead! and then merge" && v4 === "yes go ahead! and then merge it" && v5 === "yes go ahead! and then merge it today", [v2, v3, v4, v5].join(" | "));
  await p.keyboard.type("?"); await W(p, 60);
  const v6 = await emit([["yes go and then merge it", true], ["today please", false]]);
  const v7 = await emit([["yes go and then merge it", true], ["today please", true]]);
  const v8 = await emit([["yes go and then merge it", true], ["today please", true], ["thanks", false]]);
  ok("X12 a second edit, on the next phrase: the same holds, with nothing duplicated when it becomes final", v6 === "yes go ahead! and then merge it today? please" && v7 === v6 && v8 === v6 + " thanks", [v6, v7, v8].join(" | "));
  await p.keyboard.press(`${M}+a`); await p.keyboard.type("no"); await W(p, 60);
  const v9 = await emit([["yes go and then merge it", true], ["today please", true], ["thanks a lot", false]]);
  ok("X12 replacing everything mid-phrase: the old words do not come back, the rest of the phrase lands after your text", v9 === "no a lot", v9);
  await p.locator("[data-ask-mic]").click(); await W(p, 100); await p.keyboard.press("Enter"); await W(p, 250);
  ok("X12 what is sent is exactly what the reply showed", (await msgsOf(p, "t4")).includes("no a lot"));
  await ctx.close();
});

await step("XN nits", async () => {
  // one pending count in the narrow driving view
  { const { ctx, page: p } = await open({ w: 390, h: 800 });
    await p.evaluate(() => { open("pt3r"); if (S.colOpen) setCol(false, { focus: false }); }); await W(p, 300);
    const id = await raise(p, { chat: "t1", kind: "browser", tab: "pt3r", text: "GitHub wants you to confirm your password before I can edit the release." }); await W(p, 200);
    await takeOver(p, id); await p.evaluate(() => { dropToast(); A.feat = null; renderDock(); }); await W(p, 150);
    const counts = () => p.evaluate(() => [...document.querySelectorAll("#main *, #akdock *")].filter((e) => e.children.length <= 1 && e.getClientRects().length && /^\s*\d+ needs? you/.test(e.innerText || "") && ![...e.children].some((c) => /^\s*\d+ needs? you/.test(c.innerText || ""))).map((e) => (e.closest("[data-ask]") ? "card" : e.closest(".hb") ? "bar" : "chip") + ":" + e.innerText.trim()));
    const c0 = await counts();
    await p.locator("[data-hb-more]").click(); await W(p, 300);
    const c1 = await counts(), more = await p.evaluate(() => !!document.querySelector("[data-hb-more]"));
    await shot(p, "extra-ask-65-narrow-390-driving-one-count.png");
    await p.keyboard.press("Escape"); await W(p, 250);
    const c2 = await counts();
    ok("X-nit 390px driving: one pending count on screen, not two. In the bar, then in the card while the card is open (the bar drops its copy), then in the bar again", c0.join() === "bar:2 need you" && c1.join() === "card:2 need you" && !more && c2.join() === "bar:2 need you" && (await count(p)) === 2, JSON.stringify([c0, c1, c2]));
    await ctx.close(); }
  // the number-only count pill has an accessible name
  { const { ctx, page: p } = await open();
    await p.locator("#sidetog").click(); await W(p, 350);
    await raise(p, { chat: "t2", ...Q1 }); await W(p, 300);
    const pill = await p.evaluate(() => { const e = document.querySelector(".akchip.big .akc-c"); return e ? { text: e.innerText.trim(), label: e.getAttribute("aria-label"), role: e.getAttribute("role") } : null; });
    ok("X-nit the count pill that shows only a number carries an aria-label", pill && pill.text === "2" && pill.label === "2 need you in this Space" && pill.role === "img", JSON.stringify(pill));
    await ctx.close(); }
  // Settings › Voice shortcut
  { const { ctx, page: p } = await open();
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
    await p.locator("#setbtn").click(); await W(p, 250);
    const row = () => p.evaluate(() => ({ label: document.querySelector("#pttl")?.innerText, key: document.querySelector("#pttkey")?.innerText, btn: document.querySelector("[data-ptt-change]")?.innerText, help: document.querySelector("#pttd")?.innerText, reset: !!document.querySelector("[data-ptt-reset]"), foc: document.activeElement?.hasAttribute("data-ptt-change"), pop: !!document.querySelector('[data-popover="settings"]') }));
    const r0 = await row();
    await shot(p, "extra-ask-58-settings-voice-shortcut.png");
    ok("X-nit Settings has a Voice shortcut row showing Alt+Space with a Change button", r0.label === "Voice shortcut" && r0.key === "Alt+Space" && r0.btn === "Change" && !r0.reset, JSON.stringify(r0));
    await p.locator("[data-ptt-change]").click(); await W(p, 150);
    const r1 = await row();
    await shot(p, "extra-ask-59-settings-voice-shortcut-recording.png");
    await p.keyboard.press("d"); await W(p, 100); const r2 = await row();
    await p.keyboard.press(`${M}+j`); await W(p, 100); const r3 = await row(), noCard = await p.evaluate(() => !A.open);
    await p.keyboard.press("Escape"); await W(p, 100); const r4 = await row();
    ok("X-nit Change records: it asks for the keys, refuses a plain letter and a shortcut that is taken (without running it), and Esc cancels and leaves Settings open", r1.key === "Press keys…" && r1.btn === "Cancel" && /Esc cancels/.test(r1.help) && r1.foc && /so typing never sets it off/.test(r2.help) && r2.key === "Press keys…" && /Ctrl\+J already does something else/.test(r3.help) && noCard && r4.key === "Alt+Space" && r4.btn === "Change" && r4.pop && r4.foc, JSON.stringify([r1, r2.help, r3.help, r4]));
    await p.locator("[data-ptt-change]").click(); await W(p, 100); await p.keyboard.press("Control+Alt+d"); await W(p, 150);
    const r5 = await row(), ls = await p.evaluate(() => localStorage.getItem("cc-ptt"));
    await shot(p, "extra-ask-59b-settings-voice-shortcut-changed.png");
    await p.keyboard.press("Escape"); await W(p, 150);
    ok("X-nit pressing Ctrl+Alt+D records it: the row shows it, offers Reset, and it is stored", r5.key === "Ctrl+Alt+D" && r5.btn === "Change" && r5.reset && /"code":"KeyD"/.test(ls), JSON.stringify(r5) + ls);
    await p.reload(); await W(p, 400);
    const id = await idOf(p, "t4"); await openCard(p, id);
    const hint = (await cardState(p)).hint, chipTitle = await p.evaluate(() => { cardClose(); return document.querySelector("[data-akchip]").title; });
    await p.locator("[data-composer]").click();
    await hold(p); await W(p, 150); const oldKey = await p.evaluate(() => ({ open: A.open, on: D.on })); await release(p); await W(p, 100);
    await p.keyboard.down("Control"); await p.keyboard.down("Alt"); await p.keyboard.down("d"); await W(p, 150);
    const h = await p.evaluate(() => ({ open: A.open, on: D.on, hint: document.querySelector("#ak-hint")?.innerText.replace(/\s+/g, " "), cmp: document.querySelector("[data-composer]").value }));
    await say(p, "works"); await p.keyboard.up("d"); await p.keyboard.up("Alt"); await p.keyboard.up("Control"); await W(p, 150);
    const rel = await p.evaluate(() => ({ on: D.on, v: document.querySelector("[data-ask-reply]")?.value }));
    ok("X-nit the new shortcut persists across a reload and the hints follow it: the idle line and the chip's tooltip name Ctrl+Alt+D", hint === IDLE(AUTO).replace("Alt+Space", "Ctrl+Alt+D") && /hold Ctrl\+Alt\+D to talk/.test(chipTitle), hint + " | " + chipTitle);
    ok("X-nit holding the new shortcut talks, letting go stops, and Alt+Space no longer does anything", !oldKey.open && !oldKey.on && h.open === id && h.on && /Release Ctrl\+Alt\+D/.test(h.hint) && h.cmp.trim() === "" && !rel.on && rel.v === "works", JSON.stringify([oldKey, h, rel]));
    await p.keyboard.press("Escape"); await p.keyboard.press("Escape"); await W(p, 150);
    await p.locator("#setbtn").click(); await W(p, 200); await p.locator("[data-ptt-reset]").click(); await W(p, 150);
    const r6 = await row();
    ok("X-nit Reset goes back to Alt+Space", r6.key === "Alt+Space" && !r6.reset && (await p.evaluate(() => JSON.parse(localStorage.getItem("cc-ptt")).code)) === "Space", JSON.stringify(r6));
    await ctx.close(); }
});

await step("XC round-3 states, light and dark: contrast", async () => {
  for (const scheme of ["light", "dark"]) {
    const sfx = scheme === "dark" ? "-dark" : "";
    const { ctx, page: p } = await open({ scheme });
    const all = [];
    const grab = async (what) => { const r = await p.evaluate(`(${CONTRAST})(${JSON.stringify(SEL)})`); r.forEach((x) => all.push({ ...x, what })); };
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200);
    const a = await idOf(p, "t4"), b = await raise(p, { chat: "t2", ...Q1 }); await W(p, 200);
    await openCard(p, a); await grab("idle voice hint");
    if (scheme === "dark") await shot(p, `extra-ask-53-idle-hint-${MODE}-dark.png`);
    await hold(p); await W(p, 150); await grab("held line"); await say(p, "yes go ahead"); await release(p); await W(p, 150); await p.keyboard.press("Escape"); await W(p, 150);
    await openCard(p, a); await p.locator("[data-ask-option]").first().click(); await W(p, 150);
    await openCard(p, b); await p.keyboard.type("second answer"); await p.keyboard.press("Enter"); await W(p, 350);
    await grab("toast: earlier reply is final, Undo Ctrl+Z");
    if (scheme === "dark") await shot(p, "extra-ask-64-earlier-reply-final-dark.png");
    const br = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code. I can't see your authenticator, so I've paused on that tab." }); await W(p, 200);
    await takeOver(p, br); await W(p, 200); await grab("driving toast in its pane");
    await p.locator("[data-hb-note]").click(); await p.keyboard.type("almost there");
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 300); await p.evaluate(() => { dropToast(); A.feat = null; renderDock(); }); await W(p, 100);
    await grab("transcript: Back to the tab, Waits for ⏎");
    if (scheme === "dark") await shot(p, "extra-ask-52-back-to-the-tab-dark.png");
    await p.locator("#setbtn").click(); await W(p, 250); await grab("settings: voice shortcut");
    await p.locator("[data-ptt-change]").click(); await W(p, 150); await grab("settings: recording");
    await p.keyboard.press("d"); await W(p, 100); await grab("settings: refused");
    await p.keyboard.press("Control+Alt+d"); await W(p, 150); await grab("settings: changed, Reset");
    if (scheme === "dark") await shot(p, "extra-ask-59b-settings-voice-shortcut-changed-dark.png");
    const bad = all.filter((x) => x.ratio < 4.5);
    ok(`XC ${scheme}: every text in the round-3 states (idle and held voice lines, the toast's note and shortcut, Back to the tab, Waits for ⏎, the Voice shortcut row while idle, recording, refused and changed) is ≥4.5:1`, !bad.length && all.length > 150, bad.slice(0, 8).map((x) => `${x.what}/${x.t}:${x.ratio}`).join(" | ") + ` (n=${all.length}, min=${Math.min(...all.map((x) => x.ratio))})`);
    await ctx.close();
  }
});

/* ---- fuzz: ask actions mixed with structural actions; invariants after every step ---- */
const INV = () => {
  const bad = [], sp = space().id;
  const pend = Object.values(asks).filter((a) => a.state === "pending");
  const here = pend.filter((a) => LIVE(items[a.chat]) && rootOf(items[a.chat]).section !== "fav" && items[a.chat].space === sp).length;
  const el = document.querySelector("[data-ask-count]"), shown = el && el.offsetParent !== null ? +(el.innerText.match(/\d+/) || [0])[0] : 0;
  if (shown !== here) bad.push(`(a) header says ${shown}, ${here} pending asks of live chats here`);
  if (document.querySelectorAll("[data-ask-count]").length > 1) bad.push("(a) two counts");
  for (const a of Object.values(asks)) {
    if (!items[a.chat] || items[a.chat].kind !== "chat") bad.push(`(b) ask ${a.id} points at missing chat ${a.chat}`);
    if (a.kind === "browser" && !items[a.tab]) bad.push(`(b) ask ${a.id} points at missing tab ${a.tab}`);
  }
  const card = document.querySelector("[data-ask]");
  if (card) { const a = asks[card.dataset.askid]; if (!a || a.state !== "pending") bad.push(`(c) card shows ${card.dataset.askid} which is ${a?.state}`); else if (!LIVE(items[a.chat])) bad.push(`(c) card shows an ask of a chat that is ${items[a.chat].section}`); if (A.open !== card.dataset.askid) bad.push("(c) card and state disagree"); }
  else if (A.open) bad.push("(c) state says a card is open, none on screen");
  if (CD.on) { const a = asks[CD.ask]; if (!a || a.state !== "pending" || !LIVE(items[a.chat]) || !replyEl(CD.ask)) bad.push(`(d) countdown runs for ${CD.ask} (${a?.state}) with no place on screen, card ${A.open}`); }
  if (D.on && D.tg !== "hb" && !replyEl(D.tg)) bad.push(`(d) listening for ${D.tg} with no card or block on screen`);
  if (S.drive) { if (!LIVE(items[S.drive.tab])) bad.push("(e) driving a tab that is gone"); if (S.drive.ask && asks[S.drive.ask]?.state !== "pending") bad.push("(e) driving for a resolved ask"); }
  if (!!document.querySelector(".hb") !== !!(S.drive && document.querySelector(`#main [data-tab="${S.drive.tab}"]`))) bad.push("(e) hand-back bar and drive state disagree");
  for (const t of Object.values(items)) { if (t.kind !== "chat" || !LIVE(t)) continue; const n = pend.filter((a) => a.chat === t.id).length; if (n && t.status !== "waiting") bad.push(`(f) ${t.id} has ${n} open asks but is ${t.status}`); if (!n && t.status === "waiting") bad.push(`(f) ${t.id} waits with no ask`); }
  const chip = document.querySelector("[data-akchip]:not(.big)");
  if (chip) { const n = +(chip.querySelector(".akc-n").textContent.match(/\d+/) || [0])[0], all = pend.filter((a) => LIVE(items[a.chat])).length; if (n !== (here || all - here)) bad.push(`(g) chip says ${n}, header ${here}, all ${all}`); }
  if (document.querySelector(".splitbar") && !(S.split || []).every((id) => document.querySelectorAll(`#col [data-row][data-id="${id}"], #col [data-pin][data-id="${id}"]`).length === 1)) bad.push(`(i) a split side is not in the current sidebar: ${S.split}`);
  if (S.split && !document.querySelector(".splitbar") && S.split.includes(S.cur)) bad.push(`(i) stale split state ${S.split}`);
  const r = (s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return b.width ? b : null; };
  const hit = (a, b) => a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const dk = r("#akdock > *");
  for (const s of [".cmp", ".pinchip", ".askchip.pri", ".hb"]) if (hit(dk, r(s))) bad.push(`(h) dock over ${s}`);
  if (hit(dk, r(".toast"))) bad.push("(h) toast over dock");
  // round 2
  for (const a of Object.values(asks)) if ((a.confirm || a.kind === "browser") && a.via === "auto") bad.push(`(l) ${a.id} needs your OK but was sent by the countdown`);
  if (CD.on && (asks[CD.ask]?.confirm || asks[CD.ask]?.kind === "browser")) bad.push(`(l) a countdown is running for ${CD.ask}, which needs your OK`);
  if (CD.on && !asks[CD.ask]) bad.push("(l) a hand-back countdown exists");
  for (const a of Object.values(asks)) if (a.demoed && a.via === "auto") bad.push(`(k) ${a.id} held demo words and was sent by the countdown`);
  if (CD.on && asks[CD.ask]?.demoed) bad.push(`(k) a countdown is running for ${CD.ask}, which demo voice wrote into`);
  if (!S.demoVoice && D.on && D.sim) bad.push("(k) the simulated recogniser is running with demo voice off");
  for (const row of document.querySelectorAll("#col [data-row][data-kind='page']")) {
    const id = row.dataset.id, lab = row.querySelector(".meta.needs")?.textContent || "";
    const want = S.drive?.tab === id ? "you're driving" : pend.some((a) => a.kind === "browser" && a.tab === id && LIVE(items[a.chat])) ? "paused for you" : "";
    if (lab !== want) bad.push(`(n) tab ${id} is labelled “${lab}”, should be “${want}”`);
  }
  for (const b of document.querySelectorAll("#convo [data-askp]")) if (b.classList.contains("incard") !== (A.open === b.dataset.askp)) bad.push(`(o) transcript ask ${b.dataset.askp} and the card disagree about where to answer`);
  if (/Go (back )?to the tab/.test(document.body.innerText)) bad.push("(p) Go to the tab is back");
  // round 3
  for (const a of Object.values(asks)) if (a.state !== "pending" && !a.final && !(S.undoAsk === a.id && S.undo && document.querySelector(".toast #undo"))) bad.push(`(q) ${a.id} is ${a.state} but neither final nor undoable (Undo on screen is for ${S.undoAsk})`);
  { const n = document.querySelector("#main [data-hb-note]"), home = S.drive && (asks[S.drive.ask] || items[S.drive.tab]); // round 5b: the hand-back note is a third view of the ask's one text
    if (n && home && n.value !== (home.draft || "")) bad.push(`(C) the hand-back note shows “${n.value}” but the text kept with ${home.id} is “${home.draft || ""}”`);
    if (n && S.drive && n.dataset.hk !== (S.drive.ask || "hb:" + S.drive.tab)) bad.push("(C) the hand-back note is not a view of the ask being driven");
    if ((S.drive && "note" in S.drive) || Object.values(asks).some((a) => "hbNote" in a)) bad.push("(C) an ask has a second text again (hbNote or drive.note)"); }
  const cnt = [...document.querySelectorAll("[data-ask-count]")]; if (here && !cnt.some((e) => e.offsetParent !== null && e.getBoundingClientRect().width > 0)) bad.push("(a) the count is not on a visible element");
  // round 4
  if (hit(dk, r(".pz"))) bad.push("(h) dock over the paused-tab bar");
  for (const pane of document.querySelectorAll("#main [data-tab]")) { // (x) a paused tab on screen that you are not driving says so, with a way in; no other tab does
    const id = pane.dataset.tab, want = S.drive?.tab !== id && pend.some((a) => a.kind === "browser" && a.tab === id && LIVE(items[a.chat])), bar = pane.querySelector(":scope > .pz");
    if (want !== !!bar) bad.push(`(x) tab ${id} ${want ? "is paused for you but shows no bar" : "shows a paused bar it should not"}`);
    if (bar) { const a = asks[bar.querySelector("[data-pz]")?.dataset.pz]; if (!a || a.state !== "pending" || a.tab !== id) bad.push(`(x) the paused bar on ${id} points at ${a?.id} (${a?.state})`); else if (/note saved/.test(bar.textContent) !== !!a.draft) bad.push(`(x) the paused bar on ${id} and its saved note disagree`); }
  }
  // round 5: an ask is answered only in its own place
  if (document.querySelector("#ans, [data-ans-x], [data-ans-on], [data-ans-next], .m-aim") || "ans" in S) bad.push("(y1) the composer chip or its state is back");
  for (const e of document.querySelectorAll("[data-ask-reply], [data-ask-mic], [data-ask-option], [data-ask-takeover], [data-ask-skip], [data-ask-later], [data-ask-open]")) if (!e.closest("#akdock [data-ask]")) bad.push("(y2) a contract hook sits outside the card");
  { const ta = document.querySelector("#main [data-composer]"), pl = document.querySelector("#main #plain");
    if (ta) {
      const t = items[ta.dataset.for], mine = t ? pend.filter((a) => a.chat === t.id).sort((x, y) => x.seq - y.seq).map((a) => a.id) : [], n = mine.length, shown = !!pl && !pl.hidden;
      if (ta.value !== (S.drafts[ta.dataset.for] || "")) bad.push(`(y3) the composer shows “${ta.value}” but the chat's saved draft is “${S.drafts[ta.dataset.for] || ""}”`);
      if (shown !== !!n) bad.push(`(y4) ${ta.dataset.for} has ${n} open asks and the plain-message line is ${shown ? "shown" : "hidden"}`);
      if (shown && pl.textContent !== (n === 1 ? "Plain message · the ask above stays open" : `Plain message · ${n} asks above stay open`)) bad.push(`(y4) the plain-message line reads “${pl.textContent}” with ${n} open asks`);
      if (pl && pl.querySelector("*")) bad.push("(y4) the plain-message line has controls");
      const ids = [...document.querySelectorAll("#convo [data-askp]")].map((b) => b.dataset.askp);
      if (ids.join() !== mine.join()) bad.push(`(y5) the transcript shows blocks [${ids}] for open asks [${mine}]`);
    }
  }
  for (const b of document.querySelectorAll("#convo [data-askp]")) { // (y5) a block is a full place to answer, unless the card has that ask
    const a = asks[b.dataset.askp], rp = b.querySelector(".ak-rp"), on = (e) => !!e && e.getClientRects().length > 0;
    if (!a || !rp || !b.querySelector(".ak-mic") || !b.querySelector(".ak-send") || !b.querySelector(".ak-hint")) { bad.push(`(y5) block ${b.dataset.askp} is missing a part`); continue; }
    const bar = [...document.querySelectorAll("#main .hb")].some(on) && S.drive?.ask === a.id; // (audit A) the bar on screen is the place
    if (on(b) && on(rp) === (A.open === a.id || bar)) bad.push(`(y5) block ${a.id}: its reply is ${on(rp) ? "editable while its card is open" : "hidden with no card open"}`);
    const acts = [...b.querySelectorAll("[data-askin]")].map((x) => x.dataset.do).join(), want = a.kind === "browser" ? (S.drive?.ask === a.id ? "takeover,handback" : "takeover,skip") : a.options.map(() => "opt").join();
    if (acts !== want) bad.push(`(y5) block ${a.id} offers [${acts}], should offer [${want}]`);
  }
  // (C) one draft per ask: its card and its block show the same words, and only one of the two can be typed in
  for (const rp of document.querySelectorAll(".ak-rp")) { const a = asks[rp.dataset.hk]; if (!a) bad.push("(C) a reply field belongs to no ask"); else if (rp.value !== (a.draft || "")) bad.push(`(C) ${rp.closest("#akdock") ? "the card" : "the block"} of ${a.id} shows “${rp.value}” but its draft is “${a.draft}”`); }
  { const ids = [...document.querySelectorAll(".ak-rp")].filter((e) => e.getClientRects().length).map((e) => e.dataset.hk); if (new Set(ids).size !== ids.length) bad.push(`(C) an ask has two editable replies at once: ${ids}`); }
  return bad;
};
// ---- round 4 ----
const cmp = (p) => p.locator("#main [data-composer]");
const askSt = (p, ids) => p.evaluate((ids) => ids.map((id) => ({ st: asks[id].state, ans: asks[id].answer, via: asks[id].via || "", fin: !!asks[id].final, draft: asks[id].draft })), ids);
const toastSt = (p) => p.evaluate(() => ({ txt: document.querySelector(".toast")?.innerText.replace(/\s+/g, " ").trim() || "", undo: !!document.querySelector(".toast #undo"), ask: S.undoAsk }));

// ---- round 5: an ask is answered only in its own place (its card or its block); the composer always sends a plain message ----
const brp = (p, id) => p.locator(`#convo [data-askp="${id}"] .ak-rp`);
const bbtn = (p, id, act) => p.locator(`#convo [data-askp="${id}"] [data-askin][data-do="${act}"]`);
const bst = (p, id) => p.evaluate((id) => {
  const b = document.querySelector(`#convo [data-askp="${id}"]`); if (!b) return null;
  const on = (e) => !!e && e.getClientRects().length > 0, rp = b.querySelector(".ak-rp"), mic = b.querySelector(".ak-mic");
  return { text: b.innerText.replace(/\s+/g, " ").trim(), opts: [...b.querySelectorAll("[data-askin]")].filter(on).map((x) => x.innerText.trim()), hl: [...b.querySelectorAll("[data-askin].hl")].map((x) => x.innerText.trim()), rp: on(rp), v: rp.value, mic: on(mic), pressed: mic.getAttribute("aria-pressed"), send: on(b.querySelector(".ak-send")),
    hint: (b.querySelector(".ak-hint").innerText || "").replace(/\s+/g, " ").trim(), incard: b.classList.contains("incard"), foc: document.activeElement === rp, hooks: b.querySelectorAll("[data-ask-reply], [data-ask-mic], [data-ask-send], [data-ask-option], [data-ask-takeover], [data-ask-skip]").length, label: rp.getAttribute("aria-label") };
}, id);
const plainLine = (p) => p.evaluate(() => { const e = document.querySelector("#main #plain"); return e && !e.hidden && e.getClientRects().length ? e.textContent : ""; });
const cmpV = (p) => p.evaluate(() => document.querySelector("#main [data-composer]")?.value ?? null);
const youMsgs = (p, chat) => p.evaluate((c) => items[c].msgs.filter((m) => m[0] === "you").map((m) => (m[2] === "qa" ? m[3] + ":" : "plain:") + m[1]), chat);
const focusIn = (p) => p.evaluate(() => { const ae = document.activeElement; return ae?.matches?.("[data-ask-reply]") ? "card:" + A.open : ae?.matches?.("[data-askp] .ak-rp") ? "block:" + ae.dataset.hk : ae?.matches?.("[data-composer]") ? "composer" : ae?.matches?.("[data-hb-note]") ? "note" : ae?.id || ae?.tagName || ""; });
const boxes = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll("input, textarea")].filter((e) => !e.closest(".m-askp.incard")).map((e, i) => [e.dataset.hk || e.id || e.className || "box" + i, e.value])));

await step("Z1 an ask's block is a place to answer it", async () => {
  for (const scheme of ["light", "dark"]) {
    const { ctx, page: p } = await open({ scheme }), sfx = scheme === "dark" ? "-dark" : "";
    await p.evaluate(() => open("t1")); await W(p, 200);
    const a1 = await raise(p, { chat: "t1", kind: "question", text: "Publish the release notes now?", options: ["Yes, publish", "Not yet"] });
    const a2 = await raise(p, { chat: "t1", kind: "question", text: "Which branch should the fix go to?" });
    const a3 = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code, so I've paused on that tab." }); await W(p, 250);
    await p.evaluate(() => { A.feat = null; renderDock(); }); await W(p, 100);
    const [b1, b2, b3] = [await bst(p, a1), await bst(p, a2), await bst(p, a3)];
    ok(`Z1 ${scheme}: every open ask has its own block in the transcript with the card's parts: the question, its suggested answers, a reply field, a mic and a hint line`, [b1, b2, b3].every((b) => b && b.rp && b.mic && !b.incard) && /Publish the release notes now\?/.test(b1.text) && b1.opts.join("|") === "Yes, publish|Not yet" && !b2.opts.length && /Which branch/.test(b2.text) && b1.hint === "⏎ sends", JSON.stringify([b1, b2]));
    ok(`Z1 ${scheme}: a browser ask's block has Take over this tab and Skip this step, and its reply says what it is for`, b3.opts.join("|") === "Take over this tab|Skip this step" && /^Reply to Claude: GitHub wants/.test(b3.label) && (await brp(p, a3).getAttribute("placeholder")) === "Or tell Claude what to do instead", JSON.stringify(b3));
    ok(`Z1 ${scheme}: the blocks carry none of the card's contract hooks, and no card is open`, b1.hooks + b2.hooks + b3.hooks === 0 && !(await vis(p, "[data-ask]")) && (await p.locator("[data-ask-reply]").count()) === 0);
    const pl = await p.evaluate(() => { const e = document.querySelector("#main #plain"), ta = document.querySelector("#main [data-composer]"), r = e.getBoundingClientRect(), c = document.querySelector("#cmp").getBoundingClientRect(); return { txt: e.textContent, kids: e.children.length, focusable: e.tabIndex >= 0 || !!e.querySelector("button, a, input, [tabindex]"), desc: ta.getAttribute("aria-describedby"), above: r.bottom <= c.top + 1 && c.top - r.bottom < 16, chip: !!document.querySelector("#ans, [data-ans-x], [data-ans-on], [data-ans-next]") }; });
    ok(`Z1 ${scheme}: by the composer one quiet static line says “Plain message · 3 asks above stay open”: no buttons, no mode, not focusable, and it describes the composer`, pl.txt === "Plain message · 3 asks above stay open" && !pl.kids && !pl.focusable && pl.desc === "plain" && pl.above && !pl.chip, JSON.stringify(pl));
    // type in one ask's block
    await brp(p, a2).click(); await p.keyboard.type("develop"); await W(p, 120);
    const d = await p.evaluate(([a1, a2, a3]) => [asks[a1].draft, asks[a2].draft, asks[a3].draft, A.open], [a1, a2, a3]), f2 = await bst(p, a2);
    ok(`Z1 ${scheme}: typing in a block's reply is that ask's own draft; the other asks, the composer and the card are untouched; once you are in the block its line says how to talk`, d.join("|") === "|develop||" && (await cmpV(p)) === "" && f2.foc && f2.send && f2.hint === IDLE(AUTO), JSON.stringify([d, f2.hint]));
    await shot(p, `extra-ask-80-block-place-to-answer${sfx}.png`);
    await p.locator("#convo").screenshot({ path: OUT + `extra-ask-80b-block-draft-crop${sfx}.png` });
    { const r = await p.evaluate(`(${CONTRAST})("#plain, .m-askp, .m-askp *")`), bad = r.filter((x) => x.ratio < 4.5);
      ok(`Z1 ${scheme}: every text in the blocks and the plain-message line is ≥4.5:1`, !bad.length && r.length > 8, bad.slice(0, 6).map((x) => `${x.t}:${x.ratio}`).join(" | ") + ` (n=${r.length}, min=${Math.min(...r.map((x) => x.ratio))})`); }
    await p.keyboard.press("Enter"); await W(p, 300);
    const s = await askSt(p, [a1, a2, a3]), ts = await toastSt(p), ms = await youMsgs(p, "t1");
    ok(`Z1 ${scheme}: Enter in that block answers that ask and no other, through the undoable path; nothing is sent as a plain message`, s[1].st === "answered" && s[1].ans === "develop" && s[1].via === "enter" && !s[1].fin && s[0].st === "pending" && s[2].st === "pending" && ts.undo && ts.ask === a2 && ms[ms.length - 1] === a2 + ":develop" && !ms.includes("plain:develop") && (await bst(p, a2)) === null && (await plainLine(p)) === "Plain message · 2 asks above stay open", JSON.stringify([s, ts, ms.slice(-2)]));
    // Undo: one path, the card, with the words
    await p.locator(".toast #undo").click(); await W(p, 300);
    const u = await cardState(p), ub = await bst(p, a2), [, us] = await askSt(p, [a1, a2]);
    ok(`Z1 ${scheme}: Undo reopens that ask in its card with the words back and focus in the reply; its block says “Answer in the card below” and cannot be typed in`, us.st === "pending" && u.card === a2 && u.v === "develop" && (await focusIn(p)) === "card:" + a2 && ub.incard && !ub.rp && /Answer in the card below/.test(ub.text), JSON.stringify([u, ub]));
    await p.keyboard.type(" now"); await W(p, 100);
    const mirror = await p.evaluate((id) => [asks[id].draft, document.querySelector(`#convo [data-askp="${id}"] .ak-rp`).value, document.querySelector("[data-ask-reply]").value], a2);
    await p.keyboard.press("Escape"); await W(p, 200);
    const back = await bst(p, a2);
    ok(`Z1 ${scheme}: one draft per ask: what you type in the card is the block's draft too, and after Later the block shows the same words, editable again`, mirror.join("|") === "develop now|develop now|develop now" && back.rp && !back.incard && back.v === "develop now" && back.send, JSON.stringify([mirror, back]));
    // digits
    await brp(p, a1).click(); await p.keyboard.type("2"); await W(p, 120);
    const dg = await bst(p, a1);
    await p.keyboard.press("Enter"); await W(p, 250);
    const [ds] = await askSt(p, [a1]);
    ok(`Z1 ${scheme}: a lone 2 in an empty block reply highlights the second answer and the line says ⏎ to send it; Enter sends that answer, the same as in the card`, dg.hl.join() === "Not yet" && /^⏎ to send “Not yet”$/.test(dg.hint) && ds.st === "answered" && ds.ans === "Not yet" && ds.via === "pick", JSON.stringify([dg.hl, dg.hint, ds]));
    await T(p, 5300);
    // the block's mic
    await p.locator(`#convo [data-askp="${a2}"] .ak-mic`).click(); await W(p, 120);
    const m0 = await bst(p, a2); await say(p, "and tag it"); await W(p, 120);
    const m1 = await bst(p, a2);
    if (scheme === "light") await shot(p, "extra-ask-80c-block-mic-listening.png");
    await p.locator(`#convo [data-askp="${a2}"] .ak-mic`).click(); await W(p, 150); await T(p, 6400);
    const m2 = await bst(p, a2), [, ms2] = await askSt(p, [a1, a2]);
    ok(`Z1 ${scheme}: the block's mic listens in place: pressed, the words appear in that reply after the draft, and stopping sends nothing in either mode`, m0.pressed === "true" && /^Listening/.test(m0.hint) && m1.v === "develop now and tag it" && m2.pressed === "false" && ms2.st === "pending" && ms2.draft === "develop now and tag it" && !(await vis(p, "[data-ask]")), JSON.stringify([m0.hint, m1.v, m2.pressed, ms2]));
    await brp(p, a2).focus(); await p.keyboard.press("Enter"); await W(p, 250);
    ok(`Z1 ${scheme}: Enter then sends the typed and dictated words as that ask's answer`, (await askSt(p, [a2]))[0].ans === "develop now and tag it");
    await T(p, 5300);
    // push-to-talk from inside a block stays in the block
    const a4 = await raise(p, { chat: "t1", kind: "question", text: "Tag it v0.3.1?" }), a5 = await raise(p, { chat: "t2", ...Q1 }); await W(p, 250);
    const talk = () => p.evaluate(() => { const c = document.querySelector(".akchip.big"); return c ? /Talk/.test(c.innerText) : null; });
    await cmp(p).focus(); await W(p, 80); const tk0 = await talk();
    await brp(p, a4).click(); await W(p, 80); const tk1 = await talk();
    ok(`Z1 ${scheme}: the arrival chip offers “Talk” only when holding the shortcut would reach its ask: it does from the composer, and drops it while you are in another ask's block`, tk0 === true && tk1 === false, JSON.stringify([tk0, tk1]));
    await hold(p); await W(p, 100);
    const h0 = await p.evaluate(() => ({ tg: D.tg, on: D.on, card: A.open })); await say(p, "ship it"); await release(p); await W(p, 200);
    const h1 = await bst(p, a4), cd = await p.evaluate(() => ({ on: CD.on, ask: CD.ask }));
    ok(`Z1 ${scheme}: holding Alt+Space while you are in a block talks to that ask, in that block (not to the newest ask, and no card opens); after release ${AUTO ? "the countdown runs in the block" : "the words wait there for ⏎"}`, h0.on && h0.tg === a4 && !h0.card && h1.v === "ship it" && h1.foc && (AUTO ? cd.on && cd.ask === a4 && /^Sending in 3/.test(h1.hint) : !cd.on && /⏎ sends/.test(h1.hint)) && (await askSt(p, [a5]))[0].draft === "", JSON.stringify([h0, h1.hint, cd]));
    await sendSpoken(p);
    const [ps, p5] = await askSt(p, [a4, a5]);
    ok(`Z1 ${scheme}: and it answers that ask only`, ps.st === "answered" && ps.ans === "ship it" && ps.via === (AUTO ? "auto" : "enter") && p5.st === "pending", JSON.stringify([ps, p5]));
    await T(p, 5300);
    // the browser ask, from its block
    await bbtn(p, a3, "takeover").click(); await W(p, 350);
    const dr = await p.evaluate(() => ({ ask: S.drive?.ask, cur: S.cur, hb: !!document.querySelector("#main .hb") })), db = await bst(p, a3);
    ok(`Z1 ${scheme}: Take over from the block brings the tab to the front with you driving; (audit A) beside its bar the block is one line`, dr.ask === a3 && dr.cur === "p1" && dr.hb && db && !db.opts.length, JSON.stringify([dr, db?.opts]));
    await p.locator("[data-hb-note]").click(); await p.keyboard.type("code entered"); await p.locator(".hb [data-handback]").click(); await W(p, 300);
    const [hs] = await askSt(p, [a3]);
    await p.locator(".toast #undo").click(); await W(p, 300);
    const hu = await p.evaluate((id) => ({ st: asks[id].state, drive: S.drive?.ask, note: document.querySelector("[data-hb-note]")?.value }), a3);
    ok(`Z1 ${scheme}: Hand back from the bar hands back with the note; Undo puts you back in the tab, driving, note intact`, hs.st === "handed" && hs.ans === "Handed back: code entered" && hu.st === "pending" && hu.drive === a3 && hu.note === "code entered", JSON.stringify([hs, hu]));
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 250);
    await p.locator("[data-hb-note]").click(); await p.keyboard.press(`${M}+a`); await p.keyboard.type("2"); await W(p, 100);
    const d2 = await bst(p, a3), bar2 = await hbNote(p); await p.keyboard.press("Backspace");
    ok(`Z1 ${scheme}: (adjusted in round 5) while you drive, the block's reply is the hand-back note: a lone 2 is note text in both and nothing is highlighted`, d2.v === "2" && bar2 === "2" && !d2.hl.length, JSON.stringify([d2.v, bar2, d2.hl, d2.hint]));
    await p.locator("#main [data-handback]").click(); await W(p, 200); await T(p, 5300);
    const a6 = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "The upload form wants a file I can't reach." }); await W(p, 250);
    await brp(p, a6).click(); await p.keyboard.type("maybe later"); await bbtn(p, a6, "skip").click(); await W(p, 250);
    const [sk] = await askSt(p, [a6]);
    await p.locator(".toast #undo").click(); await W(p, 300);
    const su = await cardState(p);
    ok(`Z1 ${scheme}: Skip from the block skips; Undo reopens the ask in its card with the reply you had started`, sk.st === "skipped" && su.card === a6 && su.v === "maybe later" && (await focusIn(p)) === "card:" + a6, JSON.stringify([sk, su]));
    await ctx.close();
  }
});

await step("Z2 the composer always sends a plain message", async () => {
  const { ctx, page: p } = await open();
  await p.evaluate(() => open("t3")); await W(p, 200);
  ok("Z2 a chat with no open ask shows no plain-message line", (await plainLine(p)) === "" && (await p.locator("#convo [data-askp]").count()) === 0);
  await p.evaluate(() => open("t1")); await W(p, 200);
  await cmp(p).click(); await p.keyboard.type("please also fix the header");
  const m = await mark(p);
  const a1 = await raise(p, { chat: "t1", kind: "question", text: "Publish?", options: ["Yes", "No"] }); await W(p, 250);
  const arr = await same(p);
  ok("Z2 an ask that arrives while you type leaves your words and caret alone, and the line appears: Plain message · the ask above stays open", arr.same && arr.v === "please also fix the header" && arr.s === m.s && (await plainLine(p)) === "Plain message · the ask above stays open", JSON.stringify(arr));
  const a2 = await raise(p, { chat: "t1", kind: "question", text: "Which branch?" }); await W(p, 200);
  await brp(p, a2).click(); await p.keyboard.type("develop"); await cmp(p).click(); await W(p, 100);
  await shot(p, "extra-ask-81-plain-message-line.png");
  await p.locator(".cmpwrap").screenshot({ path: OUT + "extra-ask-81b-plain-message-line-crop.png" });
  const before = await p.evaluate(() => JSON.stringify(Object.values(asks).map((a) => [a.id, a.state, a.answer, a.draft])));
  await p.keyboard.press("Enter"); await W(p, 300);
  const after = await p.evaluate(() => JSON.stringify(Object.values(asks).map((a) => [a.id, a.state, a.answer, a.draft]))), ms = await youMsgs(p, "t1");
  const st = await p.evaluate(() => ({ st: items.t1.status, row: document.querySelector('[data-row][data-id="t1"] .meta.needs')?.textContent, toast: !!document.querySelector(".toast #undo"), blocks: document.querySelectorAll("#convo [data-askp]").length, last: [...document.querySelectorAll("#convo .in > *")].map((e) => (e.matches("[data-askp]") ? "ask" : e.matches(".m-you") ? "you" : "x")).join("").replace(/x/g, "") }));
  ok("Z2 Enter in the composer sends a plain message: no ask changes state, answer or draft; the chat still waits and says so in its row; no Undo toast", after === before && ms[ms.length - 1] === "plain:please also fix the header" && st.st === "waiting" && st.row === "needs you · 2" && !st.toast && st.blocks === 2 && (await plainLine(p)) === "Plain message · 2 asks above stay open", JSON.stringify([st, ms.slice(-1)]));
  ok("Z2 the message lands above the open asks, which stay at the end of the transcript with their drafts", /youaskask$/.test(st.last) && (await bst(p, a2)).v === "develop", st.last);
  // with the card open, clicking into the composer puts the card away and still sends a plain message
  await openCard(p, a1); await p.keyboard.type("Yes but squash"); await cmp(p).click(); await p.keyboard.type("unrelated note"); await p.keyboard.press("Enter"); await W(p, 300);
  const [c1] = await askSt(p, [a1]);
  ok("Z2 leaving an open card for the composer keeps the card's draft with its ask, and the message is plain", c1.st === "pending" && c1.draft === "Yes but squash" && (await youMsgs(p, "t1")).pop() === "plain:unrelated note" && (await bst(p, a1)).v === "Yes but squash", JSON.stringify(c1));
  // the send button too
  await cmp(p).click(); await p.keyboard.type("by the button"); await p.locator("#cmp .send").click(); await W(p, 300);
  ok("Z2 the composer's send button does the same", (await youMsgs(p, "t1")).pop() === "plain:by the button" && (await askSt(p, [a1, a2])).every((x) => x.st === "pending"));
  // reload keeps both kinds of draft apart
  await cmp(p).click(); await p.keyboard.type("composer draft"); await W(p, 400); await p.reload(); await W(p, 400);
  const rl = await p.evaluate(([a1, a2]) => ({ cmp: document.querySelector("#main [data-composer]").value, b1: document.querySelector(`#convo [data-askp="${a1}"] .ak-rp`).value, b2: document.querySelector(`#convo [data-askp="${a2}"] .ak-rp`).value, line: document.querySelector("#plain").textContent }), [a1, a2]);
  ok("Z2 a reload keeps the composer's draft and each ask's draft, each in its own box, and the line", rl.cmp === "composer draft" && rl.b1 === "Yes but squash" && rl.b2 === "develop" && rl.line === "Plain message · 2 asks above stay open", JSON.stringify(rl));
  // answering both from their blocks clears the line and the waiting state
  await brp(p, a2).focus(); await p.keyboard.press("Enter"); await W(p, 200); await bbtn(p, a1, "opt").first().click(); await W(p, 250);
  const done = await p.evaluate(() => ({ st: items.t1.status, line: document.querySelector("#plain").hidden, cmp: document.querySelector("#main [data-composer]").value }));
  ok("Z2 once every ask is answered in its block the line goes, the chat stops waiting, and the composer draft is still there", done.st === "working" && done.line && done.cmp === "composer draft", JSON.stringify(done));
  await ctx.close();
  { const { ctx, page: p } = await open({ w: 390, h: 800 });
    await raise(p, { chat: "t1", kind: "question", text: "Publish the release notes to the blog now, or wait for the review to finish?", options: ["Publish now", "Wait for the review"] }); await raise(p, { chat: "t1", kind: "question", text: "Which branch?" });
    await p.evaluate(() => { open("t1"); A.feat = null; renderDock(); }); await W(p, 300);
    const g = await p.evaluate(() => { const r = (e) => e.getBoundingClientRect(), pl = r(document.querySelector("#plain")), f = r(document.querySelector("#cmp")), dk = r(document.querySelector("#akdock > *")), bl = [...document.querySelectorAll("#convo [data-askp]")]; return { line: document.querySelector("#plain").textContent, fits: pl.left >= 0 && pl.right <= innerWidth && pl.height < 22, above: pl.bottom <= f.top + 1, chip: dk.bottom <= pl.top + 1, scroll: document.documentElement.scrollWidth <= innerWidth, rows: bl.every((b) => { const i = r(b.querySelector(".ak-in")); return i.left >= 0 && i.right <= innerWidth && i.width > 250; }) }; });
    ok("Z2 390px: the line fits on one row above the composer, the asks chip sits above the line, each block's reply row fits, and nothing scrolls sideways", g.line === "Plain message · 2 asks above stay open" && g.fits && g.above && g.chip && g.scroll && g.rows, JSON.stringify(g));
    await shot(p, "extra-ask-81c-plain-message-line-390.png");
    await ctx.close(); }
});

await step("Z3 Open chat lands on the ask's block", async () => {
  for (const how of ["click", "key"]) {
    const { ctx, page: p } = await open();
    await p.evaluate(() => open("t1")); await W(p, 200);
    await cmp(p).click(); await p.keyboard.type("also update docs");
    const a0 = await raise(p, { chat: "t1", kind: "question", text: "Publish?" }), a = await raise(p, { chat: "t1", kind: "question", text: "Which branch?" }); await W(p, 200);
    await p.evaluate(() => open("t2")); await W(p, 200);
    await openCard(p, a); await p.keyboard.type("develop");
    if (how === "click") await p.locator("[data-ask-open]").click(); else await p.keyboard.press(`${M}+Enter`);
    await W(p, 300);
    const at = await p.evaluate((id) => { const b = document.querySelector(`#convo [data-askp="${id}"]`), r = b.getBoundingClientRect(), c = document.querySelector("#convo").getBoundingClientRect(), dk = document.querySelector("#akdock > *")?.getBoundingClientRect(), pl = document.querySelector("#plain").getBoundingClientRect(); return { cur: S.cur, card: A.open, inView: r.top >= c.top - 1 && r.bottom <= Math.min(c.bottom, dk ? dk.top : 1e9, pl.top) + 1, sel: [document.activeElement.selectionStart, document.activeElement.value.length] }; }, a);
    const b = await bst(p, a);
    ok(`Z3 (${how}) Open chat from a card goes to the chat, closes the card and puts focus in that ask's block reply, caret at the end, with the draft intact and the block in view`, at.cur === "t1" && !at.card && (await focusIn(p)) === "block:" + a && b.v === "develop" && b.rp && !b.incard && at.inView && at.sel[0] === at.sel[1], JSON.stringify([at, await focusIn(p)]));
    ok(`Z3 (${how}) the composer and the text you had left there are not touched`, (await cmpV(p)) === "also update docs" && (await p.evaluate(() => S.drafts.t1)) === "also update docs");
    if (how === "click") await shot(p, "extra-ask-82-open-chat-lands-on-block.png");
    await p.keyboard.press("Enter"); await W(p, 300);
    const [s0, s1] = await askSt(p, [a0, a]), ms = await youMsgs(p, "t1");
    ok(`Z3 (${how}) R4-a: Enter there answers “Which branch?” with develop; “also update docs” is still in the composer and was never sent, as an answer or otherwise; “Publish?” stays open`, s1.st === "answered" && s1.ans === "develop" && s0.st === "pending" && (await cmpV(p)) === "also update docs" && !ms.some((m) => /also update docs/.test(m)) && ms[ms.length - 1] === a + ":develop", JSON.stringify([s0, s1, ms.slice(-2)]));
    // no draft: the block is focused and empty; Enter sends nothing
    await T(p, 5300); await p.evaluate(() => open("t2")); await W(p, 200);
    await openCard(p, a0); await p.locator("[data-ask-open]").click(); await W(p, 300);
    const e0 = await bst(p, a0); await p.keyboard.press("Enter"); await W(p, 200);
    const e1 = await bst(p, a0), [se] = await askSt(p, [a0]);
    ok(`Z3 (${how}) Open chat with nothing typed lands in the empty block reply; Enter there sends nothing (not the composer's text either) and says how to answer`, e0.foc && e0.v === "" && se.st === "pending" && /^Type a reply/.test(e1.hint) && (await cmpV(p)) === "also update docs" && !(await youMsgs(p, "t1")).some((m) => /also update docs/.test(m)), JSON.stringify([e0.foc, e1.hint, se]));
    await ctx.close();
  }
  { const { ctx, page: p } = await open(); // from another Space, mid-dictation
    const a = await raise(p, { chat: "h1", kind: "question", text: "Use the new tileset?" }); await W(p, 200);
    await openCard(p, a); await p.locator("[data-ask-mic]").click(); await say(p, "yes use it"); await W(p, 100);
    await p.locator("[data-ask-open]").click(); await W(p, 350);
    const s = await p.evaluate((id) => ({ sp: space().id, chatSp: items[asks[id].chat].space, cur: S.cur, on: D.on, card: A.open }), a), b = await bst(p, a);
    ok("Z3 Open chat from another Space, with the mic on, switches Space, stops the mic and keeps the dictated words in the block's reply", s.sp === s.chatSp && s.cur === "h1" && !s.on && !s.card && b.v === "yes use it" && b.foc && b.pressed === "false", JSON.stringify([s, b.v]));
    await ctx.close(); }
});

await step("Z4 Undo reopens the ask in its card, at any width and in any view", async () => {
  { const { ctx, page: p } = await open({ w: 390, h: 800 });
    await p.evaluate(() => open("t1")); await W(p, 250);
    const a = await raise(p, { chat: "t1", kind: "question", text: "Which branch?" }); await W(p, 250);
    await brp(p, a).click(); await p.keyboard.type("develop"); await p.keyboard.press("Enter"); await W(p, 250);
    await p.evaluate(() => open("p1")); await W(p, 300);
    const v0 = await p.evaluate(() => ({ cur: S.cur, cmp: !!document.querySelector("#main [data-composer]")?.getClientRects().length, undo: !!document.querySelector(".toast #undo") }));
    await p.locator(".toast #undo").click(); await W(p, 300);
    const u = await p.evaluate((id) => { const r = document.querySelector("[data-ask-reply]"), b = r?.getBoundingClientRect(); return { st: asks[id].state, draft: asks[id].draft, card: A.open, v: r?.value ?? null, shown: !!b && b.width > 100 && b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth, foc: document.activeElement === r, cur: S.cur }; }, a);
    ok("Z4 R4-d 390px: answer from the block, switch to the chat's child tab, Undo: the ask is pending again, the words are back, and a reply field is on screen and focused (its card, over the tab)", v0.cur === "p1" && !v0.cmp && v0.undo && u.st === "pending" && u.draft === "develop" && u.card === a && u.v === "develop" && u.shown && u.foc && u.cur === "p1", JSON.stringify([v0, u]));
    await shot(p, "extra-ask-84-undo-390-on-child-tab.png");
    await p.keyboard.press("Enter"); await W(p, 250);
    ok("Z4 390px: and Enter there sends it again", (await askSt(p, [a]))[0].st === "answered");
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    await p.evaluate(() => open("t1")); await W(p, 200);
    const a = await raise(p, { chat: "t1", kind: "question", text: "Publish?", options: ["Yes", "No"] }); await W(p, 200);
    await cmp(p).click(); await p.keyboard.type("abc");
    await brp(p, a).click(); await p.keyboard.type("maybe after lunch"); await bbtn(p, a, "opt").first().click(); await W(p, 250);
    const f0 = await focusIn(p);
    await p.keyboard.press(`${M}+z`); await W(p, 300);
    const u = await cardState(p), [s] = await askSt(p, [a]);
    ok("Z4 picking an answer in the block leaves focus in the composer; Ctrl+Z there (unchanged since) is the app's Undo: the ask reopens in its card with the reply you had typed, and the composer's text is as it was", f0 === "composer" && s.st === "pending" && u.card === a && u.v === "maybe after lunch" && (await cmpV(p)) === "abc" && (await focusIn(p)) === "card:" + a, JSON.stringify([f0, u, s]));
    // Undo while somewhere else entirely
    await p.keyboard.press("Enter"); await W(p, 200); await p.keyboard.press(`${M}+2`); await W(p, 300);
    await p.locator(".toast #undo").click(); await W(p, 300);
    const u2 = await cardState(p);
    ok("Z4 Undo from another Space reopens the ask in its card there, with the words", u2.card === a && u2.v === "maybe after lunch" && (await focusIn(p)) === "card:" + a && (await p.evaluate(() => space().id)) !== "cc", JSON.stringify(u2));
    await ctx.close(); }
});

await step("Z5 Ctrl+Z never crosses text boxes", async () => {
  const { ctx, page: p } = await open();
  await p.evaluate(() => open("t1")); await W(p, 200);
  await cmp(p).click(); await p.keyboard.type("abc");
  const a = await raise(p, { chat: "t2", kind: "question", text: "Ship it?" }); await W(p, 200);
  await hold(p); await W(p, 100); await say(p, "yes go ahead"); await release(p); await W(p, 200);
  const d0 = await cardState(p);
  await shot(p, "extra-ask-83a-dictated-before-ctrl-z.png");
  await reply(p).focus(); await p.keyboard.press(`${M}+z`); await W(p, 200);
  const z1 = { v: await reply(p).inputValue(), foc: await focusIn(p), cmp: await cmpV(p), draft: await p.evaluate((id) => asks[id].draft, a), st: (await askSt(p, [a]))[0].st };
  ok("Z5 R4-c: “abc” in the composer, hold Alt+Space, say “yes go ahead”, let go, Ctrl+Z in the card reply: the dictated words go, focus stays in the reply, and the composer still reads “abc”", d0.v === "yes go ahead" && z1.v === "" && z1.draft === "" && z1.foc === "card:" + a && z1.cmp === "abc" && z1.st === "pending", JSON.stringify([d0.v, z1]));
  await shot(p, "extra-ask-83b-after-ctrl-z.png");
  await p.keyboard.press(`${M}+Shift+z`); await W(p, 150);
  ok("Z5 Ctrl+Shift+Z redoes it in the same box", (await reply(p).inputValue()) === "yes go ahead" && (await cmpV(p)) === "abc" && (await focusIn(p)) === "card:" + a);
  // typed, then dictated: dictation goes first, then the typing, then nothing
  await p.keyboard.press(`${M}+a`); await p.keyboard.press("Backspace"); await W(p, 700); await p.keyboard.type("first"); await p.locator("[data-ask-mic]").click(); await say(p, "second"); await p.locator("[data-ask-mic]").click(); await W(p, 100);
  const seq = [await reply(p).inputValue()];
  for (const k of ["z", "z", "z", "z", "z", "Shift+z", "Shift+z", "Shift+z", "Shift+z", "Shift+z"]) { await p.keyboard.press(`${M}+${k}`); await W(p, 80); seq.push(await reply(p).inputValue()); }
  ok("Z5 one history per box: Ctrl+Z takes the dictated words first, then the typing, then earlier text, and stops when there is no more; Ctrl+Shift+Z walks forward again", seq.join("|") === "first second|first||yes go ahead|||yes go ahead||first|first second|first second" && (await cmpV(p)) === "abc" && (await focusIn(p)) === "card:" + a, seq.join("|"));
  await p.keyboard.press("Escape"); await W(p, 200);
  // the composer has its own
  await cmp(p).click(); await p.keyboard.press(`${M}+z`); await W(p, 100);
  const c1 = await cmpV(p); await p.keyboard.press(`${M}+Shift+z`); await W(p, 100);
  const c2 = await cmpV(p), d = await p.evaluate((id) => asks[id].draft, a);
  ok("Z5 the composer's own Ctrl+Z undoes only the composer's typing, and nothing typed or dictated in the ask's reply", c1 === "" && c2 === "abc" && d === "first second", JSON.stringify([c1, c2, d]));
  // a block reply, with nothing to undo: nothing happens anywhere
  await p.evaluate(() => open("t2")); await W(p, 200);
  const a2 = await raise(p, { chat: "t2", kind: "question", text: "Tag it?" }); await W(p, 200);
  await cmp(p).click(); await p.keyboard.type("t2 note"); await brp(p, a2).click();
  const b0 = await boxes(p); await p.keyboard.press(`${M}+z`); await p.keyboard.press(`${M}+z`); await W(p, 100);
  ok("Z5 Ctrl+Z in a block reply with nothing to undo changes no box and keeps the focus", JSON.stringify(await boxes(p)) === JSON.stringify(b0) && (await focusIn(p)) === "block:" + a2, JSON.stringify(b0));
  await p.keyboard.type("hello"); await p.keyboard.press(`${M}+z`); await W(p, 100);
  const b1 = await boxes(p);
  ok("Z5 and after typing there it undoes that typing only", b1[a2] === "" && b1["c:t2"] === "t2 note" && b1[a] === "first second" && (await focusIn(p)) === "block:" + a2, JSON.stringify(b1));
  // after a send the composer forgets
  await cmp(p).click(); await p.keyboard.press("Enter"); await W(p, 200); await p.keyboard.press(`${M}+z`); await W(p, 100);
  ok("Z5 Ctrl+Z after sending a message does not put the sent text back in the composer", (await cmpV(p)) === "" && (await youMsgs(p, "t2")).pop() === "plain:t2 note");
  // the hand-back note
  const br = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "Sign in, please." }); await W(p, 200);
  await takeOver(p, br); await p.evaluate(() => dropToast()); await p.locator("[data-hb-note]").click(); await p.keyboard.type("typed"); await p.locator("[data-hb-mic]").click(); await say(p, "spoken"); await p.locator("[data-hb-mic]").click(); await W(p, 100);
  const n = [await hbNote(p)];
  for (const k of ["z", "z", "z", "Shift+z"]) { await p.keyboard.press(`${M}+${k}`); await W(p, 80); n.push(await hbNote(p)); }
  const kept = await p.evaluate((id) => [asks[id].draft, noteHome()?.draft, S.drive?.ask], br);
  ok("Z5 the hand-back note has its own history too, and what it shows is what is kept with the ask; you are still driving", n.join("|") === "typed spoken|typed|||typed" && kept.join("|") === `typed|typed|${br}` && (await focusIn(p)) === "note" && (await p.evaluate((id) => asks[id].draft, a)) === "first second", JSON.stringify([n, kept]));
  // the toast's Undo keeps Ctrl+Z only while the focused box has not changed
  await p.locator("[data-handback]").click(); await W(p, 200); await T(p, 5300);
  await p.evaluate(() => open("t1")); await W(p, 200); await cmp(p).click();
  await openCard(p, a); await p.keyboard.press("Enter"); await W(p, 250);
  const t0 = { foc: await focusIn(p), kbd: await p.evaluate(() => !document.querySelector(".toast #undo kbd").hidden) };
  await p.keyboard.type("x"); await W(p, 80);
  const t1 = { kbd: await p.evaluate(() => !document.querySelector(".toast #undo kbd").hidden) };
  await p.keyboard.press(`${M}+z`); await W(p, 150);
  const t2 = { cmp: await cmpV(p), st: (await askSt(p, [a]))[0].st, toast: await vis(p, ".toast #undo") };
  await p.locator(".toast #undo").click(); await W(p, 250);
  ok("Z5 with an answer's Undo showing, Ctrl+Z belongs to the toast until you change the focused box; after you type there it undoes your typing and the answer stays sent (the toast drops its shortcut hint, and its button still works)", t0.foc === "composer" && t0.kbd && !t1.kbd && t2.cmp === "abc" && t2.st === "answered" && t2.toast && (await askSt(p, [a]))[0].st === "pending", JSON.stringify([t0, t1, t2]));
  await ctx.close();
});

await step("Z6 only Hand back, Skip, Undo or closing ends your control of a tab", async () => {
  const { ctx, page: p } = await open();
  await p.evaluate(() => open("t1")); await W(p, 200);
  const br = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
  await takeOver(p, br); await p.locator("[data-hb-note]").click(); await p.keyboard.type("NOTE-XYZ typed");
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 300);
  await cmp(p).click(); await p.keyboard.type("use the work account"); await p.keyboard.press("Enter"); await W(p, 300);
  await T(p, 6000); await W(p, 300);
  const s = await p.evaluate((id) => ({ drive: S.drive?.ask, tab: S.drive?.tab, st: asks[id].state, note: asks[id].draft, bar: document.querySelector("#main [data-hb-note]")?.value ?? null, row: document.querySelector('#col [data-row][data-id="p1"] .meta.needs')?.textContent, toast: !!document.querySelector(".toast #undo"), status: items.t1.status }), br), ms = await youMsgs(p, "t1");
  ok("Z6 R4-b: take over, type a hand-back note, go to the chat and send a composer message, wait 6 s: you are still driving, the note is intact, the ask is still pending and the message is a plain one", s.drive === br && s.tab === "p1" && s.st === "pending" && s.note === "NOTE-XYZ typed" && s.bar === "NOTE-XYZ typed" && s.row === "you're driving" && s.status === "waiting" && ms.includes("plain:use the work account") && !ms.some((m) => m.startsWith(br + ":")), JSON.stringify([s, ms.slice(-2)]));
  const b = await bst(p, br);
  ok("Z6 (audit A) the chat still shows the ask's block, as one line that points at the bar", !!b && !b.opts.length && (await p.locator(`#convo [data-askp="${br}"] .m-drv`).isVisible()) && (await plainLine(p)) === "Plain message · the ask above stays open", JSON.stringify(b?.opts));
  await p.reload(); await W(p, 400);
  const r = await p.evaluate((id) => ({ drive: S.drive?.ask, note: document.querySelector("#main [data-hb-note]")?.value ?? asks[id].draft }), br);
  ok("Z6 and a reload keeps the drive and the note", r.drive === br && r.note === "NOTE-XYZ typed", JSON.stringify(r));
  await ctx.close();
});

await step("Z7 small bugs and leftovers", async () => {
  { const { ctx, page: p } = await open({ w: 1200, h: 740, scheme: "dark" });
    await p.evaluate(() => open("t1")); await W(p, 200);
    await raise(p, { chat: "t1", kind: "question", text: "A very long question with `inline_code_identifier_that_is_quite_long` asking whether to keep the existing cache invalidation policy or switch to TTL-based expiry across all three regions?", options: ["Keep existing cache invalidation", "Switch to TTL expiry"] }); await W(p, 300);
    const room = () => p.evaluate(() => { const last = [...document.querySelectorAll("#convo [data-askp]")].pop().getBoundingClientRect(), d = document.querySelector("#akdock > *").getBoundingClientRect(); return Math.round(d.top - last.bottom); });
    const r0 = await room(); await p.setViewportSize({ width: 760, height: 740 }); await W(p, 400);
    const rm = await room(), bigM = await p.evaluate(() => !!document.querySelector(".akchip.big"));
    await p.setViewportSize({ width: 390, height: 740 }); await W(p, 400);
    const r1 = await room(), big = await p.evaluate(() => !!document.querySelector(".akchip.big"));
    await p.keyboard.press(`${M}+j`); await W(p, 300);
    const r2 = await room();
    ok("Z7 the arrival chip never sits on the end of the transcript: as the window narrows to 760px (still the big chip) and then to 390px (the small chip, because its block is in view: final item 9) the last block keeps the same room above the chip that it gets above the card", bigM && !big && r0 >= 6 && rm >= 6 && r1 >= 6 && r2 >= 6 && Math.abs(r1 - r2) <= 2, JSON.stringify([r0, rm, r1, r2, bigM, big]));
    await ctx.close(); }
  for (const [w, h] of [[1440, 600], [390, 800]]) { // found while testing: with a card open, a press in the transcript put the card away at once, the page moved under the pointer, and the click was lost
    const { ctx, page: p } = await open({ w, h });
    await p.evaluate(() => open("t1")); await W(p, 200);
    const x = await raise(p, { chat: "t1", kind: "question", text: "Publish?", options: ["Yes", "No"] }), y = await raise(p, { chat: "t1", kind: "question", text: "Squash?", options: ["Squash", "Keep"] }); await W(p, 250);
    await openCard(p, x); await p.keyboard.type("hmm");
    const box = await bbtn(p, y, "opt").first().boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await W(p, 60);
    const mid = await p.evaluate(() => !!A.open); await p.mouse.up(); await W(p, 250);
    const [sx, sy] = await askSt(p, [x, y]);
    ok(`Z7 ${w}px: with a card open for one ask, one click on another ask's answer in the transcript answers it: the card goes away when the button comes up, keeping its draft with its ask`, mid && sy.st === "answered" && sy.ans === "Squash" && sx.st === "pending" && sx.draft === "hmm" && !(await vis(p, "[data-ask]")) && (await bst(p, x)).v === "hmm", JSON.stringify([mid, sx, sy]));
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    await p.evaluate(() => open("t1")); await W(p, 200);
    const a = await raise(p, { chat: "t1", kind: "question", text: "Publish?", options: ["Yes", "No"] }); await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "Sign in." }); await W(p, 200);
    const words = () => p.evaluate(() => [...document.querySelectorAll("body *:not(script):not(style)")].flatMap((e) => [e.getAttribute("title"), e.getAttribute("aria-label"), e.getAttribute("placeholder"), e.children.length ? null : e.textContent]).filter(Boolean).join(" ¦ "));
    let all = await words(); await openCard(p, a); all += await words(); await p.keyboard.press("Escape");
    await p.locator("#setbtn").click(); await W(p, 200); all += await words(); await p.keyboard.press("Escape");
    const hit = all.match(/[^¦]*(Answering|composer|message below answers|Answer (it|one) instead|chip off)[^¦]*/i);
    ok("Z7 no label, tooltip, hint or Settings text mentions answering from the composer", !hit && all.length > 2000 && (await p.evaluate(() => !("ans" in S) && typeof window.ansOf === "undefined" && typeof window.syncAns === "undefined")), hit ? hit[0].trim() : "");
    await ctx.close(); }
});

await step("Z8 the opt-in 3-second mode works the same inside a block", async () => {
  const { ctx, page: p } = await open(); await setAuto(p, true);
  await p.evaluate(() => open("t1")); await W(p, 200);
  const a = await raise(p, { chat: "t1", kind: "question", text: "Tag it v0.3.1?" }), c = await raise(p, { chat: "t1", kind: "question", confirm: true, text: "Deploy to production?", options: ["Deploy", "Not yet"] }); await W(p, 200);
  await brp(p, a).click(); await hold(p); await W(p, 80); await say(p, "ship it"); await release(p); await W(p, 150);
  const s0 = await bst(p, a), cd0 = await p.evaluate(() => [CD.on, CD.ask]);
  await p.locator(`#convo [data-askp="${a}"] [data-cd-edit]`).click(); await W(p, 150);
  const s1 = await bst(p, a); await T(p, 6400);
  ok("Z8 dictating in a block with automatic sending on counts down in that block; Edit stops it, keeps the words and the focus, and says Not sent", cd0[0] && cd0[1] === a && /^Sending in 3/.test(s0.hint) && /Edit/.test(s0.hint) && s1.v === "ship it" && s1.foc && /^Not sent\. ⏎ sends when you're ready\.$/.test(s1.hint) && (await askSt(p, [a]))[0].st === "pending" && !(await vis(p, "[data-ask]")), JSON.stringify([cd0, s0.hint, s1.hint]));
  await p.keyboard.press(`${M}+End`); await p.keyboard.type(" now"); await hold(p); await W(p, 80); await say(p, "please"); await release(p); await W(p, 150);
  const e0 = await bst(p, a); await p.keyboard.press("Escape"); await W(p, 150);
  const e1 = await bst(p, a);
  ok("Z8 Esc during the countdown discards what was just dictated and keeps what was there before; nothing is sent", e0.v === "ship it now please" && e1.v === "ship it now" && /^Discarded\. Nothing was sent\.$/.test(e1.hint) && e1.foc && (await askSt(p, [a]))[0].st === "pending" && !(await p.evaluate(() => CD.on)), JSON.stringify([e0.v, e1.v, e1.hint]));
  await hold(p); await W(p, 80); await say(p, "today"); await release(p); await W(p, 150); await T(p, 3300);
  const [s2] = await askSt(p, [a]);
  await p.locator(".toast #undo").click(); await W(p, 250);
  const u = await cardState(p);
  ok("Z8 left alone, the countdown sends from the block, and Undo reopens the ask in its card with the words", s2.st === "answered" && s2.ans === "ship it now today" && s2.via === "auto" && u.card === a && u.v === "ship it now today", JSON.stringify([s2, u]));
  await p.keyboard.press("Escape"); await W(p, 150);
  await brp(p, c).click(); await hold(p); await W(p, 80); await say(p, "deploy it"); await release(p); await W(p, 150); await T(p, 6400);
  const k = await bst(p, c), [sc] = await askSt(p, [c]);
  await p.keyboard.press("Enter"); await W(p, 200);
  ok("Z8 an ask that needs your OK never counts down in its block either: the words wait, the line says Needs your OK · ⏎ to send, and Enter sends", sc.st === "pending" && k.v === "deploy it" && /^Needs your OK · ⏎ to send$/.test(k.hint) && (await askSt(p, [c]))[0].ans === "deploy it", JSON.stringify([sc, k.hint]));
  await ctx.close();
});

await step("Z9 a browser ask has one text: its card reply, its block reply and the hand-back note are three views of it", async () => {
  const views = (p, id) => p.evaluate((id) => { const on = (e) => !!e && e.getClientRects().length > 0, c = document.querySelector("#akdock [data-ask-reply]"), b = document.querySelector(`#convo [data-askp="${id}"] .ak-rp`), n = document.querySelector("#main [data-hb-note]"); return { draft: asks[id].draft, card: A.open === id && c ? c.value : null, block: b ? b.value : null, blockOn: on(b), note: S.drive?.ask === id && n ? n.value : null, drive: S.drive?.ask === id, st: asks[id].state, saved: (sessionStorage.getItem(SKEY) || "").split(asks[id].draft || "\u0000").length - 1 }; }, id);
  const same = (v, t, which) => v.draft === t && which.every((k) => v[k] === t);
  for (const scheme of ["light", "dark"]) {
    const { ctx, page: p } = await open({ scheme }), sfx = scheme === "dark" ? "-dark" : "";
    await p.evaluate(() => open("t1")); await W(p, 200);
    const a = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code, so I've paused on that tab." }); await W(p, 250);
    await p.evaluate(() => { A.feat = null; renderDock(); });
    // before takeover: card and block
    await brp(p, a).click(); await p.keyboard.type("use the work"); await openCard(p, a);
    const v0 = await views(p, a); await p.keyboard.type(" account"); await W(p, 80);
    const v1 = await views(p, a); await p.keyboard.press("Escape"); await W(p, 150);
    const v2 = await views(p, a), b0 = await bst(p, a);
    ok(`Z9 ${scheme}: before takeover, what you type in the block shows in the card and what you type in the card shows in the block; it is the reply that tells Claude what to do instead`, same(v0, "use the work", ["card", "block"]) && same(v1, "use the work account", ["card", "block"]) && same(v2, "use the work account", ["block"]) && v2.blockOn && /⏎ sends$/.test(b0.hint) && (await brp(p, a).getAttribute("placeholder")) === "Or tell Claude what to do instead", JSON.stringify([v0, v1, v2]));
    // take over with that draft: it is the note
    await bbtn(p, a, "takeover").click(); await W(p, 350); await p.evaluate(() => dropToast());
    const v3 = await views(p, a), b1 = await bst(p, a);
    ok(`Z9 ${scheme}: taking over with a reply already typed shows it as the hand-back note; the block, one line beside the bar, holds the same words as the note`, v3.drive && same(v3, "use the work account", ["note", "block"]) && !v3.blockOn && (await brp(p, a).getAttribute("placeholder")) === "Add a note for Claude" && /^Note for Claude, optional/.test(b1.label), JSON.stringify([v3, b1.hint, b1.label]));
    await p.locator("[data-hb-note]").click(); await p.keyboard.press(`${M}+End`); await p.keyboard.type(", 2FA done"); await W(p, 80);
    const v4 = await views(p, a);
    for (let i = 0; i < 8 && (await p.evaluate(() => A.open)) !== a; i++) { await p.keyboard.press(`${M}+j`); await W(p, 150); }
    const v5 = await views(p, a), ch = await cardState(p), cn = await p.evaluate(() => ({ note: document.querySelector("[data-ask] .note")?.innerText, ph: document.querySelector("[data-ask-reply]").placeholder, lab: document.querySelector("[data-ask-reply]").getAttribute("aria-label"), skip: !!document.querySelector("[data-ask-skip]"), back: document.querySelector("[data-ask-takeover]").innerText.replace(/\s+/g, " ").trim() }));
    ok(`Z9 ${scheme}: while you drive, typing in the hand-back note shows in the block, and Ctrl+J to that ask's card shows the same note in its reply`, same(v4, "use the work account, 2FA done", ["note", "block"]) && same(v5, "use the work account, 2FA done", ["card", "note", "block"]), JSON.stringify([v4, v5]));
    ok(`Z9 ${scheme}: the driving card says what ⏎ does there: the line reads Hold Alt+Space to talk · ⏎ hands back, the reply is labelled as the note, and the buttons are Back to the tab and Skip this step`, ch.hint === "Hold Alt+Space to talk · ⏎ hands back" && /⏎ below hands back with your note/.test(cn.note) && cn.ph === "Add a note for Claude" && cn.lab === "Note for Claude, optional" && cn.skip && cn.back === "Back to the tab", JSON.stringify([ch.hint, cn]));
    await p.keyboard.type("!"); await W(p, 80);
    const v6 = await views(p, a);
    await shot(p, `extra-ask-85-driving-one-text-three-views${sfx}.png`);
    ok(`Z9 ${scheme}: typing in the card while you drive shows in the hand-back note at once`, same(v6, "use the work account, 2FA done!", ["card", "note", "block"]), JSON.stringify(v6));
    // reload keeps the one text and the drive
    await W(p, 400); await p.reload(); await W(p, 450);
    const v7 = await views(p, a);
    ok(`Z9 ${scheme}: a reload keeps the drive and the one text, in every view that is on screen, and the saved session holds it once`, v7.drive && v7.draft === "use the work account, 2FA done!" && v7.note === v7.draft && (v7.card === null || v7.card === v7.draft) && v7.block === v7.draft && v7.saved === 1, JSON.stringify(v7));
    // Enter in the card is Hand back, with all of it
    for (let i = 0; i < 8 && (await p.evaluate(() => A.open)) !== a; i++) { await p.keyboard.press(`${M}+j`); await W(p, 150); }
    await reply(p).focus(); await p.keyboard.press("Enter"); await W(p, 300);
    const [h] = await askSt(p, [a]), ms = await youMsgs(p, "t1"), ts = await toastSt(p), d0 = await p.evaluate(() => !!S.drive);
    ok(`Z9 ${scheme}: Enter in the card while you drive does what Hand back does: one hand-back in the chat with everything typed for the ask, the drive ends, and the toast offers Undo`, h.st === "handed" && h.ans === "Handed back: use the work account, 2FA done!" && ms.filter((m) => m.startsWith(a + ":")).length === 1 && ms[ms.length - 1] === a + ":Handed back: use the work account, 2FA done!" && !d0 && ts.undo && /^Handed back to Claude/.test(ts.txt), JSON.stringify([h, ms.slice(-2), ts]));
    await p.locator(".toast #undo").click(); await W(p, 300);
    const v8 = await views(p, a);
    ok(`Z9 ${scheme}: Undo puts you back in the tab, driving, with the text in the note and focus there`, v8.st === "pending" && v8.drive && same(v8, "use the work account, 2FA done!", ["note"]) && (await focusIn(p)) === "note" && (await p.evaluate(() => S.cur)) === "p1", JSON.stringify(v8));
    // Enter in the block is Hand back too; after the window nothing typed is gone
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 250);
    await p.setViewportSize({ width: 390, height: 844 }); await W(p, 250); // no room for the bar: the block has its reply again
    await brp(p, a).focus(); await p.keyboard.press("Enter"); await W(p, 250); await T(p, 7000); await W(p, 300);
    const fin = await p.evaluate((a) => ({ st: asks[a].state, fin: asks[a].final, ans: asks[a].answer, page: document.body.innerText.includes("use the work account, 2FA done!"), saved: (sessionStorage.getItem(SKEY) || "").includes("use the work account, 2FA done!"), drive: !!S.drive }), a);
    ok(`Z9 ${scheme}: Enter in the block while you drive hands back the same way, and after the Undo window everything typed is still in the chat and in the saved session`, fin.st === "handed" && fin.fin && fin.ans === "Handed back: use the work account, 2FA done!" && fin.page && fin.saved && !fin.drive, JSON.stringify(fin));
    await ctx.close();
  }
  { const { ctx, page: p } = await open(); // the council's repro, by the keys
    const a = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 250);
    await takeOver(p, a); await p.locator("[data-hb-note]").click(); await p.keyboard.type("NOTE-ABC keep me");
    for (let i = 0; i < 8 && (await p.evaluate(() => A.open)) !== a; i++) { await p.keyboard.press(`${M}+j`); await W(p, 150); }
    const seen = await reply(p).inputValue(); await reply(p).click(); await p.keyboard.press(`${M}+End`); await p.keyboard.type(" use the work account"); await p.keyboard.press("Enter"); await W(p, 300);
    const [r] = await askSt(p, [a]); await T(p, 7000); await W(p, 300);
    const after = await p.evaluate(() => ({ page: ["NOTE-ABC keep me", "use the work account"].every((x) => document.body.innerText.includes(x)), saved: ["NOTE-ABC keep me", "use the work account"].every((x) => (sessionStorage.getItem(SKEY) || "").includes(x)) }));
    ok("Z9 R5-a: take over, type the note NOTE-ABC keep me, Ctrl+J to the same ask's card (the note is already in its reply), add “use the work account”, Enter: one hand-back with both, and after the Undo window both are still on the page and in the saved session", seen === "NOTE-ABC keep me" && r.st === "handed" && r.ans === "Handed back: NOTE-ABC keep me use the work account" && after.page && after.saved, JSON.stringify([seen, r, after]));
    await ctx.close(); }
  { const { ctx, page: p } = await open(); // Skip carries the text; Undo of a Skip made while driving returns to the drive; each view's Ctrl+Z is the one text's history
    await p.evaluate(() => open("t1")); await W(p, 200);
    const a = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "The upload form wants a file I can't reach." }); await W(p, 250);
    await brp(p, a).click(); await p.keyboard.type("skip the upload, do the rest"); await bbtn(p, a, "skip").click(); await W(p, 250);
    const [s1] = await askSt(p, [a]); await T(p, 7000); await W(p, 200);
    ok("Z9 Skip with a reply typed takes the words along (“Skip this step: …”), so they are still in the chat after the Undo window", s1.st === "skipped" && s1.ans === "Skip this step: skip the upload, do the rest" && (await p.evaluate(() => document.body.innerText.includes("Skip this step: skip the upload, do the rest"))), JSON.stringify(s1));
    const b = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "Now it wants a captcha." }); await W(p, 250);
    await takeOver(p, b); await p.evaluate(() => dropToast()); await p.locator("[data-hb-note]").click(); await p.keyboard.type("captcha solved");
    for (let i = 0; i < 8 && (await p.evaluate(() => A.open)) !== b; i++) { await p.keyboard.press(`${M}+j`); await W(p, 150); }
    await p.locator("[data-ask-skip]").click(); await W(p, 250);
    const [s2] = await askSt(p, [b]); await p.locator(".toast #undo").click(); await W(p, 300);
    const u = await views(p, b);
    ok("Z9 Skip from the card while you drive takes the note along, and Undo returns you to the drive with the note", s2.st === "skipped" && s2.ans === "Skip this step: captcha solved" && u.st === "pending" && u.drive && u.note === "captcha solved" && u.draft === "captcha solved" && (await focusIn(p)) === "note", JSON.stringify([s2, u]));
    // one history for the one text
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 250); await cmp(p).click(); await p.keyboard.type("composer words"); await W(p, 700);
    await p.locator("[data-hb-note]").click(); await p.keyboard.press(`${M}+End`); await p.keyboard.type(" twice"); await W(p, 100);
    await p.setViewportSize({ width: 390, height: 844 }); await W(p, 250);
    await brp(p, b).focus(); await p.keyboard.press(`${M}+z`); await W(p, 100);
    const z1 = await views(p, b), f1 = await focusIn(p); await p.keyboard.press(`${M}+Shift+z`); await W(p, 100);
    const z2 = await views(p, b); await p.setViewportSize({ width: 1440, height: 900 }); await W(p, 250); await p.locator("[data-hb-note]").focus(); await p.keyboard.press(`${M}+z`); await p.keyboard.press(`${M}+z`); await W(p, 100);
    const z3 = await views(p, b), f3 = await focusIn(p);
    ok("Z9 Ctrl+Z in any view steps the one text back and every view follows: typed in the note, undone from the block, redone, then undone twice from the note; focus stays where you pressed it and the composer is untouched", same(z1, "captcha solved", ["note", "block"]) && f1 === "block:" + b && same(z2, "captcha solved twice", ["note", "block"]) && same(z3, "", ["note", "block"]) && f3 === "note" && (await cmpV(p)) === "composer words", JSON.stringify([z1, z2, z3, f1, f3]));
    // dictation
    await hold(p); await W(p, 100); const tg = await p.evaluate(() => [D.on, D.tg]); await say(p, "all done here"); await release(p); await W(p, 200);
    const d1 = await views(p, b), hs = await p.evaluate(() => document.querySelector(".hb-st").innerText.replace(/\s+/g, " ").trim());
    ok("Z9 holding the voice shortcut while you drive dictates into the note, the block shows the words as they arrive, and they wait for ⏎ to hand back", tg[0] && tg[1] === "hb" && same(d1, "all done here", ["note", "block"]) && /⏎ to hand back/.test(hs) && d1.st === "pending", JSON.stringify([tg, d1, hs]));
    await p.locator("[data-handback]").click(); await W(p, 250);
    ok("Z9 Hand back sends them", (await askSt(p, [b]))[0].ans === "Handed back: all done here");
    await ctx.close(); }
  { const { ctx, page: p } = await open(); // a tab you took over with no ask keeps its own note
    const tab = await p.evaluate(() => Object.values(items).find((x) => x.kind === "page" && x.driving && LIVE(x) && items[x.parent]?.status === "working")?.id ?? null), chat = tab && (await p.evaluate((t) => items[t].parent, tab));
    if (tab) { await p.evaluate((t) => open(t), tab); await W(p, 250); }
    const tk = p.locator(`[data-takeover="${tab}"]`);
    if (tab && (await tk.count())) {
      await tk.click(); await W(p, 300); await p.evaluate(() => dropToast());
      await p.locator("[data-hb-note]").click(); await p.keyboard.type("no ask here"); await W(p, 400); await p.reload(); await W(p, 450);
      const r = await p.evaluate(() => ({ drive: S.drive?.tab, ask: S.drive?.ask, bar: document.querySelector("#main [data-hb-note]")?.value ?? null }));
      await p.locator("[data-handback]").click(); await W(p, 300);
      const m0 = (await youMsgs(p, chat)).pop(); await p.locator(".toast #undo").click(); await W(p, 300);
      const u = await p.evaluate(() => ({ drive: S.drive?.tab, bar: document.querySelector("#main [data-hb-note]")?.value ?? null })), m1 = (await youMsgs(p, chat)).pop();
      await p.locator("[data-handback]").click(); await W(p, 200); await T(p, 5200); await W(p, 100);
      const m = (await youMsgs(p, chat)).filter((x) => x === "plain:no ask here");
      ok("Z9 a tab taken over with no ask keeps its note across a reload; Hand back holds it while Undo is offered (final item 6), Undo returns the drive and the note with no message left behind, and handing back again sends it as one message when the Undo window closes", r.drive === tab && !r.ask && r.bar === "no ask here" && m0 !== "plain:no ask here" && m1 !== "plain:no ask here" && u.drive === tab && u.bar === "no ask here" && m.length === 1, JSON.stringify([r, m0, u, m1, m]));
    } else ok("Z9 a tab taken over with no ask keeps its note across a reload; Hand back holds it while Undo is offered (final item 6), Undo returns the drive and the note with no message left behind, and handing back again sends it as one message when the Undo window closes", false, "no agent-driven tab with a Take over pill");
    await ctx.close(); }
});

await step("Y2 Undo brings back the reply you had typed", async () => {
  for (const scheme of ["light", "dark"]) {
    const { ctx, page: p } = await open({ scheme }), sfx = scheme === "dark" ? "-dark" : "";
    await p.evaluate(() => open("t1")); await W(p, 200);
    const q = await raise(p, { chat: "t2", ...Q1 }); await W(p, 200);
    // the exact repro
    await openCard(p, q); await p.keyboard.type("my unique draft"); await p.locator("[data-ask-option]").nth(1).click(); await W(p, 250);
    const [sent] = await askSt(p, [q]);
    await p.locator(".toast #undo").click(); await W(p, 300);
    const cs = await cardState(p), [back] = await askSt(p, [q]);
    ok(`Y2 ${scheme}: repro, type “my unique draft”, click a suggested answer, click Undo: the question reopens with “my unique draft” in the reply`, sent.st === "answered" && sent.ans === "Ship to main" && back.st === "pending" && cs.card === q && cs.v === "my unique draft" && (await p.evaluate(() => document.activeElement?.hasAttribute("data-ask-reply"))), JSON.stringify([sent, cs]));
    await shot(p, `extra-ask-73-undo-restores-draft${sfx}.png`);
    // Ctrl+Z, and a pick from the transcript
    await p.locator("[data-ask-option]").first().click(); await W(p, 200); await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press("Control+z"); await W(p, 300);
    const z = await cardState(p);
    ok(`Y2 ${scheme}: the same with Ctrl+Z`, z.card === q && z.v === "my unique draft", JSON.stringify(z));
    await p.keyboard.press("Escape"); await W(p, 150); await p.evaluate(() => open("t2")); await W(p, 200);
    await p.locator(`#convo [data-askp="${q}"] [data-askin]`).first().click(); await W(p, 250); await p.locator(".toast #undo").click(); await W(p, 300);
    const inl = await cardState(p);
    ok(`Y2 ${scheme}: a draft put away with Later survives a pick made in the transcript and its Undo`, inl.card === q && inl.v === "my unique draft", JSON.stringify(inl));
    // typed and dictated replies still come back as sent
    await reply(p).fill("a typed reply"); await p.keyboard.press("Enter"); await W(p, 200); await p.locator(".toast #undo").click(); await W(p, 300);
    const ty = await cardState(p);
    await reply(p).fill(""); await hold(p); await W(p, 150); await say(p, "a spoken reply"); await release(p); await W(p, 150); await sendSpoken(p); await W(p, 200);
    const [sp] = await askSt(p, [q]); await p.locator(".toast #undo").click(); await W(p, 300);
    const di = await cardState(p);
    ok(`Y2 ${scheme}: Undo of a typed reply and of a dictated reply still restores the words that were sent`, ty.v === "a typed reply" && sp.st === "answered" && sp.ans === "a spoken reply" && di.card === q && di.v === "a spoken reply", JSON.stringify([ty, sp, di]));
    await reply(p).fill(""); await p.keyboard.press("Escape"); await W(p, 150);
    // Skip, Take over and Hand back
    const b = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
    await openCard(p, b); await p.keyboard.type("use the token instead"); await p.locator("[data-ask-skip]").click(); await W(p, 250); await p.locator(".toast #undo").click(); await W(p, 300);
    const sk = await cardState(p);
    await p.locator("[data-ask-takeover]").click(); await W(p, 300); const drv = await p.evaluate(() => S.drive?.ask); await p.locator(".toast #undo").click(); await W(p, 300);
    const tk = await cardState(p);
    await p.locator("[data-ask-takeover]").click(); await W(p, 300); const shown = await hbNote(p); await p.locator("[data-hb-note]").focus(); await p.keyboard.press(`${M}+End`); await p.keyboard.type(", signed in"); await p.locator("[data-handback]").click(); await W(p, 300);
    const [hs] = await askSt(p, [b]); await p.locator(".toast #undo").click(); await W(p, 300);
    const hb = await p.evaluate((b) => ({ st: asks[b].state, drive: S.drive?.ask, note: document.querySelector("[data-hb-note]")?.value, draft: asks[b].draft }), b);
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 200); await openCard(p, b);
    const hc = await cardState(p);
    ok(`Y2 ${scheme}: Skip then Undo, and Take over then Undo, both reopen the card with the reply you had typed`, sk.card === b && sk.v === "use the token instead" && drv === b && tk.card === b && tk.v === "use the token instead", JSON.stringify([sk, drv, tk]));
    ok(`Y2 ${scheme}: (adjusted in round 5) the reply typed before the takeover is the hand-back note; Hand back sends it with what you added, and Undo puts you back in the tab with that one text, which the card shows too`, shown === "use the token instead" && hs.st === "handed" && hs.ans === "Handed back: use the token instead, signed in" && hb.st === "pending" && hb.drive === b && hb.note === "use the token instead, signed in" && hb.draft === hb.note && hc.v === hb.note, JSON.stringify([shown, hs, hb, hc]));
    await ctx.close();
  }
});

await step("Y3 a paused tab opened from the sidebar", async () => {
  for (const reload of [false, true]) {
    const { ctx, page: p } = await open(), tag = reload ? "after a reload" : "no reload";
    const a1 = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "one" }), a2 = await raise(p, { chat: "t1", kind: "browser", tab: "p2", text: "two" }); await W(p, 200);
    for (const [id, n] of [[a1, "UNIQUE-p1"], [a2, "UNIQUE-p2"]]) { await takeOver(p, id); await p.locator("[data-hb-note]").click(); await p.keyboard.type(n); await W(p, 300); }
    if (reload) { await p.reload(); await W(p, 400); }
    await p.evaluate(() => { dropToast(); A.feat = null; renderDock(); });
    await p.locator('[data-row][data-id="p1"]').click(); await p.mouse.move(900, 300); await W(p, 300);
    const pz = await p.evaluate(() => { const e = document.querySelector('#main [data-tab="p1"] > .pz'); return { txt: e?.innerText.replace(/\s+/g, " ").trim(), btn: e?.querySelector("button")?.innerText, hb: !!document.querySelector('#main [data-tab="p1"] .hb'), row: document.querySelector('[data-row][data-id="p1"] .meta.needs')?.textContent, n: document.querySelectorAll("#main .pz").length, label: e?.querySelector("button")?.getAttribute("aria-label") }; });
    ok(`Y3 (${tag}) repro, two takeovers then the first tab's row: the tab shows a slim bar, Paused for you · note saved · Resume driving`, pz.txt === "Paused for you · note saved Resume driving" && pz.btn === "Resume driving" && !pz.hb && pz.row === "paused for you" && pz.n === 1 && /note for Claude is saved/.test(pz.label), JSON.stringify(pz));
    const bar = await rect(p, "#main .pz"), dk = await rect(p, "#akdock > *"), vp = p.viewportSize();
    ok(`Y3 (${tag}) the bar is on screen inside the tab and the asks chip does not sit on it`, !!bar && bar.x >= 256 && bar.r <= vp.width && bar.b <= vp.height && !hit(bar, dk), JSON.stringify([bar, dk]));
    if (!reload) { await shot(p, "extra-ask-74-paused-tab-bar.png"); await p.emulateMedia({ colorScheme: "dark" }); await W(p, 150); await shot(p, "extra-ask-74-paused-tab-bar-dark.png"); await p.emulateMedia({ colorScheme: "light" }); }
    await p.locator("[data-pz]").click(); await W(p, 300);
    const res = await p.evaluate(() => ({ drive: S.drive?.ask, tab: S.drive?.tab, note: document.querySelector("[data-hb-note]")?.value, pz: document.querySelectorAll("#main .pz").length, hb: !!document.querySelector('#main [data-tab="p1"] .hb'), other: document.querySelector('[data-row][data-id="p2"] .meta.needs')?.textContent }));
    ok(`Y3 (${tag}) Resume driving brings the hand-back bar back with the note; the other tab is paused for you again, its note kept`, res.drive === a1 && res.tab === "p1" && res.note === "UNIQUE-p1" && res.hb && res.pz === 0 && res.other === "paused for you" && (await p.evaluate((a2) => asks[a2].draft, a2)) === "UNIQUE-p2", JSON.stringify(res));
    await ctx.close();
  }
  { const { ctx, page: p } = await open();
    const a = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200); await p.evaluate(() => { A.feat = null; renderDock(); });
    await p.locator('[data-row][data-id="p1"]').click(); await p.mouse.move(900, 300); await W(p, 300);
    const t0 = await p.evaluate(() => document.querySelector("#main .pz")?.innerText.replace(/\s+/g, " ").trim());
    await p.evaluate(() => document.querySelector("#main").focus()); // the bar's button is reachable with Tab
    let reach = false; for (let n = 0; n < 40 && !reach; n++) { await p.keyboard.press("Tab"); reach = await p.evaluate(() => !!document.activeElement?.hasAttribute("data-pz")); }
    await shot(p, "extra-ask-75-paused-tab-bar-no-note.png");
    await p.keyboard.press("Enter"); await W(p, 300);
    const d = await p.evaluate(() => ({ drive: S.drive?.ask, hb: !!document.querySelector(".hb"), pz: document.querySelectorAll("#main .pz").length, toast: document.querySelector(".toast")?.innerText.replace(/\s+/g, " ") }));
    ok("Y3 with no note the bar reads Paused for you · Take over this tab, and it takes over with the usual Undo", t0 === "Paused for you Take over this tab" && reach && d.drive === a && d.hb && d.pz === 0 && /You're driving this tab .* Undo/.test(d.toast), JSON.stringify([t0, reach, d]));
    await p.locator(".toast #undo").click(); await W(p, 300); await p.keyboard.press("Escape"); await W(p, 150);
    await p.locator('[data-row][data-id="p1"]').click(); await W(p, 250);
    const again = await p.evaluate(() => document.querySelectorAll("#main .pz").length);
    await p.evaluate((a) => resolveAsk(asks[a], "skip"), a); await W(p, 250);
    ok("Y3 the bar is back after Undo of the takeover, and goes when the ask is settled", again === 1 && (await p.evaluate(() => document.querySelectorAll("#main .pz").length)) === 0, String(again));
    // an ask raised for the tab you are looking at
    await T(p, 5300); await p.evaluate(() => open("p2")); await W(p, 200);
    await raise(p, { chat: "t1", kind: "browser", tab: "p2", text: "The dev server asks for a login." }); await W(p, 250);
    ok("Y3 an ask that pauses the tab on screen brings the bar up at once, without a redraw of the page", (await p.evaluate(() => document.querySelector('#main [data-tab="p2"] > .pz')?.innerText.replace(/\s+/g, " ").trim())) === "Paused for you Take over this tab");
    await ctx.close(); }
  { const { ctx, page: p } = await open({ w: 390, h: 800 });
    await p.evaluate(() => { switchSpace(1); open("h5p"); A.feat = null; renderDock(); }); await W(p, 400);
    const bar = await rect(p, "#main .pz"), dk = await rect(p, "#akdock > *"), one = await p.evaluate(() => { const e = document.querySelector("#main .pz"); return e.getBoundingClientRect().height < 44; });
    ok("Y3 390px, the seeded paused tab: the bar is one row, on screen, clear of the chip", !!bar && bar.x >= 0 && bar.r <= 390 && bar.b <= 800 && one && !hit(bar, dk), JSON.stringify([bar, dk, one]));
    await shot(p, "extra-ask-76-paused-tab-bar-390.png");
    await ctx.close(); }
});

await step("Y4 Not sent stays until the reply is empty", async () => {
  const { ctx, page: p } = await open({ auto: "3s" });
  const q = await raise(p, { chat: "t2", ...Q1 }); await W(p, 200); await openCard(p, q);
  await hold(p); await W(p, 150); await say(p, "ship it"); await release(p); await W(p, 200);
  const cd = await cardState(p);
  await p.keyboard.type("x"); await W(p, 100); const h1 = await cardState(p);
  await p.keyboard.type(" now"); await W(p, 100); const h2 = await cardState(p);
  await T(p, 7000); const h3 = await cardState(p), [st] = await askSt(p, [q]);
  ok("Y4 auto-send on, repro: typing cancels the countdown and the line reads Not sent. ⏎ sends when you're ready., and keeps reading that while you type on; nothing goes by itself", cd.cd && !h1.cd && h1.hint === "Not sent. ⏎ sends when you're ready." && h2.hint === h1.hint && h3.hint === h1.hint && h2.v === "ship itx now" && st.st === "pending", JSON.stringify([cd.hint, h1.hint, h2, st.st]));
  await p.keyboard.press("Control+a"); await p.keyboard.press("Backspace"); await W(p, 100);
  const h4 = await cardState(p);
  ok("Y4 once the reply is empty the line goes back to the idle hint", h4.v === "" && h4.hint === IDLE(true), h4.hint);
  await hold(p); await W(p, 150); await say(p, "ship it"); await release(p); await W(p, 200); await p.locator("[data-cd-edit]").click(); await W(p, 100);
  const e1 = await cardState(p); await p.keyboard.press("Enter"); await W(p, 200);
  ok("Y4 Edit on the countdown line says the same, and ⏎ then sends", !e1.cd && e1.hint === "Not sent. ⏎ sends when you're ready." && (await askSt(p, [q]))[0].ans === "ship it", JSON.stringify(e1));
  await ctx.close();
});

await step("Y5 the Waits for ⏎ badge", async () => {
  const { ctx, page: p } = await open({ auto: "never" });
  const b = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }), c = await raise(p, { chat: "t1", kind: "question", confirm: true, text: "Deploy to production now?", options: ["Deploy now", "Not yet"] }); await W(p, 200);
  const badges = () => p.evaluate(([b, c]) => ({ inB: document.querySelector(`#convo [data-askp="${b}"] .ak-ok`)?.innerText || "", inC: document.querySelector(`#convo [data-askp="${c}"] .ak-ok`)?.innerText || "" }), [b, c]);
  const off = await badges(); await openCard(p, b); const offCard = await p.evaluate(() => document.querySelector("[data-ask] .ak-ok")?.innerText || ""); await p.keyboard.press("Escape"); await W(p, 150);
  ok("Y5 default mode (everything waits for ⏎): a browser ask carries no Waits for ⏎ badge, in the card or the transcript; an ask the agent marks confirm still reads Needs your OK", off.inB === "" && offCard === "" && off.inC === "Needs your OK", JSON.stringify([off, offCard]));
  await p.locator("#setbtn").click(); await W(p, 200); await p.locator('[data-autosend="3"]').click(); await W(p, 150);
  const on = await badges(); await p.keyboard.press("Escape"); await W(p, 150); await openCard(p, b); const onCard = await p.evaluate(() => document.querySelector("[data-ask] .ak-ok")?.innerText || ""); await p.keyboard.press("Escape"); await W(p, 150);
  ok("Y5 turning automatic sending on in Settings shows the badge at once in the transcript, and in the card", on.inB === "Waits for ⏎" && on.inC === "Needs your OK" && onCard === "Waits for ⏎", JSON.stringify([on, onCard]));
  await p.locator("#setbtn").click(); await W(p, 200); await p.locator('[data-autosend="0"]').click(); await W(p, 150);
  ok("Y5 and turning it off removes it again", (await badges()).inB === "");
  await ctx.close();
});

await step("Y6 Back to the tab when the tab is beside the chat", async () => {
  const { ctx, page: p } = await open();
  const a = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
  await takeOver(p, a); await p.locator("[data-hb-note]").click(); await p.keyboard.type("almost there");
  await p.locator('[data-row][data-id="t1"]').click(); await W(p, 300); await p.evaluate(() => { dropToast(); A.feat = null; renderDock(); });
  const b = await p.evaluate(() => ({ cur: S.cur, hist: S.hist.length, beside: !!document.querySelector('#main [data-tab="p1"] > .hb')?.offsetParent, btn: document.querySelector("#convo [data-askin]").innerText }));
  await openCard(p, a); await p.locator("[data-ask-takeover]").click(); await W(p, 200);
  const r = await p.evaluate(() => ({ cur: S.cur, hist: S.hist.length, foc: document.activeElement?.hasAttribute("data-hb-note"), note: document.querySelector("[data-hb-note]")?.value, nudge: document.querySelector(".hb").classList.contains("nudge"), toast: !!document.querySelector(".toast"), row: document.querySelector('[data-row][aria-current="page"]')?.dataset.id }));
  ok("Y6 the driven tab is already beside the chat: Back to the tab moves focus into that pane's hand-back bar (which flashes once), with the note; the chat stays the current row and nothing is added to Back history", b.cur === "t1" && b.beside && b.btn === "Back to the tab" && r.cur === "t1" && r.hist === b.hist && r.foc && r.note === "almost there" && r.nudge && !r.toast && r.row === "t1", JSON.stringify([b, r]));
  // from the card too
  await p.locator("#convo").click({ position: { x: 5, y: 5 } }); await openCard(p, a); await p.locator("[data-ask-takeover]").click(); await W(p, 200);
  const c = await p.evaluate(() => ({ cur: S.cur, foc: document.activeElement?.hasAttribute("data-hb-note"), card: A.open }));
  ok("Y6 the card's Back to the tab does the same", c.cur === "t1" && c.foc && c.card === null, JSON.stringify(c));
  // when the tab is not on screen it still takes you there
  await p.evaluate(() => open("t2")); await W(p, 200); await openCard(p, a); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
  const far = await p.evaluate(() => ({ cur: S.cur, foc: document.activeElement?.hasAttribute("data-hb-note"), note: document.querySelector("[data-hb-note]")?.value }));
  ok("Y6 from somewhere the tab is not on screen, Back to the tab still opens it, note intact", far.cur === "p1" && far.foc && far.note === "almost there", JSON.stringify(far));
  await p.setViewportSize({ width: 390, height: 800 }); await W(p, 300); await p.evaluate(() => open("t1")); await W(p, 300);
  await p.locator("#convo [data-askin]").first().click(); await W(p, 300);
  const nar = await p.evaluate(() => ({ cur: S.cur, hb: !!document.querySelector(".hb")?.offsetParent }));
  ok("Y6 390px, where the chat hides its tab: Back to the tab opens the tab", nar.cur === "p1" && nar.hb, JSON.stringify(nar));
  await ctx.close();
});

await step("Y7 the arrival chip while driving", async () => {
  const { ctx, page: p } = await open();
  const a = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
  const q0 = await raise(p, { chat: "t2", ...Q1 }); await W(p, 250);
  const free = (await p.locator(".akchip.big .akc-k").innerText()).replace(/\s+/g, " ");
  await takeOver(p, a); await p.locator("[data-hb-note]").click(); await p.keyboard.type("my note"); await p.evaluate(() => document.querySelector("#main").focus());
  await T(p, 12500); await p.evaluate(() => dropToast());
  const q = await raise(p, { chat: "t2", kind: "question", text: "Squash the commits?", options: ["Squash", "Keep"] }); await W(p, 300);
  const chip = await p.evaluate(() => ({ k: document.querySelector(".akchip.big .akc-k")?.innerText.replace(/\s+/g, " "), id: document.querySelector(".akchip.big")?.dataset.askid, live: document.querySelector("#asklive").textContent }));
  ok("Y7 not driving, the arrival chip offers Reply Ctrl+J and Talk hold Alt+Space; while you drive a tab it offers only Reply Ctrl+J, and the announcement leaves the voice key out too", free === "Reply Ctrl+J Talk hold Alt+Space" && chip.k === "Reply Ctrl+J" && chip.id === q && /Press Control\+J to answer\.$/.test(chip.live) && !/hold/.test(chip.live), JSON.stringify([free, chip]));
  await p.keyboard.press("Control+j"); await W(p, 250);
  const j = await p.evaluate(() => ({ card: A.open, foc: document.activeElement?.hasAttribute("data-ask-reply"), note: document.querySelector("[data-hb-note]")?.value, drive: S.drive?.ask }));
  ok("Y7 repro: with the arrival chip showing while you drive, Ctrl+J opens the arriving ask directly, focus in its reply; the hand-back note and the drive are untouched", j.card === q && j.foc && j.note === "my note" && j.drive === a, JSON.stringify(j));
  await p.keyboard.press("Escape"); await W(p, 200); await T(p, 12500); await p.evaluate(() => document.querySelector("#main").focus());
  const big = await p.locator(".akchip.big").count();
  await p.keyboard.press("Control+j"); await W(p, 200);
  const j2 = await p.evaluate(() => ({ card: A.open, foc: document.activeElement?.hasAttribute("data-hb-note") }));
  await p.keyboard.press("Control+j"); await W(p, 200);
  const j3 = await p.evaluate(() => A.open);
  ok("Y7 once the arrival chip has settled, Ctrl+J goes to the hand-back note first and to the next ask on the second press, as before", big === 0 && j2.card === null && j2.foc && !!j3, JSON.stringify([big, j2, j3]));
  await ctx.close();
});

await step("Y8 Settings: recording the voice shortcut", async () => {
  const { ctx, page: p } = await open();
  await p.locator("#setbtn").click(); await W(p, 200);
  const st = () => p.evaluate(() => ({ rec: REC, key: document.querySelector("#pttkey")?.innerText, btn: document.querySelector("[data-ptt-change]")?.innerText, pop: !!document.querySelector('[data-popover="settings"]'), foc: document.activeElement?.outerHTML.slice(0, 60) }));
  await p.locator("[data-ptt-change]").click(); await W(p, 150); const r0 = await st();
  await p.locator('[data-theme-set="dark"]').click(); await W(p, 150); const r1 = await st(), theme = await p.evaluate(() => document.documentElement.dataset.theme);
  await p.keyboard.press("Escape"); await W(p, 200); const r2 = await st();
  ok("Y8 repro: Change, then click another Settings control: the control works, recording stops (the key shows Alt+Space again), and Esc closes Settings", r0.rec === true && r0.key === "Press keys…" && theme === "dark" && r1.rec === false && r1.key === "Alt+Space" && r1.btn === "Change" && r1.pop && !r2.pop, JSON.stringify([r0, r1, r2]));
  await p.locator("#setbtn").click(); await W(p, 200);
  const out = [];
  for (const sel of ['[data-settle="7d"]', '[data-autosend="3"]', "[data-demovoice]", '[data-theme-set="light"]']) { await p.locator("[data-ptt-change]").click(); await W(p, 100); const was = (await st()).rec; await p.locator(sel).click(); await W(p, 120); out.push([sel, was, (await st()).rec]); }
  ok("Y8 every other Settings control stops the recording", out.every(([, was, now]) => was === true && now === false), JSON.stringify(out));
  await p.locator("[data-ptt-change]").click(); await W(p, 100); await p.keyboard.press("Control+Alt+KeyD"); await W(p, 150);
  const rec = await st();
  await p.locator("[data-ptt-change]").click(); await W(p, 100); await p.keyboard.press("Escape"); await W(p, 150); const esc1 = await st();
  ok("Y8 recording itself still works: a new shortcut is taken, and Esc while recording cancels the recording and keeps Settings open", rec.rec === false && rec.key === "Ctrl+Alt+D" && esc1.rec === false && esc1.pop && esc1.key === "Ctrl+Alt+D", JSON.stringify([rec, esc1]));
  await ctx.close();
});

await step("YN round-4 nits", async () => {
  { const { ctx, page: p } = await open({ auto: "3s" });
    const q = await raise(p, { chat: "t2", ...Q1 }); await W(p, 200); await openCard(p, q);
    await hold(p); await W(p, 150); await say(p, "ship it"); await release(p); await W(p, 200);
    const ln = await p.evaluate(() => { const h = document.querySelector("#ak-hint"), vis = [...h.childNodes].filter((n) => !(n.nodeType === 1 && n.classList.contains("sr"))).map((n) => n.textContent).join("").replace(/\s*·\s*/g, " · ").replace(/\s+/g, " ").trim(), c = h.querySelector("[data-cd-cancel]"); return { vis, sr: h.querySelector(".sr").textContent, cancel: c.getAttribute("aria-label"), keys: c.getAttribute("aria-keyshortcuts"), kbdHidden: c.querySelector("kbd").getAttribute("aria-hidden"), w: h.scrollWidth <= h.clientWidth + 1 }; });
    ok("YN the countdown line reads Sending in 3… · Edit · Cancel (esc): Esc is named once, on Cancel, and the screen-reader sentence says only that it is sending", ln.vis === "Sending in 3… · Edit · Cancel (esc)" && ln.sr === "Sending in 3 seconds." && ln.cancel === "Cancel and discard" && ln.keys === "Escape" && ln.kbdHidden === "true" && ln.w, JSON.stringify(ln));
    await shot(p, "extra-ask-77-countdown-line.png");
    await p.keyboard.press("Escape"); await W(p, 150);
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    await raise(p, { chat: "t2", ...Q1 }); await W(p, 200); await p.evaluate(() => { A.feat = null; renderDock(); }); await W(p, 100);
    const chip = (await p.locator("[data-akchip]").innerText()).replace(/\s+/g, " "), label = await p.locator("[data-akchip]").getAttribute("aria-label");
    await p.keyboard.press("Control+j"); await W(p, 200);
    const nav = await p.evaluate(() => { const s = document.querySelector("#ak-nav span:not(.ak-cnt)"); return { t: s.innerText, title: s.title }; });
    ok("YN the chip reads 2 here · 4 elsewhere (its label still says 6 asks need you), and the card's 1 of 6 has a tooltip saying it counts every Space", chip === "2 here · 4 elsewhere Ctrl+J" && /^6 asks need you, 4 elsewhere/.test(label) && nav.t === "1 of 6" && nav.title === "Ask 1 of 6, counting every Space", JSON.stringify([chip, label, nav]));
    await p.keyboard.press("Escape"); await p.evaluate(() => switchSpace(2, { focus: false })); await W(p, 250);
    ok("YN with nothing here the chip still reads N need you · elsewhere", /^6 need you · elsewhere/.test((await p.locator("[data-akchip]").innerText()).replace(/\s+/g, " ")));
    await ctx.close(); }
  { const { ctx, page: p } = await open({ scheme: "dark" });
    await p.evaluate(() => open("t4")); await W(p, 200); await p.keyboard.press("Control+j"); await W(p, 250);
    const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); const [r, g, b] = m; const a = m.length > 3 ? m[3] : 1; return { l: (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255, a }; };
    const css = await p.evaluate(() => { const f = (s) => { const e = document.querySelector(s), c = getComputedStyle(e); return { bg: c.backgroundColor, fg: c.color, sh: c.boxShadow }; }; return { pri: f("[data-ask] .ak-o.pri"), sec: f("[data-ask] .ak-o:not(.pri)"), card: getComputedStyle(document.querySelector("[data-ask]")).backgroundColor, inl: f("#convo .m-ask .btn:not(.sec)"), send: f("[data-ask] .ak-o.pri kbd") }; });
    const pri = lum(css.pri.bg), fg = lum(css.pri.fg);
    ok("YN dark: the first answer is a solid primary, as in light mode (final item 8, which reverses round 4's faint fill): an opaque light fill with dark text, unlike the outlined second answer, in the card and in the transcript", pri.a === 1 && pri.l > 0.7 && fg.l < 0.2 && lum(css.sec.bg).a === 0 && css.pri.bg !== css.sec.bg && lum(css.inl.bg).a === 1 && lum(css.inl.bg).l > 0.7 && lum(css.inl.fg).l < 0.2, JSON.stringify(css));
    await shot(p, "extra-ask-78-first-answer-dark.png");
    await p.keyboard.type("1"); await W(p, 100);
    ok("YN dark: the number-key highlight still marks the answer you are about to send", (await p.evaluate(() => { const c = getComputedStyle(document.querySelector("[data-ask] .ak-o.hl")); return c.outlineStyle + " " + c.outlineWidth; })) === "solid 2px");
    await ctx.close(); }
  { const { ctx, page: p } = await open();
    await p.locator("#setbtn").click(); await W(p, 200);
    const set = (await p.locator('[data-popover="settings"]').innerText()).replace(/\s+/g, " ");
    ok("YN Settings help text: An ask the agent marks as needing your OK (for example deploy, delete or pay), or anything in the browser, always waits for you to press ⏎.", set.includes("An ask the agent marks as needing your OK (for example deploy, delete or pay), or anything in the browser, always waits for you to press ⏎."), set.slice(-300));
    await ctx.close(); }
});

// round 4: every resolution and every composer message passes through these, so the fuzz can hold them to what the UI named at that moment
const hook = (p) => p.evaluate(() => {
  if (window.__hooked) return; window.__hooked = true; window.__viol = []; window.__before = {}; window.__org = null; window.__drafts = { ...S.drafts }; window.__cmpOK = new Set();
  // (r) an ask's text changes only by typing, dictating or undoing in one of its views (its card reply, its block reply, its hand-back note)
  window.__texts = Object.fromEntries(Object.values(asks).filter((a) => a.state === "pending").map((a) => [a.id, a.draft || ""])); window.__askOK = new Set();
  document.addEventListener("input", (e) => { if (e.target.matches?.(".ak-rp, [data-hb-note]") && e.target.dataset.hk) window.__askOK.add(e.target.dataset.hk); }, true);
  // where the event being handled comes from: an ask's own UI (its card, its block, or the hand-back bar of the tab you drive for it), or the composer. It is known only while that event is being handled
  const mark = (e) => { const t = e.target, c = t.closest?.("[data-ask]"), b = t.closest?.("[data-askp]"); window.__org = { ask: c ? c.dataset.askid : b ? b.dataset.askp : t.closest?.(".hb") ? S.drive?.ask || "hb" : null, cmp: !!t.closest?.("#cmp") }; clearTimeout(window.__orgT); window.__orgT = setTimeout(() => (window.__org = null), 0); };
  for (const ev of ["keydown", "click", "submit"]) window.addEventListener(ev, mark, true);
  // (E) the composer's text changes only by typing in it, by its own undo, or by sending it
  document.addEventListener("input", (e) => { if (e.target.matches?.("[data-composer]") && (e.isTrusted || (e.edit && document.activeElement === e.target))) window.__cmpOK.add(e.target.dataset.for); }, true);
  const snap = () => JSON.stringify([Object.values(asks).map((a) => [a.id, a.state, a.answer, ...(a.state === "pending" ? [a.draft] : [])]), S.drive]); // an answered ask's kept draft and note go when it becomes final; that is not a change to the ask
  const rA = window.resolveAsk, sd = window.send, dd = window.dropDrive, sc = window.submitComposer;
  window.submitComposer = function () { const ta = document.querySelector("#main [data-composer]"); if (ta) window.__cmpOK.add(ta.dataset.for); return sc.apply(this, arguments); };
  window.resolveAsk = function (a, how, text = "", o = {}) {
    const was = a && a.state === "pending" ? { draft: a.draft || "", how, picked: !!o.picked, text, via: o.via || "" } : null, org = window.__org;
    const r = rA.apply(this, arguments);
    if (r && was) {
      window.__before[a.id] = was;
      if (was.via !== "auto") { // (B) an answer is recorded only against the ask whose own UI it was sent from
        if (!org || org.cmp) window.__viol.push(`(B) ${a.id} was ${how === "answer" ? "answered" : how} from ${org?.cmp ? "the composer" : "outside any ask's own UI"}`);
        else if (org.ask !== a.id) window.__viol.push(`(B) ${a.id} was ${how === "answer" ? "answered" : how} from the UI of ${org.ask}`);
      }
      if (a.final || S.undoAsk !== a.id || !document.querySelector(".toast #undo")) window.__viol.push(`(w) the ${how} on ${a.id} was not undoable when it was made`);
      // (G) resolving an ask never drops text that was typed for it: a browser ask's text goes with the reply, the Skip or the Hand back; a question's is sent, or kept for Undo when a suggested answer was picked instead
      const d = was.draft.trim(); if (d && !a.answer.includes(d) && (a.kind === "browser" || a.was !== was.draft)) window.__viol.push(`(G) resolving ${a.id} (${how}) dropped the text typed for it: “${d}” is not in “${a.answer}”`);
    }
    return r;
  };
  window.send = function (t, text) { // (A) a plain message never changes any ask's state, answer, draft or note, and never changes the drive
    const b = snap(), r = sd.apply(this, arguments), a2 = snap();
    if (arguments.length > 2 && arguments[2]) window.__viol.push("(A) a message was sent as an answer");
    if (a2 !== b) window.__viol.push(`(A) a plain message changed an ask or the drive: ${b} → ${a2}`);
    return r;
  };
  window.dropDrive = function () { if (S.drive && window.__org?.cmp) window.__viol.push(`(F) something in the composer ended your control of ${S.drive.tab}`); return dd.apply(this, arguments); };
});
// after a step: whatever the hooks caught; (v) every resolution that has been undone since left the reply draft that was there before it (the sent words, for a typed or dictated reply); (E) composer drafts
const hooked = (p) => p.evaluate(() => {
  const out = window.__viol ? window.__viol.splice(0) : [];
  for (const id in window.__before || {}) {
    const a = asks[id], w = window.__before[id];
    if (!a || a.final) { delete window.__before[id]; continue; }
    if (a.state !== "pending") continue;
    const want = w.how === "answer" && !w.picked ? w.text : w.draft;
    if ((a.draft || "") !== want) out.push(`(v) Undo of ${w.picked ? "a picked answer" : w.how}${w.via ? " (" + w.via + ")" : ""} on ${id} left the reply “${a.draft}”; before it was “${want}”`);
    delete window.__before[id];
  }
  if (window.__texts) {
    for (const a of Object.values(asks)) if (a.state === "pending" && a.id in window.__texts && window.__texts[a.id] !== (a.draft || "") && !window.__askOK.has(a.id)) out.push(`(r) the text of ${a.id} changed from “${window.__texts[a.id]}” to “${a.draft || ""}” with nothing typed, said or undone in its card, its block or its hand-back note`);
    window.__texts = Object.fromEntries(Object.values(asks).filter((a) => a.state === "pending").map((a) => [a.id, a.draft || ""])); window.__askOK.clear();
  }
  if (window.__drafts) {
    for (const c of new Set([...Object.keys(window.__drafts), ...Object.keys(S.drafts)])) if ((window.__drafts[c] || "") !== (S.drafts[c] || "") && !window.__cmpOK.has(c)) out.push(`(E) the composer text of ${c} changed from “${window.__drafts[c] || ""}” to “${S.drafts[c] || ""}” with no typing in it, no undo of its own and no send`);
    window.__drafts = { ...S.drafts }; window.__cmpOK.clear();
  }
  return out;
});
// type into the composer on screen and press Enter: always a plain message. No ask changes state, answer, draft or note, and the drive is as it was
const cmpSend = async (p, text, i, fails, tag) => {
  const ta = p.locator("#main [data-composer]"); if (!(await ta.count()) || !(await ta.isVisible())) return null;
  await ta.fill(text);
  const snap = `(() => { const chat = document.querySelector("#main [data-composer]")?.dataset.for; return { chat, asks: JSON.stringify(Object.values(asks).map((a) => [a.id, a.state, a.answer, ...(a.state === "pending" ? [a.draft] : [])])), drive: JSON.stringify(S.drive), n: chat ? items[chat].msgs.length : 0, last: chat ? items[chat].msgs.filter((m) => m[0] === "you").pop() || null : null, pend: Object.values(asks).filter((a) => a.chat === chat && a.state === "pending").length, undo: S.undoAsk, line: document.querySelector("#main #plain")?.textContent || "" }; })()`;
  const b = await p.evaluate(snap);
  await ta.press("Enter"); await W(p, 80);
  const a = await p.evaluate(snap);
  if (a.asks !== b.asks) fails.push(`${i} (A) ${tag}: a composer message changed an ask: ${b.asks} → ${a.asks}`);
  if (a.drive !== b.drive) fails.push(`${i} (A) ${tag}: a composer message changed the drive: ${b.drive} → ${a.drive}`);
  if (a.undo !== b.undo && a.undo) fails.push(`${i} (A) ${tag}: a composer message put up an answer's Undo for ${a.undo}`);
  if (a.chat === b.chat && !(a.n > b.n && a.last && a.last[1] === text && a.last[2] !== "qa")) fails.push(`${i} (A) ${tag}: the plain message “${text}” did not land in the chat as an ordinary message: ${JSON.stringify(a.last)}`);
  if (b.pend && !/^Plain message · /.test(b.line)) fails.push(`${i} ${tag}: ${b.chat} has ${b.pend} open asks and the composer did not say Plain message (“${b.line}”)`);
  return { chat: b.chat, pend: b.pend };
};
// ---- final polish (after the council passed V3C5): one or more checks per item 1–13 ----
const NOTSENT_RE = /^\s*Not sent\. ⏎ sends when you're ready\.\s*$/;
const cdSt = (p) => p.evaluate(() => [CD.on, CD.ask]);
const dSt = (p) => p.evaluate(() => ({ on: D.on, tg: D.tg, rec: !!D.rec }));
const row = (p, id) => p.locator(`[data-row][data-id="${id}"]`);
const ptt = async (p, words) => { await hold(p); await W(p, 80); await say(p, words); await release(p); await W(p, 150); };

await step("FV1 leaving during the countdown says Not sent when you come back", async () => {
  for (const scheme of ["light", "dark"]) {
    const { ctx, page: p } = await open({ scheme }), sfx = scheme === "dark" ? "-dark" : ""; await setAuto(p, true);
    await p.evaluate(() => open("t1")); await W(p, 200);
    const a = await raise(p, { chat: "t1", kind: "question", text: "Tag it v0.3.1?" }); await W(p, 200);
    await brp(p, a).click(); await ptt(p, "ship it");
    const c0 = await cdSt(p);
    await row(p, "phn").click(); await W(p, 250); // a web page
    const c1 = await cdSt(p); await T(p, 6400);
    const [s1] = await askSt(p, [a]);
    await row(p, "t1").click(); await W(p, 250);
    const b1 = await bst(p, a);
    ok(`FV1 ${scheme}: a block's countdown stops when you leave the chat, nothing is sent, and back in the chat that ask says "Not sent. ⏎ sends when you're ready." with the words still there`, c0[0] && c0[1] === a && !c1[0] && s1.st === "pending" && s1.draft === "ship it" && b1.v === "ship it" && NOTSENT_RE.test(b1.hint), JSON.stringify([c0, c1, s1, b1.hint]));
    await shot(p, `extra-final-01-not-sent-after-leaving${sfx}.png`);
    await brp(p, a).click(); await p.keyboard.press(`${M}+End`); await p.keyboard.type(" today"); await W(p, 100);
    const b2 = await bst(p, a);
    await p.keyboard.press(`${M}+a`); await p.keyboard.press("Backspace"); await W(p, 100);
    const b3 = await bst(p, a); await p.keyboard.type("ok"); await W(p, 100);
    const b4 = await bst(p, a); await p.keyboard.press("Enter"); await W(p, 200);
    ok(`FV1 ${scheme}: Not sent stays while those words are there, goes once the reply is emptied, and ⏎ sends what you then type`, b2.v === "ship it today" && NOTSENT_RE.test(b2.hint) && b3.v === "" && !/Not sent/.test(b3.hint) && !/Not sent/.test(b4.hint) && (await askSt(p, [a]))[0].ans === "ok", JSON.stringify([b2.hint, b3.hint, b4.hint]));
    await p.evaluate(() => dropToast()); await row(p, "phn").click(); await W(p, 200);
    // the card: Later, the next ask, and Open chat, each during its countdown
    const c = await raise(p, { chat: "t2", kind: "question", text: "Squash the commits?" }); await W(p, 150);
    await p.evaluate((id) => cardOpen(id), c); await W(p, 150); await ptt(p, "yes squash");
    const k0 = await cardState(p);
    await p.locator("[data-ask-later]").click(); await W(p, 200);
    const k1 = await cdSt(p); await T(p, 6400);
    await p.evaluate((id) => cardOpen(id), c); await W(p, 150);
    const k2 = await cardState(p), [sc] = await askSt(p, [c]);
    ok(`FV1 ${scheme}: Later during a card's countdown sends nothing, and the card says Not sent when you open it again`, k0.cd && /Sending in/.test(k0.hint) && !k1[0] && sc.st === "pending" && k2.card === c && k2.v === "yes squash" && NOTSENT_RE.test(k2.hint), JSON.stringify([k0.hint, k1, sc, k2.hint]));
    if (scheme === "light") await shot(p, "extra-final-01b-not-sent-card.png");
    await ptt(p, "please");
    const k3 = await cardState(p);
    await p.keyboard.press(`${M}+j`); await W(p, 200);
    const k4 = [await cdSt(p), (await cardState(p)).card]; await T(p, 6400);
    await p.evaluate((id) => cardOpen(id), c); await W(p, 150);
    const k5 = await cardState(p);
    ok(`FV1 ${scheme}: talking again starts a fresh countdown (no Not sent), and going to the next ask during it leaves the reply unsent and says so on the way back`, k3.cd && /Sending in/.test(k3.hint) && k3.v === "yes squash please" && !k4[0][0] && k4[1] !== c && (await askSt(p, [c]))[0].st === "pending" && k5.v === "yes squash please" && NOTSENT_RE.test(k5.hint), JSON.stringify([k3.hint, k4, k5.hint]));
    await ptt(p, "now"); const k6 = await cdSt(p);
    await p.keyboard.press(`${M}+Enter`); await W(p, 300);
    const o = await bst(p, c), f = await focusIn(p), k7 = await cdSt(p); await T(p, 6400);
    const [so] = await askSt(p, [c]);
    await p.keyboard.press("Enter"); await W(p, 200);
    const [sd] = await askSt(p, [c]);
    await p.locator(".toast #undo").click(); await W(p, 250);
    const u = await cardState(p);
    ok(`FV1 ${scheme}: Open chat during the countdown lands in the ask's block with the words, unsent and saying so; ⏎ there sends them, and after Undo the line no longer says Not sent`, k6[0] && !k7[0] && f === "block:" + c && o.v === "yes squash please now" && NOTSENT_RE.test(o.hint) && so.st === "pending" && sd.st === "answered" && sd.ans === "yes squash please now" && u.card === c && u.v === "yes squash please now" && !/Not sent/.test(u.hint), JSON.stringify([k6, k7, f, o.hint, so, sd, u]));
    await ctx.close();
  }
});

await step("FV2 the transcript follows new messages only when you were at its end", async () => {
  const { ctx, page: p } = await open({ h: 560 });
  await p.evaluate(() => open("t2")); await W(p, 200);
  const sc = () => p.evaluate(() => { const c = document.querySelector("#convo"); return { top: Math.round(c.scrollTop), gap: Math.round(c.scrollHeight - c.scrollTop - c.clientHeight), n: c.querySelectorAll(".in > *").length, over: c.scrollHeight - c.clientHeight }; });
  const sendC = async (t) => { await cmp(p).click(); await p.keyboard.type(t); await p.keyboard.press("Enter"); await W(p, 120); };
  for (let i = 0; i < 4 && (await sc()).over < 300; i++) { await sendC("fill " + i); await W(p, 3900); }
  const s0 = await sc();
  await sendC("second"); const s1 = await sc();
  await p.evaluate(() => { document.querySelector("#convo").scrollTop = 0; }); await W(p, 3900); // the agent's reply, its steps and its result arrive while you read the top
  const s2 = await sc();
  ok("FV2 scrolled up to read, the agent's messages arrive below and the transcript stays where you are", s0.over >= 300 && s1.gap <= 2 && s2.n >= s1.n + 2 && s2.top <= 2 && s2.gap > 100, JSON.stringify([s0, s1, s2]));
  await p.evaluate(() => { const c = document.querySelector("#convo"); c.scrollTop = c.scrollHeight; }); await W(p, 100);
  await sendC("third"); await W(p, 3900);
  const s3 = await sc();
  ok("FV2 at the end of the transcript, new messages still keep you at the end", s3.n >= s2.n + 3 && s3.gap <= 2, JSON.stringify(s3));
  await p.evaluate(() => { document.querySelector("#convo").scrollTop = 0; }); await W(p, 100);
  await cmp(p).focus(); await p.keyboard.type("fourth"); await p.keyboard.press("Enter"); await W(p, 150);
  const s4 = await sc();
  await p.evaluate(() => { document.querySelector("#convo").scrollTop = 0; }); await W(p, 100);
  const a = await raise(p, { chat: "t2", kind: "question", text: "Keep going?", options: ["Yes", "No"] }); await W(p, 250);
  const s5 = await sc();
  await p.evaluate((id) => document.querySelector(`#convo [data-askp="${id}"] [data-askin]`).click(), a); await W(p, 200);
  const s6 = await sc();
  ok("FV2 your own message, and your own answer, always show: the transcript goes to the end even from the top; an ask arriving while you read the top does not move it", s4.gap <= 2 && s5.top <= 2 && s6.gap <= 2, JSON.stringify([s4, s5, s6]));
  await ctx.close();
});

await step("FV3 a block that is rebuilt gives focus and the caret back", async () => {
  const { ctx, page: p } = await open();
  await p.evaluate(() => open("t1")); await W(p, 200);
  const a = await raise(p, { chat: "t1", kind: "question", text: "Which branch?" }), b = await raise(p, { chat: "t1", kind: "question", text: "Squash?", options: ["Squash", "Keep"] }); await W(p, 200);
  await brp(p, a).click(); await p.keyboard.type("hello world");
  await p.evaluate(() => { const e = document.activeElement; e.setSelectionRange(5, 5); window.__old = e; });
  const flip = () => p.evaluate(() => { S.autoSend = S.autoSend ? 0 : 3; syncBlocks(items.t1); }); // what Settings does when "after you let go" changes: the blocks are brought up to date
  await flip(); await W(p, 100);
  const r = await p.evaluate(() => { const e = document.activeElement; return { rebuilt: e !== window.__old && !document.contains(window.__old), s: [e.selectionStart, e.selectionEnd], v: e.value }; }), f = await focusIn(p);
  await p.keyboard.type("X");
  ok("FV3 the block you are typing in is rebuilt (the setting it shows changed): focus is in the new block's reply, the caret is where it was, and typing carries on there, not in the composer", r.rebuilt && f === "block:" + a && r.s.join() === "5,5" && r.v === "hello world" && (await bst(p, a)).v === "helloX world" && (await cmpV(p)) === "", JSON.stringify([r, f]));
  await p.locator(`#convo [data-askp="${b}"] .ak-mic`).focus(); await flip(); await W(p, 100);
  ok("FV3 focus on another part of a rebuilt block (its mic) lands in that block's reply, not the composer", (await focusIn(p)) === "block:" + b, await focusIn(p));
  await brp(p, a).click(); await p.locator("#setbtn").click(); await W(p, 250);
  await p.locator(`[data-autosend="${(await p.evaluate(() => S.autoSend)) ? 0 : 3}"]`).click(); await W(p, 150); await p.keyboard.press("Escape"); await W(p, 200);
  const g = await p.evaluate(() => document.activeElement.id);
  ok("FV3 changing it in Settings itself: the reply keeps its words, and closing Settings returns focus to the Settings button, never to the composer", g === "setbtn" && (await bst(p, a)).v === "helloX world", g);
  await ctx.close();
});

await step("FV4 nothing listens or counts down once its field is off the page", async () => {
  { const { ctx, page: p } = await open({ sr: true });
    await p.evaluate(() => open("t1")); await W(p, 200);
    const a = await raise(p, { chat: "t1", kind: "question", text: "Which branch?" }); await W(p, 200);
    const out = [];
    for (const [name, go] of [["a web page", () => row(p, "phn").click()], ["another chat", () => row(p, "t3").click()], ["another Space", () => p.keyboard.press(`${M}+2`)]]) {
      await p.evaluate(() => open("t1")); await W(p, 200);
      await p.locator(`#convo [data-askp="${a}"] .ak-mic`).click(); await W(p, 120); await say(p, "word");
      await p.evaluate(() => { window.__stops = 0; const r = D.rec, s = r.stop.bind(r); r.stop = () => { window.__stops++; s(); }; });
      const d0 = await dSt(p); await go(); await W(p, 300);
      const d1 = await dSt(p), gone = !(await p.evaluate((id) => !!document.querySelector(`#convo [data-askp="${id}"]`)?.offsetParent, a));
      out.push({ name, d0, d1, gone, stops: await p.evaluate(() => window.__stops) });
    }
    await p.evaluate(() => open("t1")); await W(p, 200);
    const b1 = await bst(p, a);
    ok("FV4 the mic is on in a block and you go to a web page, another chat or another Space: recognition is stopped each time, and back in the chat the mic is off and the words are still in the reply", out.every((o) => o.d0.on && o.d0.tg === a && o.gone && !o.d1.on && !o.d1.rec && o.stops === 1) && b1.pressed === "false" && b1.v === "word word word", JSON.stringify([out, b1.v]));
    // the hand-back note's mic
    const br = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 150);
    await p.evaluate((id) => cardOpen(id), br); await W(p, 150); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
    await p.locator("[data-hb-mic]").click(); await W(p, 120); await say(p, "all done");
    const h0 = await dSt(p); await row(p, "phn").click(); await W(p, 300);
    const h1 = await dSt(p), dr = await p.evaluate(() => [S.drive?.tab, asks[S.drive?.ask]?.draft]);
    ok("FV4 the same for the hand-back note's mic: leaving the tab you drive stops it, and you are still driving with the note kept", h0.on && h0.tg === "hb" && !h1.on && !h1.rec && dr[0] === "p1" && dr[1] === "all done", JSON.stringify([h0, h1, dr]));
    await ctx.close(); }
  { const { ctx, page: p } = await open(); await setAuto(p, true);
    await p.evaluate(() => open("t1")); await W(p, 200);
    const a = await raise(p, { chat: "t1", kind: "question", text: "Tag it v0.3.1?" }); await W(p, 200);
    await brp(p, a).click(); await ptt(p, "ship it");
    const c0 = await cdSt(p); await p.locator("[data-space]").nth(1).click(); await W(p, 300);
    const c1 = await cdSt(p), sp = await p.evaluate(() => S.sp); await T(p, 6400);
    const [s1] = await askSt(p, [a]);
    await p.locator("[data-space]").nth(0).click(); await W(p, 300); await p.evaluate(() => open("t1")); await W(p, 200);
    const b1 = await bst(p, a);
    ok("FV4 a block's countdown stops the moment you switch Space (it does not run on unseen); nothing is sent, and back in the chat the ask says Not sent", c0[0] && sp === 1 && !c1[0] && s1.st === "pending" && b1.v === "ship it" && NOTSENT_RE.test(b1.hint), JSON.stringify([c0, c1, sp, s1, b1.hint]));
    // still holding the voice shortcut when the view changes: letting go starts no countdown out of sight
    await brp(p, a).click(); await hold(p); await W(p, 80); await say(p, "today");
    await p.evaluate(() => open("phn")); await W(p, 200); await release(p); await W(p, 200);
    const c2 = await cdSt(p), d2 = await dSt(p); await T(p, 6400);
    const [s2] = await askSt(p, [a]);
    ok("FV4 the view changes while you hold the voice shortcut: letting go starts no countdown you cannot see, and the words wait in the ask's reply", !c2[0] && !d2.on && s2.st === "pending" && s2.draft === "ship it today", JSON.stringify([c2, d2, s2]));
    await ctx.close(); }
  { const { ctx, page: p } = await open({ w: 390, h: 800 }); await setAuto(p, true);
    await p.evaluate(() => open("t1")); await W(p, 250);
    const a = await raise(p, { chat: "t1", kind: "question", text: "Tag it v0.3.1?" }); await W(p, 250);
    await brp(p, a).click(); await ptt(p, "ship it");
    const c0 = await cdSt(p); await p.locator(".tabchip").click(); await W(p, 300);
    const c1 = await cdSt(p), hid = !(await vis(p, `#convo [data-askp="${a}"]`)); await T(p, 6400);
    await p.locator("[data-backthread]").click(); await W(p, 300);
    const b1 = await bst(p, a), [s1] = await askSt(p, [a]);
    ok("FV4 390px: showing the chat's tab hides the chat, so a block's countdown stops there too; back on the chat the ask is unsent and says so", c0[0] && hid && !c1[0] && s1.st === "pending" && b1.v === "ship it" && NOTSENT_RE.test(b1.hint), JSON.stringify([c0, hid, c1, s1, b1.hint]));
    await ctx.close(); }
});

await step("FV5 a countdown belongs to its own ask", async () => {
  const { ctx, page: p } = await open(); await setAuto(p, true);
  await p.evaluate(() => open("t1")); await W(p, 200);
  const a = await raise(p, { chat: "t1", kind: "question", text: "Tag it v0.3.1?" }), b = await raise(p, { chat: "t1", kind: "question", text: "Which branch?" }); await W(p, 200);
  await brp(p, a).click(); await p.keyboard.type("before"); await ptt(p, "ship it");
  const c0 = await cdSt(p);
  await brp(p, b).click(); await p.keyboard.type("x"); await W(p, 100);
  const c1 = await cdSt(p), a1 = await bst(p, a), b1 = await bst(p, b);
  ok("FV5 ask A is counting down and you type in ask B's block: A's countdown carries on, and B's line does not say Not sent", c0[0] && c0[1] === a && c1[0] && c1[1] === a && /^Sending in/.test(a1.hint) && b1.v === "x" && !/Not sent/.test(b1.hint), JSON.stringify([c0, c1, a1.hint, b1.hint]));
  await p.keyboard.press("Escape"); await W(p, 100);
  const c2 = await cdSt(p), a2 = await bst(p, a), b2 = await bst(p, b);
  ok("FV5 Esc in ask B's block leaves A's countdown and A's words alone", c2[0] && c2[1] === a && a2.v === "before ship it" && b2.v === "x" && /^Sending in/.test(a2.hint), JSON.stringify([c2, a2.v, a2.hint]));
  await T(p, 3300);
  const [sa, sb] = await askSt(p, [a, b]);
  ok("FV5 A then sends itself with its own words; B is still open with yours, and focus has not left B's reply", sa.st === "answered" && sa.ans === "before ship it" && sa.via === "auto" && sb.st === "pending" && sb.draft === "x" && (await focusIn(p)) === "block:" + b, JSON.stringify([sa, sb, await focusIn(p)]));
  await p.evaluate(() => dropToast());
  const c = await raise(p, { chat: "t1", kind: "question", text: "Squash?" }); await W(p, 200);
  await brp(p, c).click(); await p.keyboard.type("kept"); await ptt(p, "yes");
  await p.locator(`#convo [data-askp="${b}"] .ak-mic`).focus(); await p.keyboard.press("Escape"); await W(p, 100);
  const c3 = await cdSt(p);
  const lab = await p.locator(`#convo [data-askp="${c}"] [data-cd-cancel]`).innerText();
  await p.locator(`#convo [data-askp="${c}"] [data-cd-cancel]`).focus(); await p.keyboard.press("Escape"); await W(p, 150);
  const c4 = await cdSt(p), k = await bst(p, c); await T(p, 6400);
  ok("FV5 Esc with focus on the counting block's own Cancel (esc) button cancels that countdown: what was just said goes, what was there stays, nothing is sent. Esc on a button of another block does not", c3[0] && c3[1] === c && /Cancel\s*\(esc\)/.test(lab) && !c4[0] && k.v === "kept" && /^Discarded\. Nothing was sent\.$/.test(k.hint) && k.foc && (await askSt(p, [c]))[0].st === "pending", JSON.stringify([c3, lab, c4, k.v, k.hint]));
  await ctx.close();
});

await step("FV6 Hand back with no ask holds its note until the Undo window closes", async () => {
  const { ctx, page: p } = await open();
  const take = async (note) => { await p.evaluate(() => { items.t1.status = "working"; items.p2.driving = true; open("p2"); }); await W(p, 250); await p.locator('.drive [data-takeover="p2"]').click(); await W(p, 300); await p.evaluate(() => dropToast()); if (note) { await p.locator("[data-hb-note]").click(); await p.keyboard.type(note); } };
  const mine = async () => (await youMsgs(p, "t1")).filter((m) => /note$/.test(m));
  await take("first note"); const noAsk = await p.evaluate(() => S.drive && !S.drive.ask);
  await p.locator("[data-handback]").click(); await W(p, 300);
  const m1 = await mine(), t1 = await toastSt(p);
  await p.locator(".toast #undo").click(); await W(p, 300);
  const u = await p.evaluate(() => ({ drive: S.drive?.tab, bar: document.querySelector("#main [data-hb-note]")?.value ?? null })), m2 = await mine();
  ok("FV6 after a manual takeover (no ask), Hand back with a note shows Undo and sends nothing yet; Undo returns you to driving with the note, and no message is left in the chat", noAsk && !m1.length && /^Handed back to Claude/.test(t1.txt) && t1.undo && u.drive === "p2" && u.bar === "first note" && !m2.length, JSON.stringify([m1, t1, u, m2]));
  await p.locator("[data-hb-note]").press("Enter"); await W(p, 200); const m3 = await mine(); await T(p, 5200); await W(p, 100);
  const m4 = await mine(), gone = !(await vis(p, ".toast")); await W(p, 1300);
  const said = await p.evaluate(() => items.t1.msgs.at(-1)[0]);
  ok("FV6 left alone, the note goes to the agent as one plain message when the Undo window closes, and the agent answers it", !m3.length && m4.join() === "plain:first note" && gone && said === "agent", JSON.stringify([m3, m4, gone, said]));
  await take("second note"); await p.locator("[data-handback]").click(); await W(p, 200);
  const q = await raise(p, { chat: "t2", kind: "question", text: "Squash?", options: ["Squash", "Keep"] }); await W(p, 150);
  await p.evaluate((id) => cardOpen(id), q); await W(p, 150); await p.locator("[data-ask-option]").first().click(); await W(p, 250);
  const m5 = await mine(), t5 = await toastSt(p);
  ok("FV6 another toast takes its place: the note goes then, once, and the new toast says the earlier hand-back is final", m5.join() === "plain:first note,plain:second note" && /Earlier hand-back is final/.test(t5.txt), JSON.stringify([m5, t5]));
  await p.evaluate(() => dropToast()); await take("third note"); await p.locator("[data-handback]").click(); await W(p, 150);
  await p.reload(); await W(p, 500);
  const m6 = await mine();
  ok("FV6 a reload inside the window: the note went to the agent before the page left, once", m6.join() === "plain:first note,plain:second note,plain:third note", JSON.stringify(m6));
  await take("fourth note"); await p.locator("[data-handback]").click(); await W(p, 150);
  await take("fifth note"); const m7 = await mine(); await p.locator("[data-handback]").click(); await W(p, 150); await p.reload(); await W(p, 500);
  const m8 = await mine();
  ok("FV6 hand back, take over again and hand back again inside the window: the first note goes when you take over again, and the second is still safe across a reload", m7.length === 4 && m7[3] === "plain:fourth note" && m8.length === 5 && m8[4] === "plain:fifth note", JSON.stringify([m7, m8]));
  await take(""); const n0 = (await youMsgs(p, "t1")).length; await p.locator("[data-handback]").click(); await W(p, 200); await T(p, 5200);
  ok("FV6 Hand back with no note sends no message", (await youMsgs(p, "t1")).length === n0 && !(await p.evaluate(() => !!S.drive)));
  await ctx.close();
});

await step("FV7 the arrival chip's Talk hint follows focus anywhere", async () => {
  const { ctx, page: p } = await open();
  await p.evaluate(() => open("t1")); await W(p, 200);
  const a = await raise(p, { chat: "t1", kind: "question", text: "Which branch?" }); await W(p, 200);
  await p.evaluate(() => { A.feat = null; renderDock(); }); await brp(p, a).click();
  const b = await raise(p, { chat: "t2", kind: "question", text: "Squash the commits?" }); await W(p, 200);
  const talk = () => p.evaluate(() => { const c = document.querySelector(".akchip.big"); return c ? /Talk/.test(c.querySelector(".akc-k").textContent) : null; });
  const t0 = await talk(), f0 = await focusIn(p);
  await p.keyboard.press(`${M}+l`); await W(p, 100);
  const t1 = await talk(), f1 = await focusIn(p);
  await brp(p, a).click(); await W(p, 100); const t2 = await talk();
  await row(p, "t3").focus(); await W(p, 100);
  const t3 = await talk(), f3 = await p.evaluate(() => document.activeElement.dataset.id);
  await brp(p, a).click(); await W(p, 100); const t4 = await talk();
  await p.evaluate(() => document.activeElement.blur()); await W(p, 100);
  const t5 = await talk(), f5 = await p.evaluate(() => document.activeElement === document.body);
  ok("FV7 with focus in an ask's block the arrival chip offers no Talk (the shortcut would go to that block). Talk comes back when focus moves to the field, goes when it returns to the block, comes back on a sidebar row, and again when focus goes nowhere; focus itself is never moved", t0 === false && f0 === "block:" + a && t1 === true && f1 === "field" && t2 === false && t3 === true && f3 === "t3" && t4 === false && t5 === true && f5, JSON.stringify([t0, f0, t1, f1, t2, t3, f3, t4, t5, f5]));
  await p.keyboard.press(`${M}+l`); await hold(p); await W(p, 120);
  const o = await p.evaluate(() => A.open); await p.keyboard.press("Escape"); await release(p); await W(p, 150);
  ok("FV7 and with Talk showing, holding the shortcut does open the arriving ask", o === b, String(o));
  await ctx.close();
});

await step("FV8 dark: the first suggested answer is a solid primary", async () => {
  const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number), f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return { l: 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]), a: m.length > 3 ? m[3] : 1 }; };
  const cr = (x, y) => (Math.max(x.l, y.l) + 0.05) / (Math.min(x.l, y.l) + 0.05);
  const seen = {};
  for (const scheme of ["light", "dark"]) {
    const { ctx, page: p } = await open({ scheme }), sfx = scheme === "dark" ? "-dark" : "";
    await p.evaluate(() => open("t4")); await W(p, 200); await p.keyboard.press(`${M}+j`); await W(p, 250);
    const css = await p.evaluate(() => { const f = (s) => { const c = getComputedStyle(document.querySelector(s)); return { bg: c.backgroundColor, fg: c.color }; }; return { pri: f("[data-ask] .ak-o.pri"), sec: f("[data-ask] .ak-o:not(.pri)"), kbd: f("[data-ask] .ak-o.pri kbd"), card: f("[data-ask]"), inl: f("#convo .m-ask .btn:not(.sec)"), inl2: f("#convo .m-ask .btn.sec"), paper: getComputedStyle(document.querySelector("#main")).backgroundColor }; });
    const pri = lum(css.pri.bg), inl = lum(css.inl.bg);
    seen[scheme] = { card: cr(pri, lum(css.card.bg)), text: cr(pri, lum(css.pri.fg)), kbd: cr(pri, lum(css.kbd.fg)), inl: cr(inl, lum(css.paper)), inlText: cr(inl, lum(css.inl.fg)) };
    ok(`FV8 ${scheme}: in the card and in the transcript the first answer is a solid fill (opaque, ≥7:1 against the surface it sits on, its label and number ≥7:1 on it) and the second is an outline with no fill`, pri.a === 1 && inl.a === 1 && Object.values(seen[scheme]).every((x) => x >= 7) && lum(css.sec.bg).a === 0 && lum(css.inl2.bg).a === 0, JSON.stringify([css, seen[scheme]]));
    await shot(p, `extra-final-08-first-answer${sfx}.png`);
    await ctx.close();
  }
  ok("FV8 dark is as far apart as light: the fill stands off its surface by at least 10:1 in both", seen.light.card >= 10 && seen.dark.card >= 10 && seen.light.inl >= 10 && seen.dark.inl >= 10, JSON.stringify(seen));
});

await step("FV9 narrow: the small chip when the arriving ask's block is already on screen", async () => {
  const dockSt = (p) => p.evaluate(() => { const c = document.querySelector("#akdock .akchip"); return c ? { big: c.classList.contains("big"), id: c.dataset.askid || null, txt: c.innerText.replace(/\s+/g, " ").trim(), cnt: document.querySelector("#akdock [data-ask-count]")?.textContent.trim() || "" } : null; });
  const seen = (p, id) => p.evaluate((id) => { const b = document.querySelector(`#convo [data-askp="${id}"]`), c = document.querySelector("#convo"), d = document.querySelector("#akdock > *"); if (!b || !b.offsetParent) return null; const r = b.getBoundingClientRect(), v = c.getBoundingClientRect(), k = d.getBoundingClientRect(); return { in: r.top >= v.top && r.bottom <= v.bottom, clear: r.bottom <= k.top }; }, id);
  for (const [w, scheme] of [[390, "light"], [390, "dark"], [480, "light"], [720, "light"]]) {
    const { ctx, page: p } = await open({ w, h: 800, scheme }), sfx = scheme === "dark" ? "-dark" : "";
    await p.evaluate(() => open("t1")); await W(p, 250);
    const ae = await mark(p);
    const a = await raise(p, { chat: "t1", kind: "question", text: "Which branch should the fix go to?", options: ["main", "release"] }); await W(p, 300);
    const d1 = await dockSt(p), s1 = await seen(p, a), n = await real(p), feat = await p.evaluate(() => A.feat), still = await p.evaluate(() => document.activeElement === window.__ae);
    ok(`FV9 ${w}px ${scheme}: an ask arrives for the chat on screen and its block is in view: the chip is the small one, clear of the block, it carries the count, and focus did not move`, d1 && !d1.big && s1 && s1.in && s1.clear && d1.cnt === `${n} here` && feat === a && still, JSON.stringify([d1, s1, n, feat, still]));
    if (w === 390) await shot(p, `extra-final-09-narrow-390-small-chip${sfx}.png`);
    await p.evaluate(() => open("phn")); await W(p, 250);
    const d2 = await dockSt(p);
    await p.evaluate(() => open("p1")); await W(p, 250); // the chat's own tab: at this width the chat is not on screen
    const d3 = await dockSt(p);
    ok(`FV9 ${w}px ${scheme}: leave the chat while the ask is still new (a web page, or the chat's own tab) and the arrival chip is the big one again, for that ask`, d2?.big && d2.id === a && d3?.big && d3.id === a, JSON.stringify([d2, d3]));
    const b = await raise(p, { chat: "t2", kind: "question", text: "Squash the commits?" }); await W(p, 250);
    await p.evaluate(() => open("t1")); await W(p, 250);
    const d4 = await dockSt(p);
    ok(`FV9 ${w}px ${scheme}: an ask for another chat still arrives as the big chip`, d4?.big && d4.id === b, JSON.stringify(d4));
    await ctx.close();
  }
  { const { ctx, page: p } = await open({ w: 390, h: 520 });
    await p.evaluate(() => open("t1")); await W(p, 250);
    await raise(p, { chat: "t1", kind: "question", text: "First?" }); await W(p, 200);
    await p.evaluate(() => { A.feat = null; renderDock(); document.querySelector("#convo").scrollTop = 0; }); await W(p, 150);
    const a = await raise(p, { chat: "t1", kind: "question", text: "Second, while you read the top?" }); await W(p, 300);
    const d = await dockSt(p), s = await seen(p, a);
    ok("FV9 390px, scrolled up so the new block is out of sight: the big chip, as before", d?.big && d.id === a && s && !s.in, JSON.stringify([d, s]));
    await ctx.close(); }
  { const { ctx, page: p } = await open({ w: 1440 });
    await p.evaluate(() => open("t1")); await W(p, 250);
    const a = await raise(p, { chat: "t1", kind: "question", text: "Which branch?" }); await W(p, 300);
    const d = await dockSt(p);
    ok("FV9 at full width nothing changes: the big arrival chip, even with the block in view", d?.big && d.id === a, JSON.stringify(d));
    await ctx.close(); }
});

await step("FV10 the send button's name while you drive", async () => {
  const { ctx, page: p } = await open();
  await p.evaluate(() => open("t1")); await W(p, 200);
  const a = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
  const lab = (sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return e && !e.hidden && e.getClientRects().length ? e.getAttribute("aria-label") : null; }, sel);
  const B = `#convo [data-askp="${a}"] .ak-send`;
  await brp(p, a).click(); await p.keyboard.type("try the backup code"); await W(p, 100);
  const l0 = await lab(B);
  await bbtn(p, a, "takeover").click(); await W(p, 300); await p.evaluate(() => dropToast());
  await p.locator("[data-hb-note]").click(); await p.keyboard.press(`${M}+End`); await p.keyboard.type(" first"); await W(p, 100);
  const l1 = await p.locator(B).getAttribute("aria-label");
  await p.evaluate((id) => cardOpen(id), a); await W(p, 200); await p.keyboard.type("!"); await W(p, 100);
  const l2 = await lab("[data-ask-send]");
  await p.locator("[data-ask-send]").click(); await W(p, 300);
  const [s] = await askSt(p, [a]);
  ok("FV10 before you take over, the reply's send button is named Send reply; while you drive that tab it is named Hand back to Claude, in the block and in the card, after typing too, and pressing it hands back with the note", l0 === "Send reply" && l1 === "Hand back to Claude" && l2 === "Hand back to Claude" && s.st === "handed" && s.ans === "Handed back: try the backup code first!", JSON.stringify([l0, l1, l2, s]));
  await ctx.close();
  { const { ctx, page: p } = await open(); await setAuto(p, true);
    await p.evaluate(() => open("t1")); await W(p, 200);
    const q = await raise(p, { chat: "t1", kind: "question", text: "Tag it?" }); await W(p, 200);
    await brp(p, q).click(); await ptt(p, "yes");
    const l3 = await p.evaluate((id) => document.querySelector(`#convo [data-askp="${id}"] .ak-send`).getAttribute("aria-label"), q);
    await p.locator(`#convo [data-askp="${q}"] [data-cd-edit]`).click(); await W(p, 100);
    const l4 = await p.evaluate((id) => document.querySelector(`#convo [data-askp="${id}"] .ak-send`).getAttribute("aria-label"), q);
    ok("FV10 an ordinary reply's button is still Send now during the countdown and Send reply after it", l3 === "Send now" && l4 === "Send reply", JSON.stringify([l3, l4]));
    await ctx.close(); }
});

await step("FV11 the Skip toast carries the note", async () => {
  for (const w of [1440, 390]) {
    const { ctx, page: p } = await open({ w, h: 800 });
    await p.evaluate(() => open("t1")); await W(p, 200);
    const a = await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." }); await W(p, 200);
    await p.evaluate((id) => cardOpen(id), a); await W(p, 200); await p.keyboard.type("use the other account for this one, please");
    await p.locator("[data-ask-skip]").click(); await W(p, 300);
    const t = await toastSt(p), r = await rect(p, ".toast"), [s] = await askSt(p, [a]), hid = await p.evaluate(() => { const e = document.querySelector(".toast .tt"); return e.scrollWidth - e.clientWidth; });
    ok(`FV11 ${w}px: Skip with a note typed: the toast reads Skipped · Claude carries on · “use the other account for thi…” (30 characters of the note) with Undo, inside the window, and the full note went along`, /^Skipped · Claude carries on · “use the other account for thi…” Undo/.test(t.txt) && t.undo && r.x >= 0 && r.r <= w && s.ans === "Skip this step: use the other account for this one, please", JSON.stringify([t, r, s.ans, { hiddenPx: hid }]));
    if (w === 390) await shot(p, "extra-final-11-skip-toast-390.png");
    await p.locator(".toast #undo").click(); await W(p, 300);
    await p.locator("[data-ask-reply]").fill(""); await p.locator("[data-ask-skip]").click(); await W(p, 300);
    const t2 = await toastSt(p);
    ok(`FV11 ${w}px: with no note it reads as before`, /^Skipped · Claude carries on without it Undo/.test(t2.txt), t2.txt);
    await ctx.close();
  }
});

// the spread of brightness in a strip of the page: near 0 for bare paper, large where text crosses it
const spread = async (p, clip) => {
  const b64 = (await p.screenshot({ clip })).toString("base64"), q = await p.context().newPage();
  const out = await q.evaluate(async (b64) => { const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d"); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { const l = Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]); lo = Math.min(lo, l); hi = Math.max(hi, l); } return hi - lo; }, b64);
  await q.close(); return out;
};
await step("FV12 the transcript fades out under the header", async () => {
  for (const scheme of ["light", "dark"]) {
    const { ctx, page: p } = await open({ w: 390, h: 800, scheme }), sfx = scheme === "dark" ? "-dark" : "";
    await p.evaluate(() => open("t1")); await W(p, 250);
    await raise(p, { chat: "t1", kind: "question", text: "Deploy release notes?", options: ["Deploy now", "Wait"] }); await raise(p, { chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants 2FA code." }); await W(p, 300);
    await p.evaluate(() => { A.feat = null; renderDock(); }); await W(p, 100);
    const rest = await p.evaluate(() => { const c = document.querySelector("#convo"); c.scrollTop = 0; const m = c.querySelector("[data-msg]").getBoundingClientRect(), v = c.getBoundingClientRect(); return { gap: Math.round(m.top - v.top), mask: getComputedStyle(c).maskImage || getComputedStyle(c).webkitMaskImage }; });
    // scroll until a line of the first message is cut by the top edge
    const v = await p.evaluate(() => { const c = document.querySelector("#convo"), m = c.querySelector("[data-msg]"); c.scrollTop += m.getBoundingClientRect().top - c.getBoundingClientRect().top + 19; // past its padding, into the words
      const r = c.getBoundingClientRect(); return { x: Math.round(r.left) + 24, y: Math.round(r.top), w: Math.round(r.width) - 60, cut: Math.round(m.getBoundingClientRect().top - r.top), top: Math.round(c.scrollTop) }; });
    await W(p, 150);
    const edge = await spread(p, { x: v.x, y: v.y, width: v.w, height: 1 }), below = await spread(p, { x: v.x, y: v.y + 20, width: v.w, height: 12 });
    await shot(p, `extra-final-12-top-fade${sfx}.png`);
    await p.evaluate(() => { const c = document.querySelector("#convo"); c.style.maskImage = c.style.webkitMaskImage = "none"; }); await W(p, 150);
    const bare = await spread(p, { x: v.x, y: v.y, width: v.w, height: 1 });
    ok(`FV12 ${scheme}: with a line of text cut by the top of the transcript, the row of pixels at that edge is bare paper (no text peeks through), 20px lower the text is at full strength, and without the fade the same row shows the cut line`, /linear-gradient/.test(rest.mask) && rest.gap >= 16 && v.cut < 0 && v.top > 0 && edge <= 14 && below >= 60 && bare >= 60, JSON.stringify([rest, v, { edge, below, bare }]));
    await ctx.close();
  }
});

await step("FV13 small window, card open: that ask's block is one compact line", async () => {
  const blk = (p, id) => p.evaluate((id) => { const b = document.querySelector(`#convo [data-askp="${id}"]`), on = (e) => !!e && e.getClientRects().length > 0, q = b.querySelector(".m-q"), n = b.querySelector(".m-incard"), r = b.getBoundingClientRect(), nr = n.getBoundingClientRect(), qr = q.getBoundingClientRect();
    return { h: Math.round(r.height), incard: b.classList.contains("incard"), small: on(b.querySelector("small")), cut: q.scrollWidth > q.clientWidth, ell: getComputedStyle(q).textOverflow, sameLine: Math.abs((qr.top + qr.bottom) / 2 - (nr.top + nr.bottom) / 2) <= 3, note: on(n) ? n.textContent : "", noteIn: nr.left >= r.left && nr.right <= r.right && nr.left >= qr.right, rp: on(b.querySelector(".ak-rp")), btns: [...b.querySelectorAll("button")].filter(on).length, text: b.innerText.replace(/\s+/g, " ").trim() }; }, id);
  const Q = "Which branch should the fix go to, main or the release branch we cut on Friday?";
  for (const [w, scheme] of [[390, "light"], [390, "dark"], [480, "light"]]) {
    const { ctx, page: p } = await open({ w, h: 800, scheme }), sfx = scheme === "dark" ? "-dark" : "";
    await p.evaluate(() => open("t1")); await W(p, 250);
    const a = await raise(p, { chat: "t1", kind: "question", text: Q, options: ["main", "release"] }), o = await raise(p, { chat: "t1", kind: "question", text: "Squash?" }); await W(p, 250);
    const b0 = await blk(p, a);
    await p.evaluate((id) => cardOpen(id), a); await W(p, 300);
    const b1 = await blk(p, a), o1 = await blk(p, o), card = await cardText(p);
    ok(`FV13 ${w}px ${scheme}: with the card open for an ask, its block in the transcript is one line: the question cut with an ellipsis, then "Answer in the card below"; no heading, buttons or reply. The card has the whole question, and the other ask's block is untouched`, b1.incard && b1.h <= 44 && b0.h >= 150 && !b1.small && b1.cut && b1.ell === "ellipsis" && b1.sameLine && b1.note === "Answer in the card below" && b1.noteIn && !b1.rp && !b1.btns && card.includes(Q) && !o1.incard && o1.small && o1.rp, JSON.stringify([b0.h, b1, o1.h]));
    await shot(p, `extra-final-13-compact-block-${w}${sfx}.png`);
    await p.keyboard.press("Escape"); await W(p, 250);
    const b2 = await blk(p, a);
    ok(`FV13 ${w}px ${scheme}: put the card away and the block is whole again, with the full question, its answers and its reply`, !b2.incard && b2.small && b2.rp && b2.btns >= 3 && b2.h === b0.h && b2.text.includes(Q), JSON.stringify(b2));
    await ctx.close();
  }
  { const { ctx, page: p } = await open({ w: 720, h: 800 });
    await p.evaluate(() => open("t1")); await W(p, 250);
    const a = await raise(p, { chat: "t1", kind: "question", text: Q, options: ["main", "release"] }); await W(p, 250);
    await p.evaluate((id) => cardOpen(id), a); await W(p, 300);
    const b = await blk(p, a);
    ok("FV13 above 480px the block keeps its heading and the whole question while the card is open, as before", b.incard && b.small && !b.cut && b.note === "Answer in the card below" && b.text.includes(Q), JSON.stringify(b));
    await ctx.close(); }
});

await step("FUZZ", async () => {
  const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ACTS = ["raise", "raise", "raise", "raiseBrowser", "raiseBrowser", "answer", "answer", "option", "later", "ptt", "ptt", "pttCancel", "undo", "undo", "takeover", "takeover", "handback", "handback", "skip", "cycle", "mic", "inline", "composer",
    "driveRound", "driveRound", "reload", "reload", "raiseConfirm", "raiseConfirm", "pttSilent", "pttSilent", "pttConfirm", "pttConfirm", "digit", "digit", "pttDemo", "editDict", "toggleCol", "toggleCol", "pttPlain", "pttPlain", "split", "pin", "nest", "unnest", "close", "close", "reopen", "settle", "restore", "space", "space", "moveSpace", "clear", "sweepUndo", "wait", "takeover2", "takeover2", "zComposer", "zComposer", "burst", "burst",
    "multi", "multi", "pickDraft", "pickDraft", "pickDraft", "pausedTab", "pausedTab", // round 4
    "openChat", "openChat", "openChat", "blockAnswer", "blockAnswer", "blockAnswer", "blockAnswer", "zField", "zField", "zField", "driveComposer", "driveComposer", "driveComposer", "composerAsk", "composerAsk", "composerAsk"]; // round 5
  const STEPS = +process.env.FUZZ_STEPS || 70, counts = {};
  for (const seed of (process.env.FUZZ_SEEDS ? process.env.FUZZ_SEEDS.split(",").map(Number) : [7, 19, 31, 43, 57])) {
    if (!myPart()) continue;
    const { ctx, page: p } = await open(); const rnd = mulberry(seed), pick = (a) => a[Math.floor(rnd() * a.length)];
    const e0 = allErrors.length, fails = [], log = [];
    // everything the fuzz itself types, says or could pick; a sent reply must be made of these and nothing else
    const mine = new Set(["Yes", "No", "Later", "Deploy", "Not yet", ...(await p.evaluate(() => Object.values(asks).flatMap((a) => a.options)))]), note = (t) => (mine.add(t), t), demoSeen = new Set();
    const base = new Set(await p.evaluate(() => Object.values(items).filter((t) => t.kind === "chat").flatMap((t) => t.msgs.filter((m) => m[0] === "you").map((m) => m[1]))));
    const autoOn = await p.evaluate(() => !!S.autoSend);
    const sess = () => p.evaluate(() => JSON.stringify({ pend: Object.values(asks).filter((a) => a.state === "pending").map((a) => [a.id, a.chat, a.draft]), all: Object.values(asks).map((a) => [a.id, a.state, a.answer]), steps: Object.values(items).filter((x) => x.showSteps).map((x) => x.id).sort(), live: Object.values(items).filter((x) => LIVE(x)).map((x) => [x.id, x.section, x.space, x.parent]).sort(), cur: S.cur, sp: S.sp, off: clockOff, drive: S.drive, drafts: S.drafts }));
    for (let i = 0; i < STEPS && !fails.length; i++) {
      const st = await p.evaluate(() => { const sp = space().id, live = Object.values(items).filter((x) => LIVE(x) && !x.blank), here = live.filter((x) => x.section === "fav" || x.space === sp); return { chats: Object.values(items).filter((x) => x.kind === "chat").map((x) => x.id), liveChats: live.filter((x) => x.kind === "chat").map((x) => x.id), hereIds: here.map((x) => x.id), today: here.filter((x) => x.section === "today").map((x) => x.id), nested: here.filter((x) => x.parent).map((x) => x.id), settled: Object.values(items).filter((x) => x.section === "settled").map((x) => x.id), pages: live.filter((x) => x.kind === "page").map((x) => x.id), pend: Object.values(asks).filter((a) => a.state === "pending" && LIVE(items[a.chat])).map((a) => a.id), browser: Object.values(asks).filter((a) => a.state === "pending" && a.kind === "browser" && LIVE(items[a.chat])).map((a) => a.id), card: A.open, drive: !!S.drive, hb: !!document.querySelector(".hb"), sp: S.sp, nsp: SPACES.length }; });
      const act = pick(ACTS); let arg = "";
      await hook(p); // again after every reload
      try {
        if (act === "raise") { arg = pick(rnd() < 0.8 ? st.liveChats : st.chats); await raise(p, { chat: arg, kind: "question", text: `Question ${seed}-${i}?`, options: ["Yes", "No", "Later"].slice(0, 1 + Math.floor(rnd() * 3)) }); }
        else if (act === "raiseBrowser") { arg = pick(st.liveChats); const tab = rnd() < 0.7 && st.pages.length ? pick(st.pages) : undefined; arg += ">" + tab; await raise(p, { chat: arg.split(">")[0], kind: "browser", tab, text: `Sign in ${seed}-${i}` }); }
        else if (act === "answer" && st.pend.length) { await p.keyboard.press(`${M}+j`); await W(p, 60); if (await vis(p, "[data-ask-reply]")) { await reply(p).fill(note(`typed ${seed}-${i}`)); await p.keyboard.press("Enter"); } }
        else if (act === "option" && st.pend.length) { await p.keyboard.press(`${M}+j`); await W(p, 60); const o = p.locator("[data-ask-option]"); if (await o.count()) await o.nth(Math.floor(rnd() * (await o.count()))).click(); }
        else if (act === "later" && st.pend.length) { await p.keyboard.press(`${M}+j`); await W(p, 60); if (rnd() < 0.5) await p.keyboard.press("Escape"); else if (await vis(p, "[data-ask-later]")) await p.locator("[data-ask-later]").click(); }
        else if (act === "ptt") { await hold(p); await W(p, 60); await say(p, note(`spoken ${seed}-${i}`)); await release(p); arg = pick(["send", "go on", "go on"]); if (arg === "send") await T(p, 3200); }
        else if (act === "pttCancel") { await hold(p); await W(p, 60); await say(p, note(`discard ${seed}-${i}`)); note(`discard ${seed}-${i}x`); await release(p); await W(p, 80); arg = pick(["esc", "key", "edit"]); if (arg === "esc") await p.keyboard.press("Escape"); else if (arg === "key") await p.keyboard.type("x"); else if (await vis(p, "[data-cd-edit]")) await p.locator("[data-cd-edit]").first().click(); }
        else if (act === "undo") { const u = p.locator(".toast #undo"), how = pick(["toast", "key", "keyInBox"]); arg = how;
          if (how === "toast") { if (await u.count()) await u.click(); else { await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(`${M}+z`); } }
          else { // Ctrl+Z, half the time from whatever text box has focus: if it undoes a reply it must leave that box's text alone
            if (how === "key") await p.evaluate(() => document.activeElement?.blur());
            const b = await p.evaluate(() => { window.__z = document.activeElement; return { v: window.__z?.value ?? null, open: Object.values(asks).filter((a) => a.state !== "pending" && !a.final).map((a) => a.id) }; });
            await p.keyboard.press(`${M}+z`); await W(p, 80);
            const a2 = await p.evaluate((ids) => ({ v: window.__z && document.contains(window.__z) ? window.__z.value ?? null : "gone", back: ids.filter((id) => asks[id].state === "pending") }), b.open);
            if (a2.back.length && a2.v !== "gone" && a2.v !== b.v) fails.push(`${i} (s) Ctrl+Z undid the reply to ${a2.back} and also changed the text box: “${b.v}” → “${a2.v}”`);
          } }
        else if (act === "takeover" && st.browser.length) { arg = pick(st.browser); await p.evaluate((id) => { cardOpen(id); }, arg); await W(p, 60); if (await vis(p, "[data-ask-takeover]")) { if (rnd() < 0.5 && !(await p.evaluate((id) => S.drive?.ask === id, arg))) { await reply(p).fill(""); await p.keyboard.press("1"); await p.keyboard.press("Enter"); } else await p.locator("[data-ask-takeover]").click(); } }
        else if (act === "handback" && st.drive) { if (!st.hb) await p.evaluate(() => open(S.drive.tab)); await W(p, 60); arg = pick(["click", "enter", "ptt"]); if (arg === "click") await p.locator("[data-handback]").click(); else if (arg === "enter") { await p.locator("[data-hb-note]").fill(note(`note ${seed}-${i}`)); await p.keyboard.press("Enter"); } else { await hold(p); await W(p, 60); await say(p, note(`note ${seed}-${i}`)); await release(p); await T(p, 6300); if (!(await p.evaluate(() => !!S.drive))) fails.push(`${i} (l) a dictated hand-back note handed the tab back by itself`); } }
        else if (act === "driveRound" && st.browser.length) { arg = pick(st.browser); await p.evaluate((id) => { cardOpen(id); }, arg); await W(p, 60); if (await vis(p, "[data-ask-takeover]")) { const mineAlready = await p.evaluate((id) => S.drive?.ask === id, arg); await p.locator("[data-ask-takeover]").click(); await W(p, 120); const how = pick(mineAlready ? ["click", "ptt"] : ["click", "ptt", "undo"]); /* Take over on a tab you already drive just goes back to it: nothing new to undo */ arg += ":" + how; if (how === "undo") { if (await p.locator(".toast #undo").count()) await p.locator(".toast #undo").click(); else fails.push(`${i} take over showed no Undo toast`); } else if (await vis(p, "[data-handback]")) { if (how === "click") await p.locator("[data-handback]").click(); else { await hold(p); await W(p, 60); await say(p, note(`done ${seed}-${i}`)); await release(p); await T(p, 6300); if (!(await vis(p, "[data-handback]"))) fails.push(`${i} (l) a dictated hand-back note handed the tab back by itself`); else await p.keyboard.press("Enter"); } } } }
        else if (act === "split" && st.hereIds.length > 1) { const a = pick(st.hereIds), b = pick(st.hereIds); arg = a + "|" + b; await p.evaluate(([a, b]) => { open(a); splitWith(b); }, [a, b]); }
        else if (act === "skip" && st.browser.length) { arg = pick(st.browser); await p.evaluate((id) => { cardOpen(id); }, arg); await W(p, 60); if (await vis(p, "[data-ask-skip]")) await p.locator("[data-ask-skip]").click(); }
        else if (act === "cycle") { const n = 1 + Math.floor(rnd() * 4); arg = String(n); for (let k = 0; k < n; k++) { await p.keyboard.press(`${M}+j`); await W(p, 40); } }
        else if (act === "mic" && st.pend.length) { await p.keyboard.press(`${M}+j`); await W(p, 60); if (await vis(p, "[data-ask-mic]")) { await p.locator("[data-ask-mic]").click(); await say(p, note(`mic ${seed}-${i}`)); if (rnd() < 0.6) await p.locator("[data-ask-mic]").click(); if (rnd() < 0.5) await p.keyboard.press("Enter"); } }
        else if (act === "inline" && st.pend.length) { arg = pick(st.pend); await p.evaluate((id) => open(asks[id].chat), arg); await W(p, 60); const b = p.locator("#convo [data-askp]:not(.incard) [data-askin]"); if (await b.count()) await b.nth(Math.floor(rnd() * (await b.count()))).click(); } // not the ask an open card has: its block only points at the card
        else if (act === "composer" && st.liveChats.length) { arg = pick(st.liveChats); await p.evaluate((id) => open(id), arg); const r = await cmpSend(p, note(`composer ${seed}-${i}`), i, fails, "composer"); if (r) arg += `:plain, ${r.pend} asks open`; }
        // ---- round 5 ----
        else if (act === "composerAsk") { // a composer message in a chat that has open asks: a plain message, and every ask stays as it was
          const cs = await p.evaluate(() => [...new Set(Object.values(asks).filter((a) => askOK(a)).map((a) => a.chat))]);
          if (!cs.length) { log.push(`${i}:${act}(skip)`); continue; }
          arg = pick(cs); await p.evaluate((id) => open(id), arg); await W(p, 60);
          const n = 1 + Math.floor(rnd() * 2); let r = null;
          for (let k = 0; k < n; k++) r = await cmpSend(p, note(`plain ${seed}-${i}-${k}`), i, fails, "composer in a chat with asks");
          if (r) arg += `×${n}:${r.pend} asks open`;
        }
        else if (act === "multi" && st.liveChats.length) { // several asks in one chat
          arg = pick(st.liveChats); const n = 2 + Math.floor(rnd() * 2);
          for (let k = 0; k < n; k++) await raise(p, rnd() < 0.3 ? { chat: arg, kind: "browser", tab: st.pages.length ? pick(st.pages) : undefined, text: `Multi sign-in ${seed}-${i}-${k}` } : { chat: arg, kind: "question", text: `Multi ${seed}-${i}-${k}?`, options: ["Yes", "No", "Later"].slice(0, Math.floor(rnd() * 4)) });
          arg += "×" + n;
        }
        else if (act === "blockAnswer" && st.pend.length) { // answer from the ask's own block in its chat: that ask and no other, with Undo back to its card
          const id = pick(st.pend); arg = id; await p.evaluate((id) => { if (A.open) askLater(); open(asks[id].chat); }, id); await W(p, 80);
          const rp = brp(p, id), B = `#convo [data-askp="${id}"]`;
          if (!(await rp.count()) || !(await rp.isVisible())) { log.push(`${i}:${act}(skip)`); continue; }
          const kind = await p.evaluate((id) => ({ br: asks[id].kind === "browser", opts: asks[id].options, mine: S.drive?.ask === id }), id);
          const how = pick(["enter", "enter", "send", "mic", "ptt", ...(kind.opts.length ? ["digit", "button"] : []), ...(kind.br && !kind.mine ? ["skip"] : [])]); arg += ":" + how;
          const others = () => p.evaluate((id) => JSON.stringify(Object.values(asks).filter((a) => a.id !== id).map((a) => [a.id, a.state, a.answer, ...(a.state === "pending" ? [a.draft] : [])])), id);
          const o0 = await others(), c0 = await p.evaluate(() => JSON.stringify(S.drafts));
          let want = null, state = "answered", words = "";
          if (how === "enter" || how === "send") { want = words = note(`blk ${seed}-${i}`); await rp.fill(want); if (how === "enter") await p.keyboard.press("Enter"); else await p.locator(`${B} .ak-send`).click(); }
          else if (how === "mic") { await rp.fill(""); await p.locator(`${B} .ak-mic`).click(); want = words = note(`blk mic ${seed}-${i}`); await say(p, want); await p.locator(`${B} .ak-mic`).click(); await T(p, 6400); if ((await p.evaluate((id) => asks[id].state, id)) !== "pending") fails.push(`${i} the block's mic sent ${id} by itself`); await rp.press("Enter"); }
          else if (how === "ptt") {
            await rp.fill(""); await rp.focus(); await hold(p); await W(p, 60);
            const tg = await p.evaluate(() => [D.on && D.tg, A.open]); if (tg[0] !== id || tg[1]) fails.push(`${i} holding the voice shortcut inside the block of ${id} listened for ${JSON.stringify(tg)}`);
            want = words = note(`blk ptt ${seed}-${i}`); await say(p, want); await release(p); await W(p, 120);
            if (await p.evaluate(() => CD.on)) { if (await p.evaluate((id) => CD.ask !== id || needsOK(asks[id]), id)) fails.push(`${i} (l) a countdown started in the block of ${id} that should not have`); await T(p, 6100); } else { await T(p, 6400); if ((await p.evaluate((id) => asks[id].state, id)) !== "pending") fails.push(`${i} a dictated reply in the block of ${id} went without a countdown or Enter`); await p.keyboard.press("Enter"); }
          }
          else if (how === "digit") { const d = 1 + Math.floor(rnd() * kind.opts.length); want = kind.opts[d - 1]; note(String(d)); await rp.fill(""); await rp.focus(); await p.keyboard.type(String(d)); await p.keyboard.press("Enter"); }
          else if (how === "button") { const k = Math.floor(rnd() * kind.opts.length); want = kind.opts[k]; words = note(`kept ${seed}-${i}`); await rp.fill(words); await bbtn(p, id, "opt").nth(k).click(); }
          else { state = "skipped"; words = note(`kept ${seed}-${i}`); want = "Skip this step: " + words; await rp.fill(words); await bbtn(p, id, "skip").click(); } // what you typed goes along with the Skip
          if (kind.mine && how !== "skip") { state = "handed"; want = "Handed back: " + words; } // while you drive its tab the reply is the hand-back note, and ⏎ hands back
          await W(p, 100);
          const s = await p.evaluate((id) => ({ st: asks[id].state, ans: asks[id].answer, undo: S.undoAsk === id && !!document.querySelector(".toast #undo") }), id);
          if (s.st !== state || s.ans !== want || !s.undo) fails.push(`${i} (B) ${how} in the block of ${id} gave ${JSON.stringify(s)}; wanted ${state} “${want}”, with Undo`);
          if ((await others()) !== o0) fails.push(`${i} (B) answering ${id} from its block changed another ask: ${o0} → ${await others()}`);
          if ((await p.evaluate(() => JSON.stringify(S.drafts))) !== c0) fails.push(`${i} (E) answering ${id} from its block changed a composer draft`);
          if (s.st === state && rnd() < 0.45) { // Undo: the ask reopens in its card with the words, from wherever you are
            const hw = pick(["toast", "key", "elsewhere"]); arg += ":undo-" + hw;
            if (hw === "elsewhere" && st.hereIds.length) await p.evaluate((x) => open(x), pick(st.hereIds));
            if (hw === "key") { await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(`${M}+z`); } else await p.locator(".toast #undo").click();
            await W(p, 120);
            const u = await p.evaluate((id) => { const r = document.querySelector("[data-ask-reply]"), n = document.querySelector("#main [data-hb-note]"); return { st: asks[id].state, card: A.open, v: r?.value ?? null, foc: document.activeElement === r, shown: !!r?.getClientRects().length, drive: S.drive?.ask === id, bar: n?.value ?? null, barFoc: !!n && document.activeElement === n }; }, id);
            if (kind.mine ? u.st !== "pending" || !u.drive || u.bar !== words || !u.barFoc : u.st !== "pending" || u.card !== id || !u.foc || !u.shown || u.v !== words) fails.push(`${i} Undo (${hw}) of ${how} in the block of ${id}: ${JSON.stringify(u)}; wanted ${kind.mine ? "the drive back, the note focused," : "its card, focused,"} with “${words}”`);
          }
        }
        else if (act === "openChat" && st.pend.length) { // Open chat from an ask's card lands in that ask's block with the draft; the composer, with or without text of its own, is not touched; Enter there answers that ask
          arg = pick(st.pend); const chat = await p.evaluate((id) => asks[id].chat, arg);
          const pre = rnd() < 0.5 ? note(`left in the composer ${seed}-${i}`) : null;
          if (pre) { await p.evaluate((c) => { if (A.open) askLater(); open(c); }, chat); await W(p, 60); const ta = p.locator("#main [data-composer]"); if ((await ta.count()) && (await ta.isVisible())) { await ta.fill(pre); arg += ":cmp"; } if (rnd() < 0.5 && st.hereIds.length) await p.evaluate((x) => open(x), pick(st.hereIds)); }
          const c0 = await p.evaluate((c) => S.drafts[c] || "", chat);
          await p.evaluate((id) => { cardOpen(id); }, arg); await W(p, 60);
          if (!(await vis(p, "[data-ask-open]"))) { log.push(`${i}:${act}(skip)`); continue; }
          const draft = rnd() < 0.7 ? note(`oc ${seed}-${i}`) : ""; await reply(p).fill(draft); arg += draft ? ":draft" : ":empty";
          if (rnd() < 0.5) await p.locator("[data-ask-open]").click(); else { await reply(p).focus(); await p.keyboard.press(`${M}+Enter`); }
          await W(p, 120);
          const at = await p.evaluate(([id, chat]) => { const ae = document.activeElement, ta = document.querySelector("#main [data-composer]"); return { cur: S.cur, card: A.open, foc: ae?.matches?.("[data-askp] .ak-rp") ? ae.dataset.hk : "", v: ae?.value ?? null, shown: !!ae?.getClientRects?.().length, cmp: ta?.dataset.for === chat ? ta.value : null, saved: S.drafts[chat] || "", n: items[chat].msgs.length }; }, [arg.split(":")[0], chat]);
          const id = arg.split(":")[0];
          if (at.card || at.foc !== id || at.v !== draft || !at.shown) fails.push(`${i} Open chat from ${id} did not land in its block's reply with the draft “${draft}”: ${JSON.stringify(at)}`);
          else if (at.saved !== c0 || (at.cmp !== null && at.cmp !== c0)) fails.push(`${i} (E) Open chat from ${id} changed the composer: “${c0}” → ${JSON.stringify([at.saved, at.cmp])}`);
          else {
            const mine = await p.evaluate((id) => S.drive?.ask === id, id); // you drive its tab: ⏎ in its reply is Hand back, with or without a note
            await p.keyboard.press("Enter"); await W(p, 100);
            const s = await p.evaluate(([id, chat, pre]) => ({ st: asks[id].state, ans: asks[id].answer, saved: S.drafts[chat] || "", n: items[chat].msgs.length, sentPre: !!pre && items[chat].msgs.some((m) => m[1] === pre) }), [id, chat, pre]);
            if (mine ? s.st !== "handed" || s.ans !== (draft ? "Handed back: " + draft : "Handed back") || s.n !== at.n + 1 : draft ? s.st !== "answered" || s.ans !== draft || s.n !== at.n + 1 : s.st !== "pending" || s.n !== at.n) fails.push(`${i} (B) Open chat from ${id} then Enter (draft “${draft}”): ${JSON.stringify(s)}`);
            if (s.saved !== c0 || s.sentPre) fails.push(`${i} (E) Open chat from ${id} then Enter touched the composer's text “${c0}”: ${JSON.stringify(s)}`);
          }
        }
        else if (act === "zField") { // Ctrl+Z and Ctrl+Shift+Z in an ask's reply (card or block) or in the hand-back note, after typing and after dictation: only that box changes, and focus stays in it
          const where = pick(st.drive ? ["card", "block", "note", "note"] : ["card", "block"]); let el, mic, key;
          if (where === "note") { if (!st.hb) await p.evaluate(() => open(S.drive.tab)); await W(p, 60); el = p.locator("#main [data-hb-note]"); mic = p.locator("#main [data-hb-mic]"); }
          else {
            const ids = await p.evaluate(() => Object.values(asks).filter((a) => askOK(a)).map((a) => a.id)); if (!ids.length) { log.push(`${i}:${act}(skip)`); continue; }
            const id = pick(ids);
            if (where === "card") { await p.evaluate((id) => { cardOpen(id); }, id); el = reply(p); mic = p.locator("[data-ask-mic]"); } else { await p.evaluate((id) => { if (A.open) askLater(); open(asks[id].chat); }, id); el = brp(p, id); mic = p.locator(`#convo [data-askp="${id}"] .ak-mic`); }
          }
          await W(p, 60);
          if (!(await el.count()) || !(await el.isVisible())) { log.push(`${i}:${act}(${where}:skip)`); continue; }
          key = await el.getAttribute("data-hk"); arg = where + ":" + key;
          await p.evaluate(() => dropToast()); await W(p, 650); // no toast owns Ctrl+Z, and the typing below is a run of its own
          const ta = p.locator("#main [data-composer]"); let c0 = null, c1 = null; // words left in the composer first: its own Ctrl+Z must still be about them afterwards, and about nothing else
          if ((await ta.count()) && (await ta.isVisible())) { c0 = await ta.inputValue(); await ta.focus(); await p.keyboard.press(`${M}+End`); await p.keyboard.type((c0 ? " " : "") + note(`zc ${seed}-${i}`)); c1 = await ta.inputValue(); await W(p, 650); }
          const typed = note(`zt ${seed}-${i}`), said = note(`zs ${seed}-${i}`); note(`zt ${seed}-${i} zs ${seed}-${i}`);
          const v0 = await el.inputValue(); await el.focus(); await p.keyboard.press(`${M}+End`); await p.keyboard.type((v0 ? " " : "") + typed);
          const v1 = await el.inputValue(); await mic.click(); await say(p, said); await mic.click(); await W(p, 60);
          const v2 = await el.inputValue();
          if (!v1.endsWith(typed) || !v2.includes(typed) || !v2.endsWith(said)) fails.push(`${i} zField ${arg}: typing then dictating gave “${v0}” → “${v1}” → “${v2}”`);
          const look = () => p.evaluate((key) => ({ v: document.activeElement?.value ?? null, ae: document.activeElement?.dataset?.hk || document.activeElement?.tagName, rest: JSON.stringify([[...document.querySelectorAll("input, textarea")].filter((e) => e.dataset.hk !== key).map((e) => [e.dataset.hk || e.id || "?", e.value]), S.drafts, Object.values(asks).filter((a) => a.id !== key && "hb:" + a.id !== key).map((a) => [a.id, a.state, a.draft])]), mine: (asks[key] || noteHome())?.draft ?? null }), key);
          const b = await look();
          for (const [k, want] of [["z", v1], ["z", v0], ["Shift+z", v1], ["Shift+z", v2]]) {
            await p.keyboard.press(`${M}+${k}`); await W(p, 50);
            const a = await look();
            if (a.ae !== key) fails.push(`${i} (D) Ctrl+${k} in ${arg} moved focus to ${a.ae}`);
            else if (a.v !== want || a.mine !== want) fails.push(`${i} (D) Ctrl+${k} in ${arg} left “${a.v}” (kept with its ask: “${a.mine}”); wanted “${want}”`);
            if (a.rest !== b.rest) fails.push(`${i} (D) Ctrl+${k} in ${arg} changed another text box or another ask: ${b.rest} → ${a.rest}`);
          }
          if (c1 !== null && (await ta.count()) && (await ta.isVisible())) {
            await ta.focus(); const got = [];
            for (const k of ["z", "Shift+z"]) { await p.keyboard.press(`${M}+${k}`); await W(p, 50); got.push(await ta.inputValue(), await el.inputValue()); }
            if (got[0] !== c0 || got[2] !== c1 || got[1] !== v2 || got[3] !== v2) fails.push(`${i} (D) Ctrl+Z then Ctrl+Shift+Z in the composer after edits in ${arg}: the composer read “${got[0]}” then “${got[2]}” (wanted “${c0}” then “${c1}”), the other box “${got[1]}” then “${got[3]}” (wanted “${v2}”)`);
            arg += ":cmp";
          }
        }
        else if (act === "driveComposer" && st.liveChats.length) { // while you drive a tab, a composer message (in that chat or another) ends nothing and keeps the note
          if (!st.drive) {
            const id = st.browser.length ? pick(st.browser) : await raise(p, { chat: pick(st.liveChats), kind: "browser", tab: st.pages.length ? pick(st.pages) : undefined, text: `Sign in ${seed}-${i}` });
            await p.evaluate((id) => { cardOpen(id); }, id); await W(p, 60); if (await vis(p, "[data-ask-takeover]")) { await p.locator("[data-ask-takeover]").click(); await W(p, 120); }
          }
          const d = await p.evaluate(() => (S.drive ? { ask: S.drive.ask, tab: S.drive.tab, chat: S.drive.chat } : null));
          if (!d) { log.push(`${i}:${act}(skip)`); continue; }
          if (!(await vis(p, "#main [data-hb-note]"))) await p.evaluate(() => open(S.drive.tab)); await W(p, 60);
          if (await vis(p, "#main [data-hb-note]")) await p.locator("#main [data-hb-note]").fill(note(`dn ${seed}-${i}`));
          const noteV = await p.evaluate(() => noteHome()?.draft ?? null);
          const chat = rnd() < 0.7 ? d.chat : pick(st.liveChats); arg = `${d.ask}@${chat}`;
          const row = p.locator(`#col [data-row][data-id="${chat}"]`);
          if (rnd() < 0.5 && (await row.count()) && (await row.first().isVisible())) { await row.first().click(); arg += ":row"; } else await p.evaluate((c) => open(c), chat);
          await W(p, 80);
          const r = await cmpSend(p, note(`while driving ${seed}-${i}`), i, fails, "composer while driving");
          const wait = pick([0, 2600, 6000]); if (wait) await T(p, wait); arg += ":" + wait;
          const a2 = await p.evaluate(() => (S.drive ? { ask: S.drive.ask, tab: S.drive.tab, note: noteHome()?.draft } : null));
          if (r && (!a2 || a2.ask !== d.ask || a2.tab !== d.tab || a2.note !== noteV)) fails.push(`${i} (F) a composer message while driving ${d.tab} left the drive as ${JSON.stringify(a2)}; it was ${JSON.stringify(d)} with the note “${noteV}”`);
          if (r && d.ask && (await p.evaluate((id) => asks[id].state, d.ask)) !== "pending") fails.push(`${i} (F) a composer message while driving resolved ${d.ask}`);
        }
        else if (act === "pickDraft" && st.pend.length) { // a draft in the reply, then a resolution that is not the draft (pick, Skip, Take over, Hand back), then Undo: the draft is back
          const id = pick(st.pend); arg = id; await p.evaluate((id) => { cardOpen(id); }, id); await W(p, 60);
          if (!(await vis(p, "[data-ask-reply]"))) { log.push(`${i}:${act}(skip)`); continue; }
          const draft = note(`draft kept ${seed}-${i}`); await reply(p).fill(draft);
          const kind = await p.evaluate((id) => ({ br: asks[id].kind === "browser", opts: asks[id].options.length, mine: S.drive?.ask === id }), id);
          const how = kind.br ? pick(kind.mine ? ["skip"] : ["skip", "takeover", "handback"]) : kind.opts ? pick(["option", "inline"]) : "typed"; arg += ":" + how;
          let sentText = null, full = draft;
          if (how === "option") await p.locator("[data-ask-option]").nth(Math.floor(rnd() * kind.opts)).click();
          else if (how === "inline") { await p.keyboard.press("Escape"); await p.evaluate((id) => open(asks[id].chat), id); await W(p, 60); const b = p.locator(`#convo [data-askp="${id}"] [data-askin]`); if (await b.count()) await b.nth(Math.floor(rnd() * (await b.count()))).click(); }
          else if (how === "skip") await p.locator("[data-ask-skip]").click();
          else if (how === "takeover" || how === "handback") { await p.locator("[data-ask-takeover]").click(); await W(p, 120); if ((await p.locator("#main [data-hb-note]").inputValue().catch(() => draft)) !== draft) fails.push(`${i} taking over ${id} with the reply draft “${draft}” did not show it as the note`); if (how === "handback" && (await vis(p, "[data-handback]"))) { await p.locator("[data-hb-note]").focus(); await p.keyboard.press(`${M}+End`); await p.keyboard.type(" " + note(`hb ${seed}-${i}`)); full = `${draft} hb ${seed}-${i}`; await p.locator("[data-handback]").click(); } }
          else { sentText = draft; await p.keyboard.press("Enter"); }
          await W(p, 100);
          const mid = await p.evaluate((id) => ({ st: asks[id].state, drive: S.drive?.ask === id, undo: !!document.querySelector(".toast #undo") }), id);
          if (!mid.undo) fails.push(`${i} ${how} on ${id} showed no Undo: ${JSON.stringify(mid)}`);
          else {
            await p.locator(".toast #undo").click(); await W(p, 150);
            const u = await p.evaluate((id) => ({ st: asks[id].state, draft: asks[id].draft, card: A.open, v: document.querySelector("[data-ask-reply]")?.value ?? null, drive: S.drive?.ask === id, bar: document.querySelector("#main [data-hb-note]")?.value ?? null }), id);
            const drove = how === "handback" || kind.mine; // Undo goes back to where the answer came from: the tab you were driving, or else the card
            if (u.st !== "pending" || u.draft !== full) fails.push(`${i} (v) ${how} on ${id} then Undo: the text is “${u.draft}”, it was “${full}” (${JSON.stringify(u)})`);
            else if (!drove && (u.card !== id || u.v !== draft)) fails.push(`${i} (v) ${how} on ${id} then Undo: the card did not reopen with the draft: ${JSON.stringify(u)}`);
            else if (drove && (!u.drive || u.bar !== full)) fails.push(`${i} ${how} on ${id} while driving, then Undo: not driving again with the text “${full}”: ${JSON.stringify(u)}`);
          }
        }
        else if (act === "pausedTab" && st.browser.length) { // a paused tab opened from the sidebar: its bar takes you in, with the note that was saved
          const ids = await p.evaluate(() => Object.values(asks).filter((a) => askOK(a) && a.kind === "browser" && S.drive?.tab !== a.tab && LIVE(items[a.tab])).map((a) => a.id));
          if (!ids.length) { log.push(`${i}:${act}(skip)`); continue; }
          const id = pick(ids); arg = id; const tab = await p.evaluate((id) => asks[id].tab, id);
          const row = p.locator(`#col [data-row][data-id="${tab}"]`);
          if ((await row.count()) && (await row.first().isVisible()) && rnd() < 0.6) { await row.first().click(); arg += ":row"; } else await p.evaluate((tab) => open(tab), tab);
          await W(p, 100);
          const bar = await p.evaluate((tab) => { const b = document.querySelector(`#main [data-tab="${tab}"] > .pz`), a = asks[b?.querySelector("[data-pz]")?.dataset.pz]; return b && b.getClientRects().length ? { id: a?.id, note: a?.draft || "", txt: b.innerText.replace(/\s+/g, " ").trim() } : null; }, tab);
          if (!bar) { if (await p.evaluate((tab) => !!document.querySelector(`#main [data-tab="${tab}"]`)?.getClientRects().length, tab)) fails.push(`${i} (x) the paused tab ${tab} is on screen with no bar`); }
          else {
            if (bar.txt !== (bar.note ? "Paused for you · note saved Resume driving" : "Paused for you Take over this tab")) fails.push(`${i} (x) the paused bar reads “${bar.txt}” with the note “${bar.note}”`);
            await p.locator(`#main [data-tab="${tab}"] > .pz [data-pz]`).click(); await W(p, 120);
            const d = await p.evaluate(() => ({ ask: S.drive?.ask, note: document.querySelector("#main [data-hb-note]")?.value ?? null }));
            if (d.ask !== bar.id || d.note !== bar.note) fails.push(`${i} (x) the paused bar of ${bar.id} (note “${bar.note}”) led to ${JSON.stringify(d)}`);
          }
        }
        else if (act === "pin" && st.hereIds.length) { arg = pick(st.hereIds); await p.evaluate((id) => togglePin(id), arg); }
        else if (act === "nest" && st.hereIds.length) { arg = pick(st.hereIds); await p.evaluate((id) => { const it = items[id]; if (LIVE(it)) nestNode(nodeI(it)); }, arg); }
        else if (act === "unnest" && st.nested.length) { arg = pick(st.nested); await p.evaluate((id) => { const it = items[id]; if (LIVE(it)) unnestNode(nodeI(it)); }, arg); }
        else if (act === "close" && st.hereIds.length) { arg = pick(st.hereIds); await p.evaluate((id) => open(id), arg); await p.keyboard.press(`${M}+w`); }
        else if (act === "reopen") { await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press(`${M}+Shift+t`); }
        else if (act === "settle" && st.today.length) { arg = pick(st.today); await p.evaluate((id) => closeItem(id, { settle: true }), arg); }
        else if (act === "restore" && st.settled.length) { arg = pick(st.settled); await p.evaluate((id) => restoreSettled(id), arg); }
        else if (act === "space") { const to = (st.sp + 1 + Math.floor(rnd() * (st.nsp - 1))) % st.nsp; arg = String(to); if (rnd() < 0.5) await p.evaluate((to) => switchSpace(to, { focus: false }), to); else await p.keyboard.press(`${M}+${to + 1}`); }
        else if (act === "moveSpace" && st.hereIds.length) { arg = pick(st.hereIds); const to = (st.sp + 1) % st.nsp; await p.evaluate(([id, to]) => { const it = items[id]; if (LIVE(it) && it.section !== "fav") moveToSpace(nodeI(it), to); }, [arg, to]); }
        else if (act === "clear") { await p.evaluate(() => clearToday()); }
        else if (act === "sweepUndo") { const gone = await p.evaluate(() => window.__clock.advance(25 * 3600e3)); await W(p, 80); arg = String(gone.length); if (gone.length && (await p.locator(".toast #undo").count())) { await p.locator(".toast #undo").click(); await W(p, 80); const again = await p.evaluate(() => window.__clock.advance(60e3)); if (again.length) fails.push(`${i} (j) after Undo of a sweep, advancing 1 minute settled ${again.join()}`); } }
        else if (act === "raiseConfirm" && st.liveChats.length) { arg = pick(st.liveChats); await raise(p, { chat: arg, kind: "question", confirm: true, text: `Deploy ${seed}-${i} to production?`, options: ["Deploy", "Not yet"] }); }
        else if (act === "reload") { const b = await sess(); await p.reload(); await W(p, 400); const a = await sess(); if (a !== b) { const B = JSON.parse(b), A2 = JSON.parse(a); fails.push(`${i} (m) reload changed the session: ${Object.keys(B).filter((k) => JSON.stringify(B[k]) !== JSON.stringify(A2[k])).map((k) => `${k}: ${JSON.stringify(B[k]).slice(0, 160)} → ${JSON.stringify(A2[k]).slice(0, 160)}`).join("; ")}`); } }
        else if (act === "pttSilent") {
          const b = await pendAll(p); await hold(p); await W(p, 150 + Math.floor(rnd() * 700)); await release(p); await T(p, 6400);
          const a = await pendAll(p), line = await p.evaluate(() => (document.querySelector("#ak-hint")?.innerText || "") + " " + (document.querySelector(".hb-st")?.innerText || ""));
          arg = st.pend.length ? "asks" : "none";
          if (a !== b) fails.push(`${i} (k) a silent hold changed an ask or a draft: ${b} → ${a}`);
          if (st.pend.length && !/Didn't catch that/.test(line)) fails.push(`${i} a silent hold did not say Didn't catch that: “${line.replace(/\s+/g, " ")}” ${await p.evaluate(() => JSON.stringify({ open: A.open, note: A.note, hbNote: A.hbNote, drive: S.drive, tg: D.tg, hb: !!document.querySelector(".hb"), cur: S.cur, ae: document.activeElement?.outerHTML.slice(0, 60) }))}`);
        }
        else if (act === "pttConfirm") {
          const ids = await p.evaluate(() => Object.values(asks).filter((a) => askOK(a) && needsOK(a) && S.drive?.ask !== a.id).map((a) => a.id));
          if (!ids.length) { log.push(`${i}:${act}(skip)`); continue; }
          arg = pick(ids); await p.evaluate((id) => cardOpen(id), arg); await W(p, 60);
          const words = note(`ok ${seed}-${i}`);
          await hold(p); await W(p, 60); await say(p, words); await release(p); await T(p, 6400);
          const s = await p.evaluate((id) => ({ st: asks[id].state, v: document.querySelector("[data-ask-reply]")?.value || "", hint: (document.querySelector("#ak-hint")?.innerText || "").replace(/\s+/g, " "), cd: CD.on, card: A.open }), arg);
          if (s.st !== "pending" || s.cd || s.card !== arg || !s.v.includes(words) || !/Needs your OK · ⏎ to send|Waits for ⏎ to send/.test(s.hint)) fails.push(`${i} (l) confirm ask ${arg} 3.4 s after dictation: ${JSON.stringify(s)}`);
          const then = pick(["enter", "later", "leave"]); arg += ":" + then; if (then === "enter") await p.keyboard.press("Enter"); else if (then === "later") await p.keyboard.press("Escape");
        }
        else if (act === "digit" && st.pend.length) {
          await p.keyboard.press(`${M}+j`); await W(p, 60);
          if (!(await vis(p, "[data-ask-reply]"))) { log.push(`${i}:${act}(skip)`); continue; }
          const d = String(1 + Math.floor(rnd() * 3)), id = await p.evaluate(() => A.open);
          await reply(p).fill(""); await reply(p).focus(); await p.keyboard.type(d); await T(p, 6300);
          if ((await p.evaluate((id) => asks[id].state, id)) !== "pending") fails.push(`${i} a lone ${d} sent something for ${id}`);
          const then = pick(["enter", "words", "back"]); arg = d + ":" + then;
          if (then === "enter") { note(d); await p.keyboard.press("Enter"); } else if (then === "words") { note(`${d} weeks`); await p.keyboard.type(" weeks"); await p.keyboard.press("Enter"); } else await p.keyboard.press("Backspace");
        }
        else if (act === "pttDemo" && st.pend.length) {
          await p.keyboard.press(`${M}+j`); await W(p, 60);
          const tgt = (await vis(p, "[data-ask-reply]")) ? "card" : (await p.evaluate(() => document.activeElement?.hasAttribute("data-hb-note"))) ? "hb" : "";
          if (!tgt) { log.push(`${i}:${act}(skip)`); continue; }
          arg = tgt; const el = tgt === "card" ? reply(p) : p.locator("[data-hb-note]"); await el.fill(""); await el.focus();
          await p.evaluate(() => setDemo(true));
          const ids = () => p.evaluate(() => Object.values(asks).filter((a) => a.state === "pending").map((a) => a.id).join());
          const b = await ids(); await hold(p); await W(p, 1500); const v = await el.inputValue(); await release(p); await T(p, 6400);
          const s = await p.evaluate(() => ({ cd: CD.on, line: ((document.querySelector("#ak-hint")?.innerText || "") + " " + (document.querySelector(".hb-st")?.innerText || "")).replace(/\s+/g, " "), tag: [...document.querySelectorAll(".ak-demo")].some((e) => !e.hidden && e.offsetParent) }));
          if (v.trim().split(" ").length < 3) fails.push(`${i} demo voice typed “${v}”`);
          if ((await ids()) !== b || s.cd || !/Demo voice typed that/.test(s.line) || !s.tag) fails.push(`${i} (k) demo words: ${b} → ${await ids()} ${JSON.stringify(s)}`);
          if (rnd() < 0.5) await el.fill(""); else { demoSeen.add((await el.inputValue()).trim()); arg += ":kept"; } // sometimes the sample words are left in the draft
          await p.evaluate(() => setDemo(false));
        }
        else if (act === "editDict" && st.pend.length) {
          await p.keyboard.press(`${M}+j`); await W(p, 60);
          if (!(await vis(p, "[data-ask-reply]"))) { log.push(`${i}:${act}(skip)`); continue; }
          await reply(p).fill(""); await p.locator("[data-ask-mic]").click(); await W(p, 60);
          const f = note(`first ${seed}-${i}`), l = note(`last ${seed}-${i}`); note("edit");
          await say(p, f); await p.keyboard.type(" edit"); await say(p, l); await W(p, 60);
          const v = await reply(p).inputValue();
          if (v !== `${f} edit ${l}`) fails.push(`${i} dictation wiped an edit: “${v}”`);
          await p.locator("[data-ask-mic]").click(); if (rnd() < 0.5) await p.keyboard.press("Enter");
        }
        else if (act === "pttPlain") {
          const ids = await p.evaluate(() => Object.values(asks).filter((a) => askOK(a) && !needsOK(a) && !a.demoed).map((a) => a.id));
          if (!ids.length) { log.push(`${i}:${act}(skip)`); continue; }
          arg = pick(ids); await p.evaluate((id) => cardOpen(id), arg); await W(p, 60); await reply(p).fill("");
          const words = note(`plain ${seed}-${i}`);
          await hold(p); await W(p, 60); await say(p, words); await release(p); await W(p, 150);
          const cd = await p.evaluate(() => CD.on), look = (id) => p.evaluate((id) => ({ st: asks[id].state, via: asks[id].via, ans: asks[id].answer, undo: !!document.querySelector(".toast #undo"), hint: (document.querySelector("#ak-hint")?.innerText || "").replace(/\s+/g, " ") }), id);
          if (autoOn) { // auto-send on: the countdown sends it, with Undo
            await T(p, 3300); const s = await look(arg);
            if (!cd || s.st !== "answered" || s.via !== "auto" || s.ans !== words || !s.undo) fails.push(`${i} an ordinary question lost its countdown or its Undo: cd ${cd} ${JSON.stringify(s)}`);
          } else { // auto-send off: nothing goes by itself, the line says ⏎ sends, and Enter sends it with the same Undo
            await T(p, 6500); const s0 = await look(arg);
            if (cd || s0.st !== "pending" || !/⏎ sends/.test(s0.hint)) fails.push(`${i} with auto-send off a dictated reply did not wait for Enter: cd ${cd} ${JSON.stringify(s0)}`);
            await p.keyboard.press("Enter"); await W(p, 120); const s = await look(arg);
            if (s.st !== "answered" || s.via !== "enter" || s.ans !== words || !s.undo) fails.push(`${i} with auto-send off Enter did not send the dictated reply with Undo: ${JSON.stringify(s)}`);
          }
        }
        else if (act === "toggleCol") { arg = await p.evaluate(() => { setCol(!colShown(), { focus: false }); return colShown() ? "shown" : "hidden"; }); }
        else if (act === "wait") { arg = pick(["400", "2600", "5300", "real 1500"]); if (/real/.test(arg)) await W(p, 1500); else await T(p, +arg); }
        else if (act === "takeover2" && st.liveChats.length) { // a second takeover while driving, with a note on each (two browser asks are raised first if there aren't two)
          const have = [...st.browser];
          while (have.length < 2) have.push(await raise(p, { chat: pick(st.liveChats), kind: "browser", tab: st.pages.length ? pick(st.pages) : undefined, text: `Sign in ${seed}-${i}-${have.length}` }));
          const a = pick(have), b = pick(have.filter((x) => x !== a)); arg = a + "," + b;
          const want = {};
          for (const [id, txt] of [[a, note(`noteA ${seed}-${i}`)], [b, note(`noteB ${seed}-${i}`)]]) {
            await p.evaluate((id) => { cardOpen(id); }, id); await W(p, 60);
            if (!(await vis(p, "[data-ask-takeover]"))) continue;
            await p.locator("[data-ask-takeover]").click(); await W(p, 120);
            if (!(await p.evaluate((id) => S.drive?.ask === id && !!document.querySelector("[data-hb-note]"), id))) continue;
            await p.locator("[data-hb-note]").fill(""); await p.locator("[data-hb-note]").pressSequentially(txt); want[id] = txt;
          }
          const chk = async (when) => { const got = await p.evaluate((ids) => Object.fromEntries(ids.map((id) => [id, asks[id].state === "pending" ? asks[id].draft ?? (S.drive?.ask === id ? noteHome()?.draft : "") : null])), Object.keys(want)); for (const id in want) if (got[id] !== null && got[id] !== want[id]) fails.push(`${i} (r) ${when}: the hand-back note of ${id} is “${got[id]}”, typed “${want[id]}”`); };
          await chk("after the second takeover");
          if (rnd() < 0.5) { await W(p, 300); await p.reload(); await W(p, 400); await chk("after a reload"); arg += ":reload"; }
          if (want[a] && (await p.evaluate((id) => askOK(asks[id]), a))) { await p.evaluate((id) => { cardOpen(id); }, a); await W(p, 60); if (await vis(p, "[data-ask-takeover]")) { await p.locator("[data-ask-takeover]").click(); await W(p, 120); const v = await p.locator("[data-hb-note]").inputValue().catch(() => null); if (v !== null && v !== want[a]) fails.push(`${i} (r) back on the first tab its note reads “${v}”, typed “${want[a]}”`); } }
        }
        else if (act === "zComposer" && st.liveChats.length && st.pend.length) { // Ctrl+Z from the composer after a voice reply: the reply comes back, the composer text stays
          arg = pick(st.liveChats.filter((id) => st.hereIds.includes(id)).length ? st.liveChats.filter((id) => st.hereIds.includes(id)) : st.liveChats); await p.evaluate((id) => open(id), arg); await W(p, 60);
          const ta = p.locator("#main [data-composer]"); if (!(await ta.count())) { log.push(`${i}:${act}(skip)`); continue; }
          const draft = note(`draft ${seed}-${i}`); await ta.fill(""); await ta.click(); await p.keyboard.type(draft);
          await hold(p); await W(p, 80); const tgt = await p.evaluate(() => (D.tg === "hb" ? S.drive?.ask : A.open) || null); await say(p, note(`zed ${seed}-${i}`)); await release(p); await W(p, 120);
          if (await p.evaluate(() => CD.on)) await T(p, 6100); else await p.keyboard.press("Enter");
          await W(p, 120);
          const b = await p.evaluate((tgt) => ({ st: tgt ? asks[tgt].state : null, undo: !!document.querySelector(".toast #undo") && S.undoAsk === tgt, foc: document.activeElement?.matches?.("[data-composer]") || false, v: document.querySelector("#main [data-composer]")?.value ?? null }), tgt);
          arg += ":" + tgt + ":" + b.st + (b.foc ? ":composer" : "");
          if (tgt && b.st !== "pending" && b.undo) {
            await p.keyboard.press(`${M}+z`); await W(p, 120);
            const a2 = await p.evaluate((tgt) => ({ st: asks[tgt].state, v: document.querySelector("#main [data-composer]")?.value ?? null }), tgt);
            if (a2.st !== "pending") fails.push(`${i} (s) Ctrl+Z ${b.foc ? "in the composer" : "outside a text box"} right after a reply did not pull the reply back: ${JSON.stringify([b, a2])}`);
            if (b.v !== null && a2.v !== null && a2.v !== b.v) fails.push(`${i} (s) Ctrl+Z changed the composer while undoing a reply: “${b.v}” → “${a2.v}”`);
          }
        }
        else if (act === "burst" && st.pend.length) { // several answers in quick succession: each is undoable or final at every moment, and the earlier one is said to be final
          const ids = (await p.evaluate(() => Object.values(asks).filter((a) => askOK(a) && S.drive?.ask !== a.id).map((a) => a.id))).sort(() => rnd() - 0.5).slice(0, 2 + Math.floor(rnd() * 2)); arg = ids.join();
          let prev = null;
          for (let k = 0; k < ids.length; k++) {
            await p.evaluate((id) => { cardOpen(id); }, ids[k]); if (!(await vis(p, "[data-ask-reply]"))) break;
            await reply(p).fill(note(`burst ${seed}-${i}-${k}`)); await p.keyboard.press("Enter"); await W(p, 30);
            const s = await p.evaluate(([id, prev]) => ({ st: asks[id].state, undo: S.undoAsk === id && !!S.undo && !!document.querySelector(".toast #undo"), prevFinal: prev ? asks[prev].final === true : true, says: document.querySelector(".toast .tf")?.textContent || "", neither: Object.values(asks).filter((a) => a.state !== "pending" && !a.final && S.undoAsk !== a.id).map((a) => a.id) }), [ids[k], prev]);
            if (s.st !== "answered" || !s.undo) fails.push(`${i} burst: ${ids[k]} was not answered with its own Undo: ${JSON.stringify(s)}`);
            if (prev && (!s.prevFinal || !/Earlier reply is final/.test(s.says))) fails.push(`${i} (q) burst: ${prev} lost its Undo to the next toast without becoming final and being said so: ${JSON.stringify(s)}`);
            if (s.neither.length) fails.push(`${i} (q) burst: ${s.neither} neither final nor undoable`);
            prev = ids[k];
          }
        }
        else { log.push(`${i}:${act}(skip)`); continue; }
      } catch (e) { fails.push(`${i} ${act}(${arg}) threw ${e.message.split("\n")[0].slice(0, 100)}`); await p.screenshot({ path: `${OUT}fuzz-threw-${MODE}-${seed}-${i}.png` }).catch(() => {}); }
      await W(p, 70);
      log.push(`${i}:${act}${arg ? "(" + arg + ")" : ""}`); counts[act] = (counts[act] || 0) + 1;
      const bad = await p.evaluate(INV);
      bad.push(...(await hooked(p))); // (v) (w), and round 5: (A) (B) (E) (F)
      // (k) every reply that reached a chat is made only of things this run typed, said or picked
      // demo words left in a draft may go only when the user presses Enter or Hand back, never by the countdown
      const frs = [...mine].sort((a, b) => b.length - a.length), dfrs = [...demoSeen].filter(Boolean).sort((a, b) => b.length - a.length);
      for (const { t, via } of await p.evaluate(() => Object.values(items).filter((t) => t.kind === "chat").flatMap((t) => t.msgs.filter((m) => m[0] === "you").map((m) => ({ t: m[1], via: m[2] === "qa" ? asks[m[3]]?.via || "" : "composer" }))))) {
        if (base.has(t)) continue;
        let rest = t.replace(/^(Handed back|Skip this step)(: )?/, ""); if (via !== "auto") for (const f of dfrs) rest = rest.split(f).join(" "); for (const f of frs) rest = rest.split(f).join(" ");
        if (rest.trim()) bad.push(`(k) a reply was sent (${via}) that nobody typed, said or picked: “${t}” (left over: “${rest.trim()}”)`);
      }
      if (allErrors.length > e0) bad.push("pageerror " + allErrors.slice(e0).join(" | "));
      if (bad.length) fails.push(`${i} ${act}(${arg}): ${bad.join("; ")}`);
    }
    // settle down, then check once more: nothing fires late for an ask that is gone
    await T(p, 5600); await W(p, 400);
    const late = await p.evaluate(INV);
    if (late.length) fails.push("after settling: " + late.join("; "));
    const sum = await p.evaluate(() => { const v = Object.values(asks), ok = v.filter((a) => a.confirm || a.kind === "browser"); return `${v.length} asks: ${v.filter((a) => a.state === "pending").length} pending, ${v.filter((a) => a.state === "answered").length} answered, ${v.filter((a) => a.state === "skipped").length} skipped, ${v.filter((a) => a.state === "handed").length} handed back · ${v.filter((a) => a.via === "auto").length} sent by the countdown, ${ok.length} needing OK of which ${ok.filter((a) => a.via === "auto").length} sent by the countdown`; });
    ok(`FUZZ seed ${seed} [auto-send ${MODE}]: ${STEPS} mixed actions, invariants (a)–(y5) and (A)–(F) hold after every step`, !fails.length, fails.length ? fails.join(" || ") + " :: " + log.slice(-10).join(" ") : `${log.length} steps · ${sum}`);
    console.log(`FUZZ seed ${seed} [auto-send ${MODE}]: ${fails.length ? "FAIL " + fails.join(" || ") + " :: " + log.slice(-10).join(" ") : "ok · " + log.length + " steps · " + sum}`);
    await ctx.close();
  }
  console.log("FUZZ actions run: " + JSON.stringify(counts));
});

ok("Z zero console errors across every session", allErrors.length === 0, allErrors.slice(0, 4).join(" | "));
await browser.close();
const pass = res.filter((r) => r.pass).length;
for (const r of res) if (!r.pass) console.log("FAIL", r.id, "::", r.note);
if (process.env.VERBOSE) for (const r of res) if (r.pass) console.log("ok  ", r.id, r.note ? ":: " + r.note.slice(0, 120) : "");
for (const r of res) if (/^CB/.test(r.id)) console.log(r.pass ? "PASS" : "FAIL", r.id);
finish(`probe-asks [auto-send ${MODE}]`, pass, res.length, 545);
