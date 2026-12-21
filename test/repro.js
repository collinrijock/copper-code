// the council's round-4 repros (R4-a … R4-d) and the Hegemon's R5-a. Each drives the UI the way the council did
import { appUrl, launch, finish } from "./lib.js";
const b = await launch({ probe: true });
const W = (p, ms = 200) => p.waitForTimeout(ms);
const hold = async (p) => { await p.keyboard.down("Alt"); await p.keyboard.down("Space"); };
const release = async (p) => { await p.keyboard.up("Space"); await p.keyboard.up("Alt"); };
const verdict = {};
for (const V of ["app"]) {
  const URL = await appUrl();
  const open = async (w = 1440, h = 900) => { const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage(); p.setDefaultTimeout(4000); await p.goto(URL); await W(p, 300); return p; };
  const focusIs = (p) => p.evaluate(() => { const ae = document.activeElement; return ae?.matches?.("[data-ask-reply]") ? "the card reply" : ae?.matches?.("[data-askp] textarea") ? "the block reply" : ae?.matches?.("[data-composer]") ? "the composer" : ae?.matches?.("[data-hb-note]") ? "the hand-back note" : ae?.id || ae?.tagName; });
  const out = {};
  { const p = await open(); // R4-a (Astra): Open chat over a composer draft
    await p.evaluate(() => open("t1")); await W(p); await p.locator("[data-composer]").click(); await p.keyboard.type("also update docs");
    const a = await p.evaluate(() => __agent.ask({ chat: "t1", kind: "question", text: "Which branch?" })); await W(p);
    await p.evaluate((id) => cardOpen(id), a); await W(p); await p.keyboard.type("develop"); await p.locator("[data-ask-open]").click(); await W(p, 300);
    const where = await focusIs(p);
    await p.keyboard.press("Enter"); await W(p, 300);
    const r = await p.evaluate((a) => ({ st: asks[a].state, ans: asks[a].answer, draft: asks[a].draft, cmp: document.querySelector("#main [data-composer]")?.value ?? null, sent: items.t1.msgs.filter((m) => m[0] === "you" && m[1] === "also update docs").map((m) => (m[2] === "qa" ? "as the answer" : "as a plain message")).join() }), a);
    out["R4-a after Open chat, focus is in"] = where;
    out["R4-a after Enter: Which branch?"] = `${r.st}${r.ans ? ` “${r.ans}”` : ""}${r.st === "pending" ? `, its reply holds “${r.draft}”` : ""}`;
    out["R4-a the composer reads"] = `“${r.cmp}”`; out["R4-a “also update docs” was sent"] = r.sent || "never";
    verdict[V + " R4-a"] = ((r.st === "answered" && r.ans === "develop") || (r.st === "pending" && r.draft === "develop")) && r.cmp === "also update docs" && !r.sent ? "PASS" : "FAIL";
    await p.context().close(); }
  { const p = await open(); // R4-b (Opus): a composer message while driving
    const a = await p.evaluate(() => __agent.ask({ chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." })); await W(p);
    await p.evaluate((id) => cardOpen(id), a); await W(p); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
    await p.locator("[data-hb-note]").click(); await p.keyboard.type("NOTE-XYZ typed");
    await p.locator('[data-row][data-id="t1"]').click(); await W(p, 300);
    await p.locator("[data-composer]").click(); await p.keyboard.type("use the work account"); await p.keyboard.press("Enter");
    await W(p, 6000);
    const r = await p.evaluate((a) => { const m = items.t1.msgs.filter((m) => m[0] === "you").pop(); return { driving: S.drive?.ask === a, st: asks[a].state, ans: asks[a].answer, note: asks[a].hbNote || S.drive?.note || asks[a].draft || "", bar: document.querySelector("#main [data-hb-note]")?.value ?? "(no hand-back bar)", last: `“${m[1]}” ${m[2] === "qa" ? "(an answer)" : "(plain)"}` }; }, a);
    out["R4-b 6 s after the composer message: driving"] = r.driving; out["R4-b the ask"] = `${r.st}${r.ans ? ` “${r.ans}”` : ""}`;
    out["R4-b the hand-back note"] = `kept “${r.note}”, bar shows “${r.bar}”`; out["R4-b the message"] = r.last;
    verdict[V + " R4-b"] = r.driving && r.st === "pending" && r.note === "NOTE-XYZ typed" && r.bar === "NOTE-XYZ typed" && r.last === "“use the work account” (plain)" ? "PASS" : "FAIL";
    await p.context().close(); }
  { const p = await open(); // R4-c (Opus): Ctrl+Z after dictation
    await p.evaluate(() => open("t1")); await W(p); await p.locator("[data-composer]").click(); await p.keyboard.type("abc");
    await hold(p); await W(p, 200); await p.evaluate(() => __dictate("yes go ahead")); await release(p); await W(p, 300);
    const before = await p.locator("[data-ask-reply]").inputValue();
    await p.locator("[data-ask-reply]").focus(); await p.keyboard.press("Control+z"); await W(p, 300);
    const r = { reply: await p.locator("[data-ask-reply]").inputValue().catch(() => "(no card)"), cmp: await p.evaluate(() => (document.querySelector("#main [data-composer]")?.value ?? null)), focus: await focusIs(p) };
    out["R4-c dictated into the card reply"] = `“${before}”`;
    out["R4-c after Ctrl+Z there: the card reply"] = `“${r.reply}”`; out["R4-c the composer"] = `“${r.cmp}”`; out["R4-c focus is in"] = r.focus;
    verdict[V + " R4-c"] = before === "yes go ahead" && r.reply === "" && r.cmp === "abc" && r.focus === "the card reply" ? "PASS" : "FAIL";
    await p.context().close(); }
  { const p = await open(390, 800); // R4-d (Gemini): Undo at 390px while viewing the chat's child tab
    await p.evaluate(() => open("t1")); await W(p);
    const a = await p.evaluate(() => __agent.ask({ chat: "t1", kind: "question", text: "Which branch?" })); await W(p, 300);
    const blk = p.locator(`#convo [data-askp="${a}"] textarea`), inBlock = (await blk.count()) > 0;
    await (inBlock ? blk : p.locator("[data-composer]")).click(); await p.keyboard.type("develop"); await p.keyboard.press("Enter"); await W(p, 300);
    const sent = await p.evaluate((a) => `${asks[a].state} “${asks[a].answer}”`, a);
    await p.evaluate(() => open("p1")); await W(p, 300);
    await p.locator(".toast #undo").click(); await W(p, 300);
    const r = await p.evaluate((a) => { const ae = document.activeElement, box = ae?.matches?.("input, textarea") ? ae : null, q = box?.getBoundingClientRect(); return { st: asks[a].state, cur: S.cur, where: [...document.querySelectorAll("textarea")].filter((e) => e.value === "develop").map((e) => (e.matches("[data-ask-reply]") ? "the card reply" : e.matches("[data-composer]") ? "the composer" : "the block reply") + (e.getClientRects().length ? "" : " (not on screen)")).join(", ") || "nowhere", focused: !!box && box.value === "develop" && !!q && q.width > 0 && q.top >= 0 && q.bottom <= innerHeight }; }, a);
    out["R4-d answered from"] = (inBlock ? "its block" : "the composer (V3C4 has no reply in the block)") + ": " + sent;
    out["R4-d after Undo on the child tab: the ask"] = r.st; out["R4-d “develop” is in"] = r.where; out["R4-d a visible reply field holds it and has focus"] = r.focused;
    verdict[V + " R4-d"] = r.st === "pending" && r.focused ? "PASS" : "FAIL";
    await p.context().close(); }
  { // R5-a (Hegemon): a browser ask had two texts, its reply and its hand-back note, and resolving it with one dropped the other
    const both = ["NOTE-ABC keep me", "use the work account"];
    const run = async (undo) => {
      const p = await open();
      const a = await p.evaluate(() => __agent.ask({ chat: "t1", kind: "browser", tab: "p1", text: "GitHub wants a sign-in code." })); await W(p);
      await p.evaluate((id) => cardOpen(id), a); await W(p); await p.locator("[data-ask-takeover]").click(); await W(p, 300);
      await p.locator("[data-hb-note]").click(); await p.keyboard.type(both[0]);
      for (let i = 0; i < 8 && (await p.evaluate(() => A.open)) !== a; i++) { await p.keyboard.press("Control+j"); await W(p, 200); }
      const seen = await p.locator("[data-ask-reply]").inputValue();
      await p.locator("[data-ask-reply]").click(); await p.keyboard.press("Control+End"); await p.keyboard.type((seen ? " " : "") + both[1]); await p.keyboard.press("Enter"); await W(p, 400);
      const sent = await p.evaluate((a) => ({ st: asks[a].state, msgs: items.t1.msgs.filter((m) => m[2] === "qa" && m[3] === a).map((m) => m[1]), driving: !!S.drive }), a);
      let r;
      if (undo) { await p.locator(".toast #undo").click(); await W(p, 300); r = await p.evaluate((a) => { const n = document.querySelector("#main [data-hb-note]"); return { driving: S.drive?.ask === a, st: asks[a].state, note: n?.value ?? "(no hand-back bar)", focus: !!n && document.activeElement === n }; }, a); }
      else { await p.evaluate(() => __clock.advance(7000)); await W(p, 400); r = await p.evaluate((both) => ({ page: both.filter((x) => document.body.innerText.includes(x)), saved: both.filter((x) => JSON.stringify(sessionStorage).includes(x)) }), both); }
      await p.context().close(); return { seen, sent, r };
    };
    const A1 = await run(false), B1 = await run(true);
    out["R5-a the card reply opened while driving already shows"] = `“${A1.seen}”`;
    out["R5-a after Enter there: the chat has"] = `${A1.sent.msgs.length} message for the ask: ${A1.sent.msgs.map((m) => `“${m}”`).join(", ")} (ask ${A1.sent.st}, still driving: ${A1.sent.driving})`;
    out["R5-a 7 s later, still on the page"] = A1.r.page.join(" + ") || "neither text"; out["R5-a 7 s later, still in the saved session"] = A1.r.saved.join(" + ") || "neither text";
    out["R5-a Undo instead: driving again"] = B1.r.driving; out["R5-a Undo instead: the note reads"] = `“${B1.r.note}” (ask ${B1.r.st}, focus in the note: ${B1.r.focus})`;
    verdict[V + " R5-a"] = A1.sent.msgs.length === 1 && both.every((x) => A1.sent.msgs[0].includes(x)) && A1.r.page.length === 2 && A1.r.saved.length === 2 && B1.r.driving && B1.r.st === "pending" && both.every((x) => B1.r.note.includes(x)) ? "PASS" : "FAIL";
  }
  console.log(V, JSON.stringify(out, null, 1));
}
console.log("\nVERDICT", JSON.stringify(verdict, null, 1));
await b.close();
const verdicts = Object.values(verdict);
finish("repro", verdicts.filter((v) => v === "PASS").length, verdicts.length, 5);
