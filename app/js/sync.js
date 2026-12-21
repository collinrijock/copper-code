// What a real engine needs from the screen beyond the demo: its chats finding their place in your layout, a chat's messages read when you open it, and saying so when the engine is away.
import { $, esc, use } from "./util.js";
import { announce, main } from "./dom.js";
import { now } from "./clock.js";
import { addChat, addFolder, asks, folders, isChat, items, LIVE, mkAsk, N, S, space, SPACES } from "./store.js";
import { moveItem } from "./tree.js";
import { COLORS } from "./create.js";
import { renderCol } from "./sidebar.js";
import { renderMain, threadOfCur } from "./main-view.js";
import { chatChanged, syncBlocks } from "./chat-view.js";
import { sizeComposer } from "./composer.js";
import { toast } from "./toast.js";
import { askSettled, pendingOf } from "./asks.js";
import { disconnect } from "./source/t3.js";
import { saveSoon } from "./persist.js";
import { source } from "./source/index.js";

/* the folder a project has in the sidebar, made the first time the project needs one */
export function folderFor(dir, name, sp = space().id) {
  const f = Object.values(folders).find((x) => x.repo === dir); if (f) return f;
  return addFolder("f" + ++S.seq, { space: sp, name: name || dir.split("/").pop(), color: COLORS[Object.keys(folders).length % COLORS.length], repo: dir });
}
/* a chat the layout has not seen: pinned in T3, it goes to its project's folder; recent, to Today; older, to the Library */
function settleIn(c) {
  const f = Object.values(folders).find((x) => x.repo === c.dir), sp = f?.space || space().id;
  const it = addChat(c.id, { ...c, proj: f?.id || null, section: "new" });
  if (c.pinned) { const g = f || folderFor(c.dir, c.project); it.proj = g.id; moveItem(c.id, `p:${g.space}:${g.id}`, Infinity); }
  else { moveItem(c.id, `t:${sp}`, 0); if (now() - it.lastActive >= S.after && c.status === "idle") Object.assign(it, { section: "settled", settledAt: it.lastActive, settleOp: "t3-" + c.id }); }
  if (c.lastActive) it.lastActive = c.lastActive; // moving it is not using it
}
/* before the first draw: the saved layout (or an empty one) and what the engine has now, put together */
export function mergeEngine({ chats, asks: open }) {
  if (!SPACES.length) SPACES.push({ id: "cc", name: "Code", emoji: "🟠", def: null, cur: null });
  for (const c of [...chats].sort((a, b) => a.lastActive - b.lastActive)) { if (isChat(items[c.id])) Object.assign(items[c.id], c); else settleIn(c); }
  for (const it of Object.values(items)) if (isChat(it)) { it.msgs = []; it.tasks = []; it.loaded = false; it.synced = 0; if (it.fixed && !chats.some((c) => c.id === it.id)) it.status = "idle"; }
  const live = new Set(open.map((a) => a.id));
  for (const a of Object.values(asks)) if (a.state === "pending" && !live.has(a.id)) Object.assign(a, { state: "answered", final: true, draft: "" });
  for (const a of open) if (!asks[a.id] && items[a.chat]) mkAsk(a);
  for (const a of Object.values(asks)) if (a.state === "pending" && items[a.chat]) items[a.chat].status = "waiting";
  if (!LIVE(items[S.cur])) { const t = Object.values(items).filter((x) => LIVE(x) && isChat(x)).sort((a, b) => b.lastActive - a.lastActive)[0]; S.cur = space().cur = t?.id || null; }
}
/* a chat's messages come when you open it; from then on the source keeps them up to date */
export async function openChat(t) {
  if (!source.lazy || t.loaded || !t.fixed) return;
  t.loaded = true;
  try { const c = await source.readChat(t.id); chatChanged({ chat: t.id, ...c }); }
  catch (e) { t.loaded = false; const l = threadOfCur() === t && $(".m-load", main); if (l) l.innerHTML = `${esc(e.says || "Couldn't read this chat.")} <button type="button" class="lnk" data-reread>Try again</button>`; }
}
function arrived(c) { if (items[c.id]) return; settleIn(c); renderCol(); }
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
  source.on("arrived", arrived); source.on("unsent", unsent); source.on("engine", engineSays);
  source.on("elsewhere", () => bar(`${use("i-side", 14)}<span>Copper Code is open in another window</span><button type="button" data-here>Use it here</button>`));
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-here]")) location.reload();
    if (e.target.closest("[data-signin]")) disconnect().finally(() => location.assign("/?settings"));
    if (e.target.closest("[data-reread]")) { const t = threadOfCur(); if (t) { renderMain(); } }
  });
}
