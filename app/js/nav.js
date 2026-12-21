// Opening an item, the field's text, and Back, Forward and Reload.
import { $, host } from "./util.js";
import { now } from "./clock.js";
import { field } from "./dom.js";
import { folders, isChat, items, LIVE, S, space, spIdx } from "./store.js";
import { rootOf, touch } from "./tree.js";
import { focusRowById, renderCol } from "./sidebar.js";
import { renderMain } from "./main-view.js";
import { dropBlank } from "./create.js";
import { hideSuggest } from "./results.js";
import { hideHC } from "./hovercard.js";
import { pageCan, pageGo } from "./pages.js";

export function fieldLabel() { const it = items[S.cur]; if (!LIVE(it)) return ""; return isChat(it) ? it.title : it.blank ? "" : host(it.url); }
export function syncField(force) {
  if (document.activeElement !== field) { field.value = fieldLabel(); return; }
  if (!force) return;
  field.value = fieldLabel(); hideSuggest(); field.select();
}
export function reveal(it) {
  for (let p = items[it.parent]; p; p = items[p.parent]) p.collapsed = false;
  const r = rootOf(it); if (r.section === "pinned") for (let f = folders[r.folder]; f; f = folders[f.parent]) f.open = true;
}
export function open(id, { push = true, focusRow = false } = {}) {
  const it = items[id]; if (!LIVE(it)) return;
  if (S.cur && S.cur !== id && items[S.cur]?.blank) dropBlank(S.cur);
  if (it.space && it.section !== "fav" && it.space !== space().id) S.sp = spIdx(it.space);
  reveal(it);
  if (S.split && !S.split.includes(id)) S.split = null;
  if (push && S.cur && S.cur !== id) { S.hist.push(S.cur); S.fut = []; }
  S.cur = id;
  if (it.section !== "fav") space().cur = id;
  if (it.parent && items[it.parent]) items[it.parent].active = id;
  if (it.fixed) it.seen = now(); else touch(it); // a real chat's time is its last message, not your last look
  renderCol(); renderMain(); syncField(true); hideHC();
  if (focusRow) focusRowById(id);
  document.title = `${it.title} · Copper Code`;
  updateNav();
}
export function updateNav() { $("#back").disabled = !pageCan(-1) && !S.hist.some((h) => LIVE(items[h])); $("#fwd").disabled = !pageCan(1) && !S.fut.some((h) => LIVE(items[h])); }

export function wire() {
  $("#back").onclick = () => { if (pageGo(-1)) return; while (S.hist.length) { const id = S.hist.pop(); if (LIVE(items[id])) { S.fut.push(S.cur); open(id, { push: false }); return; } } };
  $("#fwd").onclick = () => { if (pageGo(1)) return; while (S.fut.length) { const id = S.fut.pop(); if (LIVE(items[id])) { S.hist.push(S.cur); open(id, { push: false }); return; } } };
  $("#reload").onclick = () => { if (pageGo(0)) return; const v = $("#main .site, #main .pagefull, #main .blankpage"); if (v) { v.classList.remove("reload"); void v.offsetWidth; v.classList.add("reload"); } };
}
