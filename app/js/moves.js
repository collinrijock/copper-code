// Moving items: pin, favourite, nest, reorder, move to a Space or a project, and folders. Drag, keys and menus all finish here.
import { host, plural, qOf, short } from "./util.js";
import { announce, col, field, tree } from "./dom.js";
import { addFolder, folders, isChat, isPage, items, LIVE, S, settleWord, space, SPACES, spIdx } from "./store.js";
import {
  descendants, followCur, indexIn, isDesc, keyInfo, keyOfFolder, keyOfItem, keyOfNode, moveFolder, moveItem, moveNode, nodeF, nodeI, nodesIn,
  place, reconcile, spaceNote, spotOf, touch,
} from "./tree.js";
import { rebindText, syncProjects } from "./projects.js";
import { backable } from "./lifecycle.js";
import { snapshot } from "./undo.js";
import { curNav, focusRowById, navItems, renderCol } from "./sidebar.js";
import { colShown } from "./layout.js";
import { open, reveal, syncField } from "./nav.js";
import { fixSplit, renderMain, threadOfCur } from "./main-view.js";
import { updateChrome } from "./chat-view.js";
import { chooseProject } from "./composer.js";
import { COLORS } from "./create.js";
import { toast } from "./toast.js";
import { switchSpace } from "./spaces.js";
import { hidePop } from "./popovers.js";

export function finishMove(n, undo, text, { focus = false, go = null } = {}) {
  reconcile();
  const ch = syncProjects();
  ch.forEach((t) => { if (t.choosing) chooseProject(t, t.proj, { quiet: true }); });
  const followed = followCur();
  fixSplit();
  if (followed) document.title = `${items[S.cur].title} · Copper Code`;
  if (n.t === "i") reveal(n.o); else for (let f = folders[n.o.parent]; f; f = folders[f.parent]) f.open = true;
  renderCol(); renderMain(); syncField();
  if (focus) { if (n.t === "i") focusRowById(n.o.id); else tree.querySelector(`[data-folder="${n.o.id}"]`)?.focus(); }
  const msg = [text, ch.length ? rebindText(ch) : ""].filter(Boolean).join(" · ");
  if (msg) { toast(msg, undo, { go: followed ? null : go }); announce(msg); }
}
export function togglePin(id) {
  const it = items[id]; if (!LIVE(it) || it.blank) return;
  const undo = snapshot(), spId = it.space || space().id, n = nodeI(it);
  if (it.section === "today") {
    const from = spotOf(it), key = place(it, it.pinTo, { want: "pinned", sp: spId });
    it.unpinTo = from;
    finishMove(n, undo, `Pinned${key === `p:${spId}:` ? "" : " " + placeName(key)}${spaceNote(key, spId)} · it won't settle`);
  } else if (it.section === "fav") {
    const sp = space().id, kids = descendants(it).filter((d) => d.section === "fav").length;
    moveItem(id, `p:${sp}:`, Infinity);
    finishMove(n, undo, `Moved from Favourites to Pinned${kids ? `, with ${plural(kids, "item")} under it` : ""}`);
  } else {
    place(it, it.unpinTo, { want: "today", sp: spId });
    finishMove(n, undo, S.after === Infinity ? "Moved to Today" : `Moved to Today · settles after ${settleWord()} idle`);
  }
}
export const isFavTile = (it) => it?.section === "fav" && !it.parent;
function placeName(key) {
  const inf = keyInfo(key); if (!inf) return "Today";
  if (inf.parent) return `under “${short(items[inf.parent].title, 24)}”`;
  if (inf.folder) return `in ${folders[inf.folder].name}`;
  return inf.section === "pinned" ? "in Pinned" : "in Today";
}
export function toggleFav(id) {
  const it = items[id]; if (!LIVE(it) || it.blank) return;
  const undo = snapshot(), kids = () => descendants(it).filter((d) => LIVE(d)).length;
  if (isFavTile(it)) {
    const u = it.favFrom, kept = u?.section && u.section !== "fav";
    const key = place(it, u, { want: kept ? u.section : null, fb: kept ? null : "today" });
    finishMove(nodeI(it), undo, `Removed from Favourites · back ${placeName(key)}${spaceNote(key, space().id)}`);
  } else {
    const from = spotOf(it);
    moveItem(id, "fav", Infinity); it.favFrom = from;
    const k = kids();
    finishMove(nodeI(it), undo, `Added to Favourites · in every Space${k ? ` · ${plural(k, "item")} still under it` : ""}`);
  }
}
export function nestNode(n) {
  if (n.t === "i" && isFavTile(n.o)) { announce("Favourites don't nest"); return; }
  const sibs = nodesIn(keyOfNode(n)), i = sibs.findIndex((x) => x.o === n.o), prev = sibs[i - 1];
  if (!prev) { announce("Nothing above it to nest under"); return; }
  const undo = snapshot();
  if (prev.t === "f") { moveNode(n, `p:${prev.o.space}:${prev.o.id}`, Infinity); prev.o.open = true; finishMove(n, undo, `Filed in ${prev.o.name}`); return; }
  if (n.t === "f") { announce("Folders nest only in folders"); return; }
  if (prev.o.blank) { announce("Can't nest under an empty New Tab"); return; }
  moveItem(n.o.id, "i:" + prev.o.id, Infinity); prev.o.collapsed = false;
  finishMove(n, undo, `Nested under “${short(prev.o.title)}”`);
}
export function unnestNode(n) {
  const undo = snapshot();
  if (n.t === "i" && n.o.parent && items[n.o.parent]) {
    const p = items[n.o.parent], pi = indexIn(nodeI(p));
    moveItem(n.o.id, keyOfItem(p), pi + 1); finishMove(n, undo, `Moved out of “${short(p.title)}”`); return;
  }
  const fid = n.t === "f" ? n.o.parent : n.o.section === "pinned" ? n.o.folder : null, f = folders[fid];
  if (f) { const fi = indexIn(nodeF(f)); moveNode(n, keyOfFolder(f), fi + 1); finishMove(n, undo, `Moved out of ${f.name}`); return; }
  announce("Already at the top level");
}
export function moveBy(n, d) {
  const key = keyOfNode(n), sibs = nodesIn(key), i = sibs.findIndex((x) => x.o === n.o), j = i + d;
  if (j >= 0 && j < sibs.length) { moveNode(n, key, j); finishMove(n, null, null); announce(d < 0 ? "Moved up" : "Moved down"); return; }
  const inf = keyInfo(key), undo = snapshot();
  if (inf?.parent) { const p = items[inf.parent], pi = indexIn(nodeI(p)); moveItem(n.o.id, keyOfItem(p), d < 0 ? pi : pi + 1); finishMove(n, undo, `Moved out of “${short(p.title)}”`); return; }
  if (inf?.folder) { const f = folders[inf.folder], fi = indexIn(nodeF(f)); moveNode(n, keyOfFolder(f), d < 0 ? fi : fi + 1); finishMove(n, undo, `Moved out of ${f.name}`); return; }
  announce(d < 0 ? "Already at the top" : "Already at the bottom");
}
export function moveToSpace(n, si) {
  const to = SPACES[si]; if (!to) return;
  const undo = snapshot(), follow = n.t === "i" && (S.cur === n.o.id || isDesc(S.cur, n.o.id));
  const title = n.t === "f" ? n.o.name : n.o.title;
  if (n.t === "f") moveFolder(n.o.id, `p:${to.id}:`, Infinity);
  else if (n.o.section === "pinned") moveItem(n.o.id, `p:${to.id}:`, Infinity);
  else moveItem(n.o.id, `t:${to.id}`, 0);
  if (follow) { S.sp = si; to.cur = S.cur; }
  const go = follow ? null : () => { if (n.t === "f") { switchSpace(si, { focus: false }); const el = tree.querySelector(`[data-folder="${n.o.id}"]`); if (el && colShown()) { navItems().forEach((x) => (x.tabIndex = -1)); el.tabIndex = 0; el.focus(); } } else open(n.o.id, { focusRow: colShown() }); };
  finishMove(n, undo, `Moved “${short(title, 30)}” to ${to.emoji} ${to.name}`, { go });
  if (follow) open(S.cur, { push: false, focusRow: col.contains(document.activeElement) });
  else if (!col.contains(document.activeElement) || document.activeElement === document.body) (curNav() || field).focus({ preventScroll: true });
}
export function moveToProject(id, fid) {
  const it = items[id], f = folders[fid]; if (!LIVE(it) || !f) return;
  const undo = snapshot(), follow = S.cur === id || isDesc(S.cur, id);
  moveItem(id, `p:${f.space}:${f.id}`, Infinity); f.open = true;
  if (follow && f.space !== space().id) S.sp = spIdx(f.space);
  finishMove(nodeI(it), undo, isPage(it) ? `Saved as a ${f.name} bookmark` : `Filed in ${f.name}`, { focus: col.contains(document.activeElement) });
  if (follow) { renderMain(); syncField(); }
}
export function newFolderFrom(id) {
  const it = items[id]; if (!LIVE(it)) return;
  const undo = snapshot(), spId = it.space || space().id;
  let key = `p:${spId}:`, idx = Infinity;
  if (!it.parent && it.section === "pinned") { key = keyOfItem(it); idx = indexIn(nodeI(it)); }
  const inf = keyInfo(key);
  const f = addFolder("f" + ++S.seq, { space: spId, parent: inf.folder, name: "New folder", color: COLORS[Object.keys(folders).length % COLORS.length] });
  moveFolder(f.id, key, idx);
  moveItem(id, `p:${spId}:${f.id}`, 0);
  S.renaming = f.id;
  finishMove(nodeI(it), undo, "New folder · type a name, then set its project from ⋯");
}
export function newSubfolder(pid) {
  const p = folders[pid]; if (!p) return;
  const undo = snapshot();
  const f = addFolder("f" + ++S.seq, { space: p.space, parent: p.id, name: "New folder", color: p.color });
  moveFolder(f.id, `p:${p.space}:${p.id}`, Infinity); p.open = true;
  S.renaming = f.id; hidePop(false);
  finishMove(nodeF(f), undo, `New sub-folder in ${p.name} · uses its project`);
}
export function deleteFolder(fid) {
  const f = folders[fid]; if (!f) return;
  const undo = snapshot(), key = keyOfFolder(f), at = indexIn(nodeF(f)), kids = nodesIn(`p:${f.space}:${f.id}`);
  kids.forEach((k, i) => moveNode(k, key, at + 1 + i));
  delete folders[fid]; SPACES.forEach((s) => { if (s.def === fid) s.def = null; });
  for (const t of Object.values(items)) if (isChat(t) && t.proj === fid) t.proj = null;
  reconcile();
  const ch = syncProjects();
  ch.forEach((t) => { if (t.choosing) chooseProject(t, t.proj, { quiet: true }); });
  renderCol(); renderMain(); syncField();
  toast(`Removed folder ${f.name}${kids.length ? ` · kept ${plural(kids.length, "item")}` : ""}${ch.length ? " · " + rebindText(ch) : ""}`, undo);
}
export function backToPinned(id) {
  const it = items[id]; if (!backable(it)) return;
  const undo = snapshot({ content: [id] });
  Object.assign(it, { url: it.pinnedUrl, title: it.pinnedTitle || host(it.pinnedUrl), site: it.pinnedSite || it.site, fav: it.pinnedFav || it.fav, q: qOf(it.pinnedUrl) }); touch(it);
  renderCol(); renderMain(); syncField();
  toast(`Back to ${short(it.title, 34)}`, undo);
}
export function applyBinding(f, before) {
  const ch = [];
  for (const t of Object.values(items)) if (isChat(t) && LIVE(t) && t.proj === f.id && (t.dir !== f.repo || t.machine !== f.machine)) { t.dir = f.repo; t.machine = f.machine; ch.push(t); }
  ch.push(...syncProjects());
  renderCol(); const t = threadOfCur(); if (t) updateChrome(t);
  if (ch.length) toast(rebindText(ch), before); else toast(`${f.name} now points at ${f.repo} on ${f.machine}`, before);
}
