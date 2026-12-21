// V2 flows: one item model + Arc hierarchy. Called from contract.js, on a fresh page.
export default async function ({ open, ok, step, shot, mod }) {
  const { ctx, page, errors } = await open();
  const rows = (sel = "") => page.locator(`[data-row]${sel}`);
  const sectionOf = (id) => page.evaluate((id) => document.querySelector(`[data-row][data-id="${id}"]`)?.closest("[data-section]")?.dataset.section ?? null, id);
  const currentId = () => page.evaluate(() => document.querySelector('[data-row][aria-current="page"]')?.dataset.id ?? null);

  await step("V1 sections + seed", async () => {
    const secs = await page.evaluate(() => [...document.querySelectorAll("[data-section]")].map((s) => s.dataset.section));
    ok("V1 favorites/pinned/today sections", ["favorites", "pinned", "today"].every((s) => secs.includes(s)), secs.join());
    const seed = await page.evaluate(() => {
      const R = [...document.querySelectorAll("[data-row]")];
      const kindOf = (id) => document.querySelector(`[data-row][data-id="${id}"]`)?.dataset.kind;
      const kids = (p, k) => R.filter((r) => r.dataset.parent === p && r.dataset.kind === k).length;
      const ids = R.map((r) => r.dataset.id);
      return {
        pageWithChat: ids.some((id) => kindOf(id) === "page" && kids(id, "thread") > 0),
        chatWithChat: ids.some((id) => kindOf(id) === "thread" && kids(id, "thread") > 0),
        chatWithPages: ids.some((id) => kindOf(id) === "thread" && kids(id, "page") > 0),
        pinnedChat: !!document.querySelector('[data-section="pinned"] [data-row][data-kind="thread"]'),
        pinnedPage: !!document.querySelector('[data-section="pinned"] [data-row][data-kind="page"]'),
        pinnedFolder: !!document.querySelector('[data-section="pinned"] [data-folder]'),
        todayChats: document.querySelectorAll('[data-section="today"] [data-row][data-kind="thread"]').length,
        todayPages: document.querySelectorAll('[data-section="today"] [data-row][data-kind="page"]').length,
      };
    });
    ok("V1 seed covers every nesting", seed.pageWithChat && seed.chatWithChat && seed.chatWithPages, JSON.stringify(seed));
    ok("V1 seed covers pinned chat+page+folder and Today chats+pages", seed.pinnedChat && seed.pinnedPage && seed.pinnedFolder && seed.todayChats >= 2 && seed.todayPages >= 2, JSON.stringify(seed));
    await shot(page, "v2-01-load.png", "V2 first load: Favourites, Pinned, Today");
  });

  await step("V2 same anatomy", async () => {
    const a = await page.evaluate(() => {
      const one = (k) => document.querySelector(`[data-section="today"] [data-row][data-kind="${k}"]`);
      const f = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return { h: Math.round(r.height), fs: s.fontSize, pad: s.paddingLeft }; };
      return [f(one("page")), f(one("thread"))];
    });
    ok("V2 chat and page rows share anatomy (height, font, padding)", JSON.stringify(a[0]) === JSON.stringify(a[1]), JSON.stringify(a));
  });

  await step("V3 context menu parity", async () => {
    const items = {};
    for (const k of ["page", "thread"]) {
      const r = page.locator(`[data-section="today"] [data-row][data-kind="${k}"]`).first();
      await r.click({ button: "right" }); await page.waitForTimeout(200);
      items[k] = (await page.locator('[role="menu"] [role="menuitem"]').allInnerTexts()).map((t) => t.replace(/[›⌘⌥⇧\s].*$/, "").trim());
      await page.keyboard.press("Escape"); await page.waitForTimeout(150);
    }
    const need = ["Pin", "Settle", "Close", "Move"];
    ok("V3 menu has Pin/Settle/Close/Move for both kinds", need.every((n) => items.page.some((t) => t.startsWith(n)) && items.thread.some((t) => t.startsWith(n))), JSON.stringify(items));
  });

  await step("V4 pin toggle", async () => {
    for (const k of ["page", "thread"]) {
      const r = page.locator(`[data-section="today"] [data-row][data-kind="${k}"]`).first();
      const id = await r.getAttribute("data-id");
      await r.click(); await page.waitForTimeout(150);
      await page.keyboard.press(`${mod}+d`); await page.waitForTimeout(250);
      const s1 = await sectionOf(id);
      await page.keyboard.press(`${mod}+d`); await page.waitForTimeout(250);
      const s2 = await sectionOf(id);
      ok(`V4 Ctrl+D pins then unpins a ${k}`, s1 === "pinned" && s2 === "today", `${s1}→${s2}`);
    }
  });

  await step("V5 nest/unnest", async () => {
    const r = page.locator('[data-section="today"] [data-row]:not([data-parent])').nth(1);
    const id = await r.getAttribute("data-id");
    await r.click(); await page.waitForTimeout(150);
    await page.keyboard.press(`Alt+${mod}+ArrowRight`); await page.waitForTimeout(250);
    const p1 = await page.locator(`[data-row][data-id="${id}"]`).getAttribute("data-parent");
    await shot(page, "v2-05-nested.png", "Item nested under the one above (⌥⌘→)");
    await page.keyboard.press(`Alt+${mod}+ArrowLeft`); await page.waitForTimeout(250);
    const p2 = await page.locator(`[data-row][data-id="${id}"]`).getAttribute("data-parent");
    ok("V5 ⌥⌘→ nests, ⌥⌘← un-nests", !!p1 && !p2, `${p1}→${p2}`);
  });

  await step("V6 ask about this page", async () => {
    const pg = page.locator('[data-section="today"] [data-row][data-kind="page"]').first();
    const pid = await pg.getAttribute("data-id");
    await pg.click(); await page.waitForTimeout(200);
    await page.keyboard.press(`${mod}+l`); await page.waitForTimeout(100);
    await page.keyboard.type("summarise this page");
    await page.keyboard.press(`${mod}+Enter`); await page.waitForTimeout(400);
    const n = await page.locator(`[data-row][data-kind="thread"][data-parent="${pid}"]`).count();
    ok("V6 ⌘⏎ on a page starts a chat nested under it", n >= 1, n);
    await shot(page, "v2-06-ask-page.png", "Chat started from a page, nested under it");
  });

  await step("V7 settle after 24h", async () => {
    const before = await page.evaluate(() => ({
      today: [...document.querySelectorAll('[data-section="today"] [data-row]')].map((e) => e.dataset.id),
      pinned: [...document.querySelectorAll('[data-section="pinned"] [data-row]')].map((e) => e.dataset.id),
    }));
    const hasClock = await page.evaluate(() => typeof window.__clock?.advance === "function");
    ok("V7 window.__clock.advance exists", hasClock);
    await page.evaluate(() => window.__clock.advance(25 * 3600e3)); await page.waitForTimeout(500);
    const after = await page.evaluate(() => ({
      today: [...document.querySelectorAll('[data-section="today"] [data-row]')].map((e) => e.dataset.id),
      pinned: [...document.querySelectorAll('[data-section="pinned"] [data-row]')].map((e) => e.dataset.id),
    }));
    const cur = await currentId();
    const settled = before.today.filter((id) => !after.today.includes(id) && id !== cur);
    ok("V7 idle Today items settle after 25h", settled.length >= 2, `settled ${settled.length}: ${settled.join()}`);
    ok("V7 pinned items never settle", before.pinned.every((id) => after.pinned.includes(id)), `${before.pinned.length}→${after.pinned.length}`);
    await shot(page, "v2-07-after-24h.png", "After 25 hours: Today settled, Pinned kept");
    await page.locator("[data-library]").first().click(); await page.waitForTimeout(300);
    const lib = page.locator('[data-popover="library"]');
    const kinds = await lib.locator("[data-settled-id]").count();
    ok("V7 Library lists settled items", kinds >= settled.length, kinds);
    await shot(page, "v2-07b-library.png", "Library › Settled with tabs and chats");
    const first = lib.locator("[data-settled-id]").first();
    const sid = await first.getAttribute("data-settled-id");
    await first.getByRole("button", { name: /restore/i }).first().click(); await page.waitForTimeout(300);
    ok("V7 Restore puts it back in Today", (await sectionOf(sid)) === "today", sid);
    await page.keyboard.press("Escape");
  });

  await step("V8 drag nest", async () => {
    const src = page.locator('[data-section="today"] [data-row]:not([data-parent])').last();
    const dst = page.locator('[data-section="pinned"] [data-row]').first();
    const sid = await src.getAttribute("data-id");
    const did = await dst.getAttribute("data-id");
    await src.dragTo(dst, { targetPosition: { x: 60, y: 14 } }); await page.waitForTimeout(400);
    const par = await page.locator(`[data-row][data-id="${sid}"]`).getAttribute("data-parent").catch(() => null);
    const sec = await sectionOf(sid);
    ok("V8 dragging a Today item onto a pinned row nests it there", par === did && sec === "pinned", `${par} ${sec}`);
    await shot(page, "v2-08-drag.png", "Dragged into Pinned and nested");
  });

  ok("V9 no console errors in V2 flows", errors.length === 0, errors.join(" | "));
  await ctx.close();
}
