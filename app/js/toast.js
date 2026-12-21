// The toast and its Undo.
import { $, $$, esc } from "./util.js";
import { AKS, kb } from "./platform.js";
import { after, cancel } from "./clock.js";
import { announce, dock, main, palwrap } from "./dom.js";
import { S } from "./store.js";
import { popEl } from "./popovers.js";
import { menuEl } from "./menu.js";

/* One at a time. If it goes away with its Undo unused (it ran out, or another toast took its place), whoever owns it hears: an answer becomes final there and then, and the next toast says so */
let toastTimer = 0, toastClk = 0, toastGone = null, toastRet = null, toastTabbed = false, zTyped = new Set();
function clearToast(used = false) {
  const d = $(".toast"), g = toastGone;
  if (d?.contains(document.activeElement)) backFromToast();
  d?.remove(); clearTimeout(toastTimer); cancel(toastClk); S.undo = null; S.undoAsk = null; toastGone = null;
  return (!used && g && g()) || "";
}
export function dropToast() { const was = clearToast(); if (was) announce(was); }
export function runUndo() { const u = S.undo; if (!u) return false; clearToast(true); u(); return true; }
export function toast(text, undo, { label = "Undo", go = null, goLabel = "Go there", ms = 6000, ask = null, gone = null, pane = false } = {}) {
  const was = clearToast();
  undo?.seal?.();
  S.undo = undo || null; S.undoAsk = (undo && ask) || null; toastGone = gone; toastTabbed = false; toastRet = null; zTyped = new Set();
  const d = document.createElement("div");
  d.className = "toast"; d.setAttribute("role", "status"); if (pane) d.dataset.pane = "1";
  d.innerHTML = `<span class="tt">${esc(text)}</span>${was ? `<span class="tf">${esc(was)}</span>` : ""}${go ? `<button id="tgo">${esc(goLabel)}</button>` : ""}${undo ? `<button id="undo" aria-keyshortcuts="${AKS}+Z" title="Undo · ${kb("Z")}${ask ? ", or Tab to reach it" : ""}">${esc(label)}${ask ? ` <kbd aria-hidden="true">${kb("Z")}</kbd>` : ""}</button>` : ""}`;
  document.body.appendChild(d); placeToast(); toastKey();
  if (undo) $("#undo").onclick = runUndo;
  if (go) $("#tgo").onclick = () => { d.remove(); clearTimeout(toastTimer); cancel(toastClk); go(); };
  if (ask) toastClk = after(ms, () => { if (document.contains(d)) clearToast(); }); // an ask's Undo window runs on the clock, like the answer it belongs to
  else toastTimer = setTimeout(() => { if (document.contains(d)) clearToast(); }, ms);
}
/* ⌘Z belongs to the text box you are in. The one exception: an ask's Undo is showing and that box has not changed since. Then ⌘Z pulls the reply back and your text stays as it is */
const zKey = (el) => el.dataset.hk || el;
export const zRuns = (el) => !!S.undo && (!el?.closest?.("input, textarea") || (!!S.undoAsk && !zTyped.has(zKey(el))));
function toastKey() { const k = $(".toast #undo kbd"); if (k) k.hidden = !zRuns(document.activeElement); }
/* and one Tab from wherever you are reaches that Undo; Tab again goes back */
function backFromToast() { const r = toastRet; toastRet = null; (r && r !== document.body && document.contains(r) && r.offsetParent !== null ? r : main).focus({ preventScroll: true }); }
/* the toast sits above whatever is at the bottom of the main view (composer, Ask bar, Back to pinned page, drive pill). The driving toast is centred in the pane you drive, not across the seam */
export function placeToast() {
  const d = $(".toast"); if (!d) return;
  const tops = $$(".cmp, .plain, .botbar > *, .askbar, .pinchip, .drive, .hb, .pz", main).filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.bottom > innerHeight - 160).map((r) => r.top);
  if (dock.firstElementChild) tops.push(dock.getBoundingClientRect().top);
  d.style.bottom = tops.length ? Math.max(78, Math.round(innerHeight - Math.min(...tops) + 12)) + "px" : "";
  const pn = d.dataset.pane && S.drive ? main.querySelector(`[data-tab="${S.drive.tab}"]`) : null, pr = pn?.getBoundingClientRect();
  if (pr?.width) { const half = d.offsetWidth / 2 + 12; d.style.left = Math.round(Math.max(half, Math.min(pr.left + pr.width / 2, innerWidth - half))) + "px"; } else d.style.left = "";
}

export function wire() {
  document.addEventListener("input", (e) => { if (S.undoAsk && e.target.matches?.("input, textarea")) { zTyped.add(zKey(e.target)); toastKey(); } }, true); // typed, dictated or undone: the box has changed
  document.addEventListener("focusin", toastKey);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || e.metaKey || e.ctrlKey || e.altKey) return;
    const b = $(".toast #undo"); if (!b || !S.undoAsk || !palwrap.hidden || popEl || menuEl) return;
    if (document.activeElement === b) { e.preventDefault(); e.stopPropagation(); backFromToast(); return; }
    if (e.shiftKey || toastTabbed) return;
    e.preventDefault(); e.stopPropagation(); toastTabbed = true; toastRet = document.activeElement; b.focus({ preventScroll: true });
  }, true);
  addEventListener("resize", placeToast);
}
