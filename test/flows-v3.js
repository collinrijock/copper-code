// V3 flows: agents hit you up, you watch less. Called from contract.js, on a fresh page.
export default async function ({ open, ok, step, shot, mod }) {
  const { ctx, page, errors } = await open();
  const vis = (sel) => page.locator(sel).first().isVisible().catch(() => false);
  const count = async () => { const t = await page.locator("[data-ask-count]").first().innerText().catch(() => ""); const m = t.match(/\d+/); return m ? Number(m[0]) : 0; };
  const chatId = () => page.evaluate(() => [...document.querySelectorAll('[data-row][data-kind="thread"]')].map((r) => r.dataset.id));
  const msgsIn = async (id) => { await page.locator(`[data-row][data-id="${id}"]`).first().click(); await page.waitForTimeout(250); return page.locator("[data-msg]").allInnerTexts(); };

  await step("W1 seed", async () => {
    ok("W1 a pending ask exists at load, collapsed", (await count()) >= 1 && !(await vis("[data-ask-reply]")), `count ${await count()}`);
    await shot(page, "v3-01-load.png", "V3 first load: pending ask collapsed");
  });

  let ids = await chatId();
  const target = ids[1] ?? ids[0];

  await step("W2 arrival keeps focus", async () => {
    await page.locator('[data-row][data-kind="thread"]').first().click(); await page.waitForTimeout(200);
    await page.locator("[data-composer]").first().click(); await page.keyboard.type("half a thought");
    const before = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80));
    const n0 = await count();
    await page.evaluate((chat) => window.__agent.ask({ chat, kind: "question", text: "Ship the fix to main, or open a PR first?", options: ["Open a PR", "Ship to main"] }), target);
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80));
    const live = await page.evaluate(() => [...document.querySelectorAll("[aria-live]")].some((e) => /ship the fix/i.test(e.textContent)));
    ok("W2 ask arriving does not move focus", before === after, `${before} | ${after}`);
    ok("W2 ask is announced (aria-live) and counted", live && (await count()) === n0 + 1, `live ${live} count ${n0}→${await count()}`);
    await shot(page, "v3-02-arrived.png", "An ask arrives while typing in another chat");
  });

  await step("W3 keyboard answer", async () => {
    await page.keyboard.press(`${mod}+j`); await page.waitForTimeout(300);
    const focused = await page.evaluate(() => document.activeElement?.hasAttribute("data-ask-reply"));
    const text = await page.locator("[data-ask]").first().innerText().catch(() => "");
    ok("W3 Ctrl+J presents an ask with focus in the reply", focused && text.length > 10, text.slice(0, 80));
    await shot(page, "v3-03-ask-open.png", "Ask opened with ⌘J");
    await page.keyboard.press("Escape"); await page.waitForTimeout(250);
    const n1 = await count();
    ok("W3 Esc puts it away without losing it", !(await vis("[data-ask-reply]")) && n1 >= 1, `count ${n1}`);
  });

  await step("W4 option answer", async () => {
    const n0 = await count();
    // present the specific ask we raised: cycle with Ctrl+J until its text shows (max 6)
    for (let i = 0; i < 6; i++) { await page.keyboard.press(`${mod}+j`); await page.waitForTimeout(250); if (/ship the fix/i.test(await page.locator("[data-ask]").first().innerText().catch(() => ""))) break; }
    await page.locator("[data-ask-option]", { hasText: "Open a PR" }).first().click(); await page.waitForTimeout(400);
    const n1 = await count();
    const msgs = await msgsIn(target);
    ok("W4 picking an option answers the chat and lowers the count", n1 === n0 - 1 && msgs.some((m) => /open a pr/i.test(m)), `${n0}→${n1} ${msgs.slice(-2).join(" / ").slice(0, 80)}`);
  });

  await step("W5 dictation", async () => {
    await page.evaluate((chat) => window.__agent.ask({ chat, kind: "question", text: "Keep the old code path behind a flag?", options: ["Yes", "No"] }), target);
    await page.waitForTimeout(300);
    for (let i = 0; i < 6; i++) { await page.keyboard.press(`${mod}+j`); await page.waitForTimeout(250); if (/behind a flag/i.test(await page.locator("[data-ask]").first().innerText().catch(() => ""))) break; }
    const mic = page.locator("[data-ask-mic]").first();
    await mic.click(); await page.waitForTimeout(200);
    const pressed = await mic.getAttribute("aria-pressed");
    await page.evaluate(() => window.__dictate("yes keep it for a week")); await page.waitForTimeout(400);
    const val = await page.locator("[data-ask-reply]").first().inputValue().catch(async () => page.locator("[data-ask-reply]").first().innerText());
    await shot(page, "v3-05-dictating.png", "Dictating a reply");
    ok("W5 mic listens and words appear in the reply", pressed === "true" && /keep it for a week/i.test(val), `${pressed} "${val}"`);
    if ((await page.locator("[data-ask-mic]").count()) && (await page.locator("[data-ask-mic]").first().getAttribute("aria-pressed")) === "true") { await page.locator("[data-ask-mic]").first().click(); await page.waitForTimeout(200); }
    if (await vis("[data-ask-reply]")) { await page.locator("[data-ask-reply]").first().focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(400); }
    const msgs = await msgsIn(target);
    ok("W5 dictated reply reaches the chat", msgs.some((m) => /keep it for a week/i.test(m)), msgs.slice(-2).join(" / ").slice(0, 100));
  });

  await step("W6 browser hand-off", async () => {
    const pair = await page.evaluate(() => { const p = [...document.querySelectorAll('[data-row][data-kind="page"][data-parent]')].find((r) => document.querySelector(`[data-row][data-id="${r.dataset.parent}"]`)?.dataset.kind === "thread"); return p ? { tab: p.dataset.id, chat: p.dataset.parent } : null; });
    await page.evaluate((p) => window.__agent.ask({ chat: p.chat, kind: "browser", text: "GitHub wants a sign-in code. I can't see your authenticator.", tab: p.tab }), pair);
    await page.waitForTimeout(300);
    for (let i = 0; i < 6; i++) { await page.keyboard.press(`${mod}+j`); await page.waitForTimeout(250); if (/sign-in code/i.test(await page.locator("[data-ask]").first().innerText().catch(() => ""))) break; }
    ok("W6 browser ask offers Take over and Skip", (await vis("[data-ask-takeover]")) && (await vis("[data-ask-skip]")));
    await shot(page, "v3-06-browser-ask.png", "Browser hand-off ask");
    const n0 = await count();
    await page.locator("[data-ask-takeover]").first().click(); await page.waitForTimeout(400);
    const cur = await page.evaluate(() => document.querySelector('[data-row][aria-current="page"]')?.dataset.id);
    ok("W6 Take over brings that tab to the front with a Hand back control", cur === pair.tab && (await vis("[data-handback]")), `${cur} vs ${pair.tab}`);
    await shot(page, "v3-06b-driving.png", "You're driving; Hand back is visible");
    await page.locator("[data-handback]").first().click(); await page.waitForTimeout(400);
    ok("W6 Hand back resolves the ask", !(await vis("[data-handback]")) && (await count()) === n0 - 1, `${n0}→${await count()}`);
  });

  await step("W7 steps folded", async () => {
    await page.locator('[data-row][data-kind="thread"]').first().click(); await page.waitForTimeout(250);
    const total = await page.locator("[data-step]").count();
    const shown0 = await page.locator("[data-step]:visible").count();
    const tog = page.locator("[data-steps-toggle]").first();
    await tog.click(); await page.waitForTimeout(250);
    const shown1 = await page.locator("[data-step]:visible").count();
    const exp = await tog.getAttribute("aria-expanded");
    await shot(page, "v3-07-steps-open.png", "Steps opened on demand");
    await tog.click(); await page.waitForTimeout(250);
    const shown2 = await page.locator("[data-step]:visible").count();
    ok("W7 steps hidden by default, one action shows and hides them", shown0 === 0 && shown1 > 0 && shown2 === 0 && exp === "true", `total ${total}: ${shown0}→${shown1}→${shown2} expanded=${exp}`);
  });

  await step("W8 never lost", async () => {
    const n0 = await count();
    await page.evaluate((chat) => window.__agent.ask({ chat, kind: "question", text: "Rename the flag to restoreLazily?", options: ["Yes"] }), target);
    await page.waitForTimeout(300);
    await page.keyboard.press(`${mod}+j`); await page.waitForTimeout(200);
    await page.locator("[data-ask-later]").first().click(); await page.waitForTimeout(200);
    await page.locator("[data-space]").nth(1).click(); await page.waitForTimeout(300);
    await page.locator("[data-space]").nth(0).click(); await page.waitForTimeout(300);
    ok("W8 Later + Space switch keeps the ask counted", (await count()) === n0 + 1, `${n0}→${await count()}`);
  });

  ok("W9 no console errors in V3 flows", errors.length === 0, errors.join(" | "));
  await ctx.close();

  const rm = await open({ motion: "reduce" });
  await rm.page.keyboard.press(`${mod}+j`); await rm.page.waitForTimeout(250);
  await rm.page.locator("[data-ask-mic]").first().click({ timeout: 2000 }).catch(() => {});
  await rm.page.waitForTimeout(200);
  const anims = await rm.page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
  ok("W10 reduced motion: listening state has no running animation", anims === 0, anims);
  await rm.ctx.close();
}
