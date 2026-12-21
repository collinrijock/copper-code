// The main view: a chat, a page, a chat with its tab beside it, or the split view.
import { $, esc, host, short, use } from "./util.js";
import { md } from "./md.js";
import { AKS, KA, kb } from "./platform.js";
import { AG, PICKS } from "./catalog.js";
import { main } from "./dom.js";
import { isChat, isPage, items, LIVE, S, space } from "./store.js";
import { kidsOf, nodesIn, rootOf } from "./tree.js";
import { backable } from "./lifecycle.js";
import { iconHTML } from "./labels.js";
import { updateNarrowMain } from "./layout.js";
import { chatView } from "./chat-view.js";
import { placeToast } from "./toast.js";
import { hidePop, popTrigger } from "./popovers.js";
import { renderDock, replyEl } from "./ask-card.js";
import { CD, cdAway, D, dictStop } from "./voice.js";
import { decorateDrive } from "./drive.js";
import { source } from "./source/index.js";
import { saveSoon } from "./persist.js";
import { inShell, livePage, placePages } from "./pages.js";

/* what a tab shows: the source draws its pages, until the desktop window has real ones */
export const siteHTML = (p) => (inShell ? livePage(p) : source.web.html(p));
export function threadOfCur() { const it = items[S.cur]; if (!LIVE(it)) return null; return isChat(it) ? it : isChat(items[it.parent]) ? items[it.parent] : null; }
export function sidePage(t) {
  if (source.lazy && !inShell) return null; // with no real pages to show, a chat keeps the whole width; its tabs open from their rows
  const pages = kidsOf(t.id).filter(isPage);
  if (pages.length) return pages.includes(items[t.active]) ? items[t.active] : pages[0];
  const p = items[t.parent]; return isPage(p) && LIVE(p) && !p.blank ? p : null;
}
export function renderMain(o) { drawMain(o); placePages(); }
function drawMain({ keepPop = false } = {}) {
  saveSoon();
  const it = items[S.cur];
  const ae = document.activeElement, keep = ae?.matches?.("[data-composer]"), keepHb = ae?.matches?.("[data-hb-note]"), keepBlk = ae?.matches?.("[data-askp] .ak-rp") ? [ae.dataset.hk, ae.selectionStart, ae.selectionEnd] : null;
  if (!keepPop || (popTrigger && main.contains(popTrigger))) hidePop(false);
  if (!LIVE(it)) {
    S.cur = null;
    const sp = space(), none = !nodesIn(`p:${sp.id}:`).length && !nodesIn(`t:${sp.id}`).length;
    main.innerHTML = `<div class="view"><div class="blankpage"><div class="in"><b>${sp.emoji} ${esc(sp.name)}</b>${none ? "Nothing here yet." : "Nothing open."}<div class="ways" style="margin-top:12px"><button class="btn" data-startthread>${use("i-plus", 14)}Start a chat</button></div></div></div></div>`;
    renderDock(); placeToast(); dropStale();
    return;
  }
  if (inSplit()) splitView(it);
  else if (isChat(it)) chatView(it, null);
  else if (isChat(items[it.parent])) chatView(items[it.parent], it);
  else pageView(it);
  updateNarrowMain(); decorateDrive(keepHb); renderDock(); placeToast();
  if (keep) { const ta = $("[data-composer]", main); if (ta) { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); } }
  if (keepBlk) { const ta = replyEl(keepBlk[0]); if (ta) { ta.focus({ preventScroll: true }); ta.setSelectionRange(keepBlk[1], keepBlk[2]); } }
  dropStale();
}
/* after the main view is redrawn: a mic whose field is gone stops listening, and a countdown whose ask has no reply on screen stops (its ask says "Not sent" when you are back) */
function dropStale() {
  if (D.on && !document.contains(D.el)) dictStop();
  if (CD.on && !replyEl(CD.ask)) cdAway();
}
export const pinchipHTML = (it) => (backable(it) ? `<button class="pinchip" data-backpin="${it.id}" aria-keyshortcuts="Alt+ArrowLeft" title="Back to pinned page · ${KA}← on its row">${use("i-back", 13)}<span>Back to pinned page</span><span class="m">${esc(it.pinnedTitle || host(it.pinnedUrl))}</span></button>` : "");
const hereNow = (x) => { const it = items[x]; if (!LIVE(it)) return false; const r = rootOf(it); return r.section === "fav" || r.space === space().id; };
export const inSplit = () => !!S.split && S.split.includes(S.cur) && S.split.every(hereNow);
export function fixSplit() { if (S.split && !S.split.every(hereNow)) S.split = null; }
function splitView(it) {
  const o = items[S.split.find((x) => x !== it.id)], front = `<div class="pane front" id="panef"></div>`;
  main.innerHTML = `<div class="view splitv"><div class="splitbar" role="group" aria-label="Split view"><span class="sl">Split view · ${esc(short(items[S.split[0]].title, 34))} and ${esc(short(items[S.split[1]].title, 34))}</span><button data-unsplit aria-keyshortcuts="${AKS}+Backslash" title="Close split view · ${kb("\\")}">${use("i-close", 12)}<span>Close split</span><kbd>${kb("\\")}</kbd></button></div>
    <div class="panes">${S.split[0] === it.id ? front + peekHTML(o) : peekHTML(o) + front}</div></div>`;
  const host = $("#panef", main);
  if (isChat(it)) chatView(it, null, host, true); else pageView(it, host);
}
function peekHTML(o) {
  const body = isChat(o) ? `<div class="peekchat">${o.msgs.filter((m) => m[0] === "you" || m[0] === "agent").slice(-3).map(([w, x]) => `<div class="m-${w === "you" ? "you" : "agent md"}">${w === "you" ? esc(x) : md(x)}</div>`).join("")}</div>` : `<div class="site">${o.blank ? "" : siteHTML(o)}</div>`;
  return `<section class="pane peek" aria-label="Other side of the split: ${esc(o.title)}"><button class="peekgo" data-openid="${o.id}" aria-label="Switch to ${esc(o.title)}" title="Switch to this side · ${kb("[")} / ${kb("]")}">${iconHTML(o, 14)}<span>${esc(o.title)}</span></button>${body}</section>`;
}
function pageView(it, host = main) {
  if (it.blank) { host.innerHTML = `<div class="view">${blankHTML()}</div>`; return; }
  const chats = kidsOf(it.id).filter(isChat);
  host.innerHTML = `<div class="view" data-tab="${it.id}"><div class="pagefull">${siteHTML(it)}</div>
    <div class="botbar">${pinchipHTML(it)}<div class="askbar">${chats.length ? `<button class="askchip" data-openid="${chats[0].id}" aria-label="Open chat about this page: ${esc(chats[0].title)}">${use(AG[chats[0].agent].icon, 13)}<span>${esc(chats[0].title)}</span>${chats.length > 1 ? `<span class="m">+${chats.length - 1}</span>` : ""}</button>` : ""}<button class="askchip pri" data-askpage="${it.id}" aria-keyshortcuts="${AKS}+Enter">${use("i-plus", 13)}<span>Ask about this page</span><kbd>${kb("⏎")}</kbd></button></div></div></div>`;
}
function blankHTML() {
  const p = PICKS[S.pick];
  return `<div class="blankpage"><div class="in"><b>New Tab</b><div class="ways"><span>Type a URL and press <kbd class="k">⏎</kbd> to go</span><span>Type words to find tabs and chats, or search the web</span><span>Press <kbd class="k">${kb("⏎")}</kbd> to ask ${esc(AG[p.agent].short)} ${esc(p.model)}</span></div></div></div>`;
}
