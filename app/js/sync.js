// What a real engine needs from the screen beyond the demo: its chats finding their place in your layout, a chat's messages read when you open it, and saying so when the engine is away.
import { $, esc, use } from "./util.js";
import { announce, main } from "./dom.js";
import { now } from "./clock.js";
import { addChat, asks, isChat, items, LIVE, mkAsk, N, S, space, SPACES } from "./store.js";
import { descendants, kidsOf, moveItem } from "./tree.js";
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
/* Today, in the order it matters: who needs you, who is working, then the rest, newest first. A row's group is its own state or that of anything under it */
const RANK = { waiting: 0, working: 1 };
export function groupToday(nodes) {
  if (!source.lazy) return null;
  const rank = (it) => Math.min(isChat(it) ? RANK[it.choosing ? "waiting" : it.status] ?? 2 : 2, ...kidsOf(it.id).map(rank)), groups = [["Needs you", []], ["Working", []], ["Recent", []]];
  for (const n of nodes) groups[rank(n.o)][1].push(n);
  return groups.filter(([, l]) => l.length);
}
/* one that just finished leads Recent, unless you placed it yourself */
export function toTop(it) { if (it.auto && it.section === "today" && !it.parent) it.ord = Math.min(0, ...Object.values(items).filter((x) => x.section === "today").map((x) => x.ord)) - 1; }
/* a chat that finished since you last looked at it stands out until you open it */
export const unread = (it) => !!it.fixed && it.status === "idle" && S.cur !== it.id && (it.lastActive || 0) > (it.seen || 0);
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
function arrived(c) { const it = items[c.id]; if (it && !(it.section === "settled" && it.auto)) return; settleIn(c); renderCol(); }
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
  if (source.name !== "t3") return;
  source.on("arrived", arrived); source.on("left", ({ chat }) => { if (settleOut(chat)) renderCol(); }); source.on("unsent", unsent); source.on("engine", engineSays);
  source.on("elsewhere", () => bar(`${use("i-side", 14)}<span>Copper Code is open in another window</span><button type="button" data-here>Use it here</button>`));
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-here]")) location.reload();
    if (e.target.closest("[data-signin]")) disconnect().finally(() => location.assign("/?settings"));
    if (e.target.closest("[data-reread]")) { const t = threadOfCur(); if (t) { renderMain(); } }
  });
}
