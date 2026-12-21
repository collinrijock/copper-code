// Close, settle, reopen and restore, and the sweep that settles idle Today items.
import { $, $$, plural, short } from "./util.js";
import { kb, KS } from "./platform.js";
import { now } from "./clock.js";
import { announce, col, field, main, tree } from "./dom.js";
import { items, LIVE, N, S, space, SPACES, spIdx } from "./store.js";
import { descendants, nodesIn, place, spotOf, touch } from "./tree.js";
import { rebindText, syncProjects } from "./projects.js";
import { isActive, settlesSoon, subtreeLive } from "./lifecycle.js";
import { snapshot } from "./undo.js";
import { focusRowById, navItems, renderCol } from "./sidebar.js";
import { open, syncField, updateNav } from "./nav.js";
import { renderMain } from "./main-view.js";
import { chooseProject } from "./composer.js";
import { adoptKids } from "./create.js";
import { dropToast, toast } from "./toast.js";
import { hideHC } from "./hovercard.js";
import { drag } from "./drag.js";

function navOrder(it) { const tiles = it && it.section === "fav" && !it.parent ? $$("[data-pin]", col) : []; return [...tiles, ...navItems()].filter((e) => e.dataset.id).map((e) => e.dataset.id); }
/* one close or settle = one operation: it records exactly which items it removed, and reopen/restore brings back only those */
function settleSet(list, t) { const op = ++N.ops; list.forEach((x) => { x.section = "settled"; x.settledAt = t; x.settleOp = op; }); return op; }
function landAfter(gone, order, it, hadFocus) {
  SPACES.forEach((sp) => { if (gone.has(sp.cur)) sp.cur = null; });
  if (S.split && S.split.some((x) => gone.has(x))) S.split = null;
  if (!gone.has(S.cur)) return false;
  const i = it ? order.indexOf(it.id) : -1, par = it && items[it.parent];
  const next = (LIVE(par) ? par.id : null) || (it?.blank && LIVE(items[it.opener]) && items[it.opener].section !== "fav" ? it.opener : null) || order.slice(i + 1).find((x) => !gone.has(x) && LIVE(items[x])) || order.slice(0, Math.max(i, 0)).reverse().find((x) => !gone.has(x) && LIVE(items[x])) || null;
  S.cur = null;
  if (next) open(next, { push: false, focusRow: hadFocus });
  else { space().cur = null; renderCol(); renderMain(); syncField(true); document.title = `${space().name} · Copper Code`; if (hadFocus) navItems()[0]?.focus(); }
  return true;
}
export function closeItem(id, { settle = false } = {}) {
  const it = items[id]; if (!LIVE(it) || (settle && it.section !== "today")) return false;
  if (it.blank) adoptKids(it);
  const order = navOrder(it), undo = snapshot();
  const sub = subtreeLive(it), gone = new Set(sub.map((x) => x.id));
  const rec = Object.assign(spotOf(it), { id, title: it.title, ids: [...gone] });
  const hadFocus = col.contains(document.activeElement) && document.activeElement !== field;
  if (it.blank) delete items[id];
  else if (settle) settleSet(sub, now());
  else sub.forEach((x) => (x.section = "closed"));
  if (items[it.parent]?.active === id) items[it.parent].active = null;
  if (!landAfter(gone, order, it, hadFocus)) {
    renderCol(); renderMain();
    if (hadFocus && !col.contains(document.activeElement)) { const i = order.indexOf(id); const nx = order.slice(i + 1).find((x) => LIVE(items[x])) || order.slice(0, i).reverse().find((x) => LIVE(items[x])); if (nx) focusRowById(nx); else navItems()[0]?.focus(); }
  }
  hideHC(); updateNav();
  if (it.blank) { dropToast(); return true; }
  const n = gone.size - 1, extra = n ? ` and ${plural(n, "item")} under it` : "";
  if (settle) { toast(`Settled “${short(it.title, 34)}”${extra} · in Library`, undo); announce(`Settled ${it.title}${extra}. It's in Library › Settled.`); }
  else { S.closed.push(rec); toast(`Closed “${short(it.title, 34)}”${extra}`, () => reopen(rec)); announce(`Closed ${it.title}${extra}. ${kb(KS + "T")} reopens it.`); }
  return true;
}
export function clearToday() {
  const sp = space(), roots = nodesIn(`t:${sp.id}`).map((n) => n.o);
  if (!roots.length) { announce("Today is already clear"); return; }
  const undo = snapshot(), order = navOrder(null), t = now(), gone = new Set();
  const hadFocus = col.contains(document.activeElement) && document.activeElement !== field;
  let n = 0;
  roots.forEach((r) => { const sub = subtreeLive(r); sub.forEach((x) => gone.add(x.id)); const keep = sub.filter((x) => !x.blank); sub.filter((x) => x.blank).forEach((x) => delete items[x.id]); settleSet(keep, t); n += keep.length; });
  if (!landAfter(gone, order.filter((x) => !gone.has(x)), null, false)) { renderCol(); renderMain(); }
  if (hadFocus) { const nt = $("[data-newtab]", tree); if (nt) { navItems().forEach((x) => (x.tabIndex = -1)); nt.tabIndex = 0; nt.focus({ preventScroll: true }); } }
  hideHC(); updateNav();
  toast(`Cleared Today · ${plural(n, "item")} in Library`, undo);
  announce(`Cleared Today. ${plural(n, "item")} settled into Library › Settled. ${kb("Z")} undoes.`);
}
export function closeCurrent() {
  if (!LIVE(items[S.cur])) return;
  const inMain = main.contains(document.activeElement) || document.activeElement === document.body;
  closeItem(S.cur);
  if (inMain || document.activeElement === document.body) ($("[data-composer]", main) || main).focus({ preventScroll: true });
}
export function reopen(rec) {
  while (rec === undefined && S.closed.length && items[S.closed[S.closed.length - 1].id]?.section !== "closed") S.closed.pop();
  if (rec === undefined) rec = S.closed[S.closed.length - 1];
  if (!rec) { announce("Nothing to reopen"); return; }
  S.closed = S.closed.filter((r) => r !== rec);
  const it = items[rec.id]; if (!it || it.section !== "closed") return;
  const snap = snapshot();
  place(it, rec, { only: new Set(rec.ids || [rec.id]) });
  const ch = syncProjects();
  ch.forEach((t) => { if (t.choosing) chooseProject(t, t.proj, { quiet: true }); });
  dropToast();
  const inTree = col.contains(document.activeElement), sp0 = S.sp;
  open(rec.id, { focusRow: inTree });
  if (!inTree && (document.activeElement === document.body || !document.activeElement)) ($("[data-composer]", main) || main).focus({ preventScroll: true });
  const moved = S.sp !== sp0 ? ` · in ${space().emoji} ${space().name}` : "";
  if (ch.length || moved) { const m = `Reopened “${short(rec.title, 30)}”${moved}${ch.length ? " · " + rebindText(ch) : ""}`, u = () => { snap(); S.closed.push(rec); }; u.seal = snap.seal; toast(m, u); announce(m); }
  else announce(`Reopened ${rec.title}`);
}
export function settledOp(it) { return [it, ...descendants(it)].filter((d) => d.section === "settled" && d.settleOp === it.settleOp); }
export function restoreSettled(id) {
  const it = items[id]; if (!it || it.section !== "settled") return;
  const undo = snapshot(), set = settledOp(it), par = items[it.parent], under = LIVE(par) && !par.blank, from = SPACES[spIdx(it.space)];
  place(it, { key: under ? "i:" + par.id : `t:${space().id}`, idx: under ? Infinity : 0, section: "today" }, { only: new Set(set.map((x) => x.id)) });
  if (under) par.collapsed = false;
  set.forEach(touch);
  const ch = syncProjects();
  ch.forEach((t) => { if (t.choosing) chooseProject(t, t.proj, { quiet: true }); });
  renderCol(); renderMain({ keepPop: true }); syncField();
  const to = SPACES[spIdx(it.space)], moved = from && to && from !== to ? ` in ${to.emoji} ${to.name} · was in ${from.emoji} ${from.name}` : "";
  const m = `Restored “${short(it.title, 30)}”${set.length > 1 ? ` and ${plural(set.length - 1, "item")}` : ""} ${under ? `under “${short(par.title, 24)}”` : "to Today"}${moved}${ch.length ? " · " + rebindText(ch) : ""}`;
  toast(m, undo); announce(m);
}
export function sweep() {
  if (S.after === Infinity) return [];
  const t = now(), out = [];
  for (const it of Object.values(items)) {
    if (it.section !== "today" || it.parent || isActive(it)) continue;
    const last = Math.max(...subtreeLive(it).map((d) => d.lastActive));
    if (t - last >= S.after) out.push(it);
  }
  const undo = out.length ? snapshot() : null;
  let n = 0;
  out.forEach((it) => { const sub = subtreeLive(it); settleSet(sub, t); n += sub.length; });
  const hadSplit = !!S.split;
  if (S.split && !S.split.every((x) => LIVE(items[x]))) S.split = null;
  if (hadSplit && !S.split) { renderCol(); renderMain(); }
  if (!out.length) return out;
  renderCol(); if (!LIVE(items[S.cur])) renderMain();
  const msg = out.length === 1 ? `Settled “${short(out[0].title, 34)}”${n > 1 ? ` and ${plural(n - 1, "item")} under it` : ""} · idle, in Library` : `${plural(out.length, "idle item")} settled into Library${n > out.length ? ` (${n} with nested)` : ""}`;
  toast(msg, undo);
  announce(`${msg}. From Today to Library › Settled.`);
  return out;
}
let soonSig = "";
const sigSoon = () => Object.values(items).filter((i) => LIVE(i) && settlesSoon(i)).map((i) => i.id).join();
export const markSoon = () => { soonSig = sigSoon(); };

export function wire() {
  setInterval(() => { sweep(); const s = sigSoon(); if (s !== soonSig) { soonSig = s; if (!drag) renderCol(); } }, 30000);
}
