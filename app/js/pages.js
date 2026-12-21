// Real web pages, in the desktop window. Each open tab has one live page. They sit in a layer of their own over the main view, each laid on its tab's pane, because the main view is drawn afresh all the time and a page must never be.
import { $, $$, esc, host } from "./util.js";
import { announce, field, main } from "./dom.js";
import { addPage, isChat, isPage, items, LIVE, S, space } from "./store.js";
import { indexIn, keyOfItem, moveItem, nodeI } from "./tree.js";
import { renderCol } from "./sidebar.js";
import { open, syncField, updateNav } from "./nav.js";
import { renderMain } from "./main-view.js";
import { askAbout, newTab, startThread } from "./create.js";
import { toast } from "./toast.js";
import { saveSoon } from "./persist.js";
import { fullUrl } from "./source/t3.js";
import { source } from "./source/index.js";

export const inShell = !!window.shell && !!source.lazy; // the sample keeps its pretend pages
const live = new Map(), KEEP = 12; // id → { el, url, ready, seen, failed }
const layer = () => $("#pages") || main.insertAdjacentElement("afterend", Object.assign(document.createElement("div"), { id: "pages" }));
export const livePage = (p) => `<div class="livepage" data-live="${esc(p.id)}">${live.get(p.id)?.failed ? `<div><b>Couldn't open ${esc(host(p.url))}</b><p>${esc(live.get(p.id).failed)}</p><button type="button" class="btn" data-relive="${esc(p.id)}">Try again</button></div>` : ""}</div>`;
const strip = (u) => u.replace(/^https?:\/\//, "").replace(/^([^/?#]+)\/$/, "$1");
const byGuest = (n) => { for (const [id, v] of live) try { if (v.el.getWebContentsId() === n) return id; } catch (e) {} return null; };
export const current = () => { const it = items[S.cur]; return isPage(it) ? live.get(it.id) : null; };

let soon = 0; const colSoon = () => { clearTimeout(soon); soon = setTimeout(() => { renderCol(); syncField(); saveSoon(); }, 120); };
function make(it) {
  const el = document.createElement("webview"), v = { el, url: it.url, seen: performance.now(), failed: "", ready: false };
  el.setAttribute("partition", "persist:pages"); el.setAttribute("allowpopups", ""); el.src = fullUrl(it.url, it.plain); live.set(it.id, v); layer().append(el);
  const went = (e) => {
    if (e.isMainFrame === false || !/^https?:/.test(e.url)) return; const p = items[it.id]; if (!p) return;
    const first = !v.ready && p.url === v.url && p.pinnedUrl === p.url; v.url = p.url = strip(e.url); p.plain = e.url.startsWith("http:"); if (first) p.pinnedUrl = p.url; // where a saved address leads the first time is its address
    v.ready = true; if (v.failed) { v.failed = ""; if (S.cur === it.id) renderMain(); } updateNav(); colSoon();
  };
  el.addEventListener("did-navigate", went); el.addEventListener("did-navigate-in-page", went);
  el.addEventListener("page-title-updated", (e) => { const p = items[it.id]; if (p && e.title && p.title !== e.title) { p.title = e.title; if (S.cur === it.id) document.title = `${e.title} · Copper Code`; colSoon(); } });
  el.addEventListener("page-favicon-updated", (e) => { const p = items[it.id], u = e.favicons?.find((x) => x.startsWith("https:")); if (p && u && u.length < 500) { p.icon = u; colSoon(); } });
  el.addEventListener("did-fail-load", (e) => { if (!e.isMainFrame || e.errorCode === -3) return; v.failed = /NAME_NOT_RESOLVED/.test(e.errorDescription) ? "There's no site at that address." : /INTERNET_DISCONNECTED/.test(e.errorDescription) ? "You're offline." : /REFUSED/.test(e.errorDescription) ? "Nothing is answering there." : `It answered with ${e.errorDescription || e.errorCode}.`; if (main.querySelector(`[data-live="${CSS.escape(it.id)}"]`)) renderMain(); });
  el.addEventListener("focus", () => document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))); // a click in a page closes what is open over it
  return v;
}
/* after the main view is drawn: every pane that shows a page gets it, the rest wait out of sight, and the oldest of those are let go (their tabs stay) */
export function placePages() {
  if (!inShell) return;
  const shown = new Set();
  $$("[data-live]", main).forEach((slot) => {
    const it = items[slot.dataset.live]; if (!isPage(it) || it.blank) return;
    let v = live.get(it.id) || make(it); shown.add(it.id); v.seen = performance.now(); watch.observe(slot);
    if (v.url !== it.url) { v.url = it.url; v.failed = ""; v.el.loadURL(fullUrl(it.url, it.plain)).catch(() => {}); } // sent somewhere from the field
    const r = slot.getBoundingClientRect(); Object.assign(v.el.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" }); v.el.classList.toggle("on", r.width > 0 && !v.failed);
  });
  for (const [id, v] of live) { if (!shown.has(id)) v.el.classList.remove("on"); if (!LIVE(items[id])) drop(id); }
  const idle = [...live].filter(([id, v]) => { try { return !shown.has(id) && !v.el.isCurrentlyAudible(); } catch (e) { return !shown.has(id); } }).sort((a, b) => a[1].seen - b[1].seen);
  while (live.size > KEEP && idle.length) drop(idle.shift()[0]);
  if (finding && finding !== S.cur) endFind();
}
const drop = (id) => { live.get(id)?.el.remove(); live.delete(id); };
const watch = new ResizeObserver(() => placePages());

/* a page's own back and forward come first, then the sidebar's */
export const pageCan = (dir) => { const v = current(); try { return !!v?.ready && (dir < 0 ? v.el.canGoBack() : v.el.canGoForward()); } catch (e) { return false; } };
export function pageGo(dir) { const v = current(); if (!v || (dir && !pageCan(dir))) return false; try { dir < 0 ? v.el.goBack() : dir > 0 ? v.el.goForward() : v.el.reload(); } catch (e) { return false; } return true; }

/* a page opened another: it lands right after the one it came from, under the same chat if it was under one */
function openTab({ url, from = null, back = false }) {
  const by = items[from ? byGuest(from) : S.cur], id = "n" + ++S.seq, u = strip(url);
  addPage(id, { section: "new", site: "ext", title: host(u), url: u, plain: url.startsWith("http:"), fav: [host(u).charAt(0).toUpperCase(), "#7a6a5e"] });
  if (isChat(by) && LIVE(by)) moveItem(id, "i:" + by.id, Infinity);
  else if (isPage(by) && LIVE(by) && by.section !== "fav" && (by.parent || by.section === "today")) moveItem(id, keyOfItem(by), indexIn(nodeI(by)) + 1);
  else moveItem(id, "t:" + space().id, 0);
  if (back) { renderCol(); saveSoon(); announce("Opened in a new tab"); } else open(id);
}
/* find in page */
let finding = null;
function find() {
  const v = current(); if (!v) return; let b = $("#findbar");
  if (!b) {
    b = document.createElement("div"); b.id = "findbar"; b.setAttribute("role", "search"); b.innerHTML = `<input type="text" aria-label="Find in page" placeholder="Find in page" autocomplete="off" spellcheck="false"><span></span><button type="button" aria-label="Close">esc</button>`; document.body.append(b);
    const inp = $("input", b), go = (next, fwd = true) => { const c = current(); if (!c) return; if (inp.value) c.el.findInPage(inp.value, { findNext: next, forward: fwd }); else c.el.stopFindInPage("clearSelection"); };
    inp.addEventListener("input", () => go(true)); $("button", b).onclick = endFind;
    b.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); endFind(); } if (e.key === "Enter") { e.preventDefault(); go(false, !e.shiftKey); } });
  }
  if (!v.finds) { v.finds = true; v.el.addEventListener("found-in-page", (e) => { const s = $("#findbar span"); if (s) s.textContent = e.result.matches ? `${e.result.activeMatchOrdinal} of ${e.result.matches}` : "None"; }); }
  finding = S.cur; const s = main.getBoundingClientRect(); b.style.right = innerWidth - s.right + 16 + "px"; $("input", b).focus(); $("input", b).select();
}
function endFind() { const v = live.get(finding); try { v?.el.stopFindInPage("keepSelection"); v?.el.focus(); } catch (e) {} finding = null; $("#findbar")?.remove(); }

export function wire() {
  if (!window.shell) return;
  document.documentElement.dataset.shell = window.shell.mac ? "mac" : "other";
  addEventListener("resize", placePages);
  main.addEventListener("click", (e) => { const b = e.target.closest("[data-relive]"); if (b) { drop(b.dataset.relive); renderMain(); } });
  window.shell.on((type, d) => {
    if (type === "full") { document.documentElement.toggleAttribute("data-full", d); return; }
    if (type === "copy") { navigator.clipboard.writeText(d).then(() => toast("Copied the link", null, { ms: 2000 }), () => {}); return; }
    if (type === "key") { // one of the app's own keys, pressed in a page: it acts as if pressed here
      if (d.key.toLowerCase() === "f" && !d.alt) { find(); return; }
      window.focus(); document.activeElement?.blur?.();
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: d.key, code: d.code, metaKey: d.meta, ctrlKey: d.ctrl, shiftKey: d.shift, altKey: d.alt, bubbles: true, cancelable: true })); return;
    }
    if (type === "menu") {
      const v = current(); if (d === "newtab") newTab(); else if (d === "newchat") startThread(); else if (d === "find") find(); else if (d === "reload") pageGo(0);
      else if (v) try { v.el.setZoomLevel(d === "actual" ? 0 : Math.max(-4, Math.min(5, v.el.getZoomLevel() + (d === "in" ? 0.5 : -0.5)))); } catch (e) {} return;
    }
    if (!inShell) { if (type === "open") toast("Connect T3 Code to open pages here", null, { ms: 4000 }); return; }
    if (type === "open") openTab(d);
    if (type === "ask") { const id = byGuest(d.from); if (id) askAbout(id, "", d.text); }
  });
}
