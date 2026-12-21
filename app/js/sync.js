// What a real engine needs from the screen beyond the demo: its chats finding their place in your layout, a chat's messages read when you open it, and saying so when the engine is away.
import { $, esc, host, plural, use } from "./util.js";
import { announce, main } from "./dom.js";
import { now } from "./clock.js";
import { addChat, addFolder, addPage, asks, folders, isChat, items, LIVE, mkAsk, N, S, space, SPACES } from "./store.js";
import { descendants, kidsOf, moveItem, nodesIn } from "./tree.js";
import { renderCol } from "./sidebar.js";
import { renderMain, threadOfCur } from "./main-view.js";
import { chatChanged, syncBlocks } from "./chat-view.js";
import { sizeComposer } from "./composer.js";
import { toast } from "./toast.js";
import { askSettled, pendingOf } from "./asks.js";
import { disconnect } from "./source/t3.js";
import { saveSoon } from "./persist.js";
import { source } from "./source/index.js";

/* where a chat goes by itself: under the chat it was forked from, to Pinned if it is pinned in T3, else to Today, or the Library once it is old. `auto` marks one you have not moved, so it can leave by itself too */
function settleIn(c) {
  const it = items[c.id] || addChat(c.id, { ...c, proj: null, section: "new" }), up = items[c.parentChat], sp = space().id;
  if (isChat(up) && LIVE(up)) moveItem(c.id, "i:" + up.id, Infinity); else moveItem(c.id, c.pinned ? `p:${sp}:` : `t:${sp}`, 0);
  it.auto = true; it.lastActive = c.lastActive || now(); // moving it is not using it
  if (it.section === "today" && !it.parent && c.status === "idle" && now() - it.lastActive >= S.after) Object.assign(it, { section: "settled", settledAt: it.lastActive, settleOp: "t3-" + c.id });
}
/* a chat that finished since you last looked at it stands out until you open it */
export const unread = (it) => !!it.fixed && it.status === "idle" && S.cur !== it.id && (it.lastActive || 0) > (it.seen || 0);
const GH = /^github\.com\/([^/]+)\/([^/]+)\/(pull|issues)\/(\d+)/;
const face = (url) => (url.startsWith("github.com") ? ["i-gh"] : /^(x|twitter)\.com/.test(url) ? ["i-x"] : [host(url).charAt(0).toUpperCase(), "#7a6a5e"]);
const pageName = (p, g) => (g ? `${g[2]} #${g[4]}` : p.title || /^github\.com\/([^/?#]+\/[^/?#]+)/.exec(p.url)?.[1] || host(p.url));
const newPage = (p, o) => { const id = "n" + ++S.seq; addPage(id, { section: "new", site: "ext", title: p.title || host(p.url), url: p.url, plain: !!p.plain, fav: face(p.url), ...o }); return id; };
/* the pages a chat opened, and its pull requests, are tabs under it, as if you had opened them there. Each comes once: one you close stays closed */
export function pagesUnder(t, pages) {
  if (!pages?.length || !isChat(t) || !LIVE(t)) return false;
  const had = (t.pagesSeen ||= []), fresh = pages.filter((p) => !had.includes(p.url)); if (!fresh.length) return false;
  for (const p of fresh) { had.push(p.url); if (kidsOf(t.id).some((k) => k.url === p.url)) continue; const g = GH.exec(p.url); moveItem(newPage(p, { title: pageName(p, g) }), "i:" + t.id, Infinity); }
  if (kidsOf(t.id).length > 4) t.collapsed = true;
  return true;
}
/* Copper's sidebar, laid into this one. The Space you use there joins the Space you are in here, so its tabs and your chats sit together; the others come as Spaces of their own. A page already here is left alone */
export function bringIn({ favourites, spaces }) {
  const had = new Set(Object.values(items).filter(LIVE).map((i) => i.url).filter(Boolean)), made = [];
  const put = (p, key, o) => { if (had.has(p.url)) return; had.add(p.url); const id = newPage(p, o); moveItem(id, key, Infinity); if (p.seen) items[id].lastActive = Math.min(p.seen, now()); made.push(id); };
  favourites.forEach((p) => put(p, "fav"));
  spaces.forEach((sp, i) => {
    let to = i ? SPACES.find((x) => x.name === sp.name) : space();
    if (!to) SPACES.push((to = { id: "sp" + ++S.seq, name: sp.name, emoji: sp.emoji, wash: sp.wash, def: null, cur: null }));
    else if (!i && to.name === "Code") Object.assign(to, { name: sp.name, emoji: sp.emoji, wash: sp.wash });
    for (const p of sp.saved) {
      let up = null;
      for (const name of p.folder) { let f = Object.values(folders).find((x) => x.space === to.id && x.parent === (up?.id || null) && x.name === name); if (!f) { f = addFolder("f" + ++S.seq, { space: to.id, parent: up?.id || null, name, color: p.color, open: !up && Object.values(folders).filter((x) => x.space === to.id && !x.parent).length < 3 }); } up = f; }
      put(p, `p:${to.id}:${up?.id || ""}`);
    }
    sp.today.forEach((p) => put(p, "t:" + to.id));
    /* tabs and chats in one order: the last used first */
    nodesIn("t:" + to.id).map((n) => n.o).sort((a, b) => b.lastActive - a.lastActive).forEach((it, k) => (it.ord = k));
  });
  renderCol(); renderMain(); saveSoon();
  toast(made.length ? `Brought in ${plural(made.length, "tab")} from Copper` : "Your Copper tabs are already here", null, { ms: 5000 });
}
/* a chat settled or archived in T3 goes to the Library with what is under it, unless you put it somewhere yourself or it is open */
function settleOut(id) {
  const it = items[id]; if (!isChat(it) || !LIVE(it) || !it.auto) return false;
  const sub = [it, ...descendants(it)]; if (sub.some((x) => x.id === S.cur)) return false;
  sub.forEach((x) => Object.assign(x, { section: "settled", settledAt: now(), settleOp: "t3-" + id })); return true;
}
/* before the first draw: the saved layout (or an empty one) and what the engine has now, put together */
export function mergeEngine({ chats, asks: open }) {
  if (!SPACES.length) SPACES.push({ id: "cc", name: "Code", emoji: "🟠", def: null, cur: null });
  const first = !Object.values(items).some((i) => i.fixed), newest = [...chats].sort((a, b) => b.lastActive - a.lastActive);
  for (const c of newest.reverse()) { if (isChat(items[c.id])) { Object.assign(items[c.id], c); if (items[c.id].section === "settled" && items[c.id].auto) settleIn(c); } else if (!c.parentChat) settleIn(c); }
  for (const c of newest) if (!items[c.id]) settleIn(c); // forks last, when the chat they came from is in place
  for (const it of Object.values(items)) if (isChat(it)) { it.msgs = []; it.tasks = []; it.loaded = false; it.synced = 0; if (it.fixed && !chats.some((c) => c.id === it.id)) it.status = "idle"; }
  for (const it of Object.values(items)) if (it.fixed && !chats.some((c) => c.id === it.id)) settleOut(it.id);
  const live = new Set(open.map((a) => a.id));
  for (const a of Object.values(asks)) if (a.state === "pending" && !live.has(a.id)) Object.assign(a, { state: "answered", final: true, draft: "" });
  for (const a of open) if (!asks[a.id] && items[a.chat]) mkAsk(a);
  for (const a of Object.values(asks)) if (a.state === "pending" && items[a.chat]) items[a.chat].status = "waiting";
  for (const it of Object.values(items)) if (it.fixed) pagesUnder(it, it.pages);
  if (first) for (const it of Object.values(items)) it.seen = it.lastActive; // nothing is news on the first day
  if (!LIVE(items[S.cur])) { const t = Object.values(items).filter((x) => LIVE(x) && isChat(x)).sort((a, b) => b.lastActive - a.lastActive)[0]; S.cur = space().cur = t?.id || null; }
}
/* a chat's messages come when you open it; from then on the source keeps them up to date */
export async function openChat(t) {
  if (!source.lazy || t.loaded || !t.fixed) return;
  t.loaded = true;
  try { const c = await source.readChat(t.id); chatChanged({ chat: t.id, ...c }); }
  catch (e) { t.loaded = false; const l = threadOfCur() === t && $(".m-load", main); if (l) l.innerHTML = `${esc(e.says || "Couldn't read this chat.")} <button type="button" class="lnk" data-reread>Try again</button>`; }
}
function arrived(c) { const it = items[c.id]; if (it && !(it.section === "settled" && it.auto)) return; settleIn(c); pagesUnder(items[c.id], c.pages); renderCol(); }
/* it did not go: the words are back in the composer, unless you have started on something else */
function unsent({ chat, text, says }) {
  const t = items[chat]; if (!isChat(t)) return;
  const i = t.msgs.findLastIndex((m) => m[0] === "you" && m[1] === text); if (i >= 0) t.msgs.splice(i, 1);
  t.status = pendingOf(t.id).length ? "waiting" : "idle";
  if (!S.drafts[t.id]) S.drafts[t.id] = text;
  renderCol(); if (threadOfCur() === t) { renderMain(); const ta = $("[data-composer]", main); if (ta) sizeComposer(ta); }
  toast(`Not sent. ${says || "Try again."}`, null, { ms: 8000 }); announce(`Not sent. ${says || ""}`); saveSoon();
}
/* a bar at the top of the main view while something is wrong, and gone when it is right again */
function bar(html) {
  let b = $("#awaybar");
  if (!html) { b?.remove(); return; }
  if (!b) { b = document.createElement("div"); b.id = "awaybar"; b.setAttribute("role", "status"); document.body.append(b); }
  if (b.dataset.h !== html) { b.dataset.h = html; b.innerHTML = html; }
}
function engineSays({ ok, says, signedOut, trouble, ask }) {
  if (trouble) { toast(trouble, null, { ms: 8000 }); if (asks[ask]) { asks[ask].state = "answered"; const t = items[asks[ask].chat]; if (t) syncBlocks(t); } return; }
  bar(ok ? "" : `<i class="sdot waiting" aria-hidden="true"></i><span>${esc(says)}</span>${signedOut ? `<button type="button" data-signin>Connect again</button>` : ""}`);
}

export function wire() {
  document.addEventListener("error", (e) => { if (e.target.matches?.(".fav img")) e.target.remove(); }, true); // no icon: the letter stays
  if (source.name !== "t3") return;
  source.on("arrived", arrived); source.on("left", ({ chat }) => { if (settleOut(chat)) renderCol(); }); source.on("unsent", unsent); source.on("engine", engineSays);
  source.on("elsewhere", () => bar(`${use("i-side", 14)}<span>Copper Code is open in another window</span><button type="button" data-here>Use it here</button>`));
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-here]")) location.reload();
    if (e.target.closest("[data-signin]")) disconnect().finally(() => location.assign("/?settings"));
    if (e.target.closest("[data-reread]")) { const t = threadOfCur(); if (t) { renderMain(); } }
  });
}
