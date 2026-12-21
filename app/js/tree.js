// The organisation: where every item and folder sits, every move, and the one way back that every restore path uses.
import { pick } from "./util.js";
import { now } from "./clock.js";
import { folders, isChat, isPage, items, KEPT, LIVE, S, space, SPACES, spIdx } from "./store.js";

/* containers: every item and folder lives in exactly one keyed container
   "fav" · "t:<space>" (Today) · "p:<space>:<folder|>" (Pinned) · "i:<item>" (nested under an item) */
export function keyOfItem(it) {
  if (it.parent) return "i:" + it.parent;
  if (it.section === "fav") return "fav";
  if (it.section === "today") return "t:" + it.space;
  if (it.section === "pinned") return `p:${it.space}:${it.folder || ""}`;
  return "x:" + it.section;
}
/* only the first ":" of a key (and, in Pinned, the one after the Space) is ours: an engine's own ids may hold more */
function keyParts(key) {
  const s = String(key || ""), i = s.indexOf(":"), k = i < 0 ? s : s.slice(0, i), rest = i < 0 ? undefined : s.slice(i + 1);
  if (k !== "p" || rest === undefined) return [k, rest];
  const j = rest.indexOf(":"); return j < 0 ? [k, rest] : [k, rest.slice(0, j), rest.slice(j + 1)];
}
export const keyOfFolder = (f) => `p:${f.space}:${f.parent || ""}`;
export const nodeI = (o) => ({ t: "i", o }), nodeF = (o) => ({ t: "f", o });
export const keyOfNode = (n) => (n.t === "f" ? keyOfFolder(n.o) : keyOfItem(n.o));
export function keyInfo(key) {
  const [k, a, b] = keyParts(key);
  if (k === "i") { const p = items[a]; return p ? { parent: a, section: p.section, space: p.space, folder: null } : null; }
  if (k === "fav") return { parent: null, section: "fav", space: null, folder: null };
  if (k === "t") return spIdx(a) >= 0 ? { parent: null, section: "today", space: a, folder: null } : null;
  if (k === "p") return spIdx(a) >= 0 && (!b || folders[b]) ? { parent: null, section: "pinned", space: a, folder: b || null } : null;
  return null;
}
/* a redraw asks what is in every container. indexed() reads the store once and answers all of them from that; nothing may move while it runs */
let IX = null;
export function indexed(fn) {
  if (IX) return fn();
  IX = { nodes: new Map(), kids: new Map() };
  const put = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  try {
    for (const it of Object.values(items)) { if (it.parent) put(IX.kids, it.parent, it); if (LIVE(it)) put(IX.nodes, keyOfItem(it), nodeI(it)); }
    for (const f of Object.values(folders)) put(IX.nodes, keyOfFolder(f), nodeF(f));
    for (const l of IX.nodes.values()) l.sort((a, b) => a.o.ord - b.o.ord);
    for (const l of IX.kids.values()) l.sort((a, b) => a.ord - b.ord);
    return fn();
  } finally { IX = null; }
}
export function nodesIn(key) {
  if (IX) return (IX.nodes.get(key) || []).slice();
  const out = [];
  for (const it of Object.values(items)) if (LIVE(it) && keyOfItem(it) === key) out.push(nodeI(it));
  if (key.startsWith("p:")) for (const f of Object.values(folders)) if (keyOfFolder(f) === key) out.push(nodeF(f));
  return out.sort((a, b) => a.o.ord - b.o.ord);
}
export const kidsOf = (id) => nodesIn("i:" + id).map((n) => n.o);
export const allKids = (id) => IX ? (IX.kids.get(id) || []).slice() : Object.values(items).filter((i) => i.parent === id).sort((a, b) => a.ord - b.ord);
export function descendants(it) { const out = []; const walk = (x) => allKids(x.id).forEach((k) => { out.push(k); walk(k); }); walk(it); return out; }
export function rootOf(it) { while (it.parent && items[it.parent]) it = items[it.parent]; return it; }
export function isDesc(a, b) { for (let x = items[a]; x && x.parent; x = items[x.parent]) if (x.parent === b) return true; return false; }
export function folderWithin(a, b) { for (let f = folders[a]; f; f = folders[f.parent]) if (f.id === b) return true; return false; }
export const indexIn = (n) => nodesIn(keyOfNode(n)).findIndex((x) => x.o === n.o);
const clampIdx = (i, n) => Math.max(0, Math.min(i, n));
export function touch(it) { if (it) it.lastActive = now(); }
/* a kept page keeps its bookmark through every move except into Today; there it is parked in pinTo, and re-pinning brings it back */
const PIN_META = ["pinnedUrl", "pinnedTitle", "pinnedSite", "pinnedFav"];
function keepUrl(x, sec) {
  if (!isPage(x) || x.blank) return;
  if (KEPT(sec) && !x.pinnedUrl) Object.assign(x, x.pinTo?.meta || { pinnedUrl: x.url, pinnedTitle: x.title, pinnedSite: x.site, pinnedFav: x.fav });
  if (sec === "today" && x.pinnedUrl) { x.pinTo = Object.assign({}, x.pinTo, { meta: pick(x, PIN_META) }); PIN_META.forEach((k) => delete x[k]); }
}
/* the subtree that moves with an item: kids that shared its old section (and, for reopen/restore, only that operation's ids) */
function carry(it, oldSec, only) {
  const out = [];
  const walk = (x) => allKids(x.id).forEach((d) => { if (d.section !== oldSec || (only && !only.has(d.id))) return; Object.assign(d, { section: x.section, space: x.space, folder: null }); out.push(d); walk(d); });
  walk(it);
  return out;
}
export function moveItem(id, key, idx = Infinity, only = null) {
  const it = items[id], inf = keyInfo(key);
  if (!it || !inf) return false;
  if (inf.parent && (inf.parent === id || isDesc(inf.parent, id) || items[inf.parent].blank)) return false;
  const oldSec = it.section, was = LIVE(it) ? spotOf(it) : null;
  const sibs = nodesIn(key).filter((n) => n.o !== it);
  Object.assign(it, { parent: inf.parent, section: inf.section, space: inf.space, folder: inf.folder });
  const moved = [it, ...carry(it, oldSec, only)];
  if (oldSec === "pinned" && inf.section === "today") it.pinTo = Object.assign({}, it.pinTo, was);
  moved.forEach((m) => keepUrl(m, inf.section));
  delete it.unpinTo; delete it.favFrom; delete it.auto;
  if (KEPT(inf.section)) moved.forEach((m) => delete m.pinTo);
  if (inf.section === "today" && oldSec !== "today") moved.forEach(touch);
  if (inf.section !== "settled") moved.forEach((m) => { delete m.settledAt; delete m.settleOp; });
  sibs.splice(clampIdx(idx, sibs.length), 0, nodeI(it));
  sibs.forEach((n, i) => (n.o.ord = i));
  return true;
}
function setFolderSpace(f, sp) {
  f.space = sp;
  for (const it of Object.values(items)) if (!it.parent && it.section === "pinned" && it.folder === f.id) { it.space = sp; descendants(it).forEach((d) => (d.space = sp)); }
  for (const g of Object.values(folders)) if (g.parent === f.id) setFolderSpace(g, sp);
}
export function moveFolder(fid, key, idx = Infinity) {
  const f = folders[fid], inf = keyInfo(key);
  if (!f || !inf || inf.section !== "pinned" || inf.parent) return false;
  if (inf.folder && folderWithin(inf.folder, fid)) return false;
  const sibs = nodesIn(key).filter((n) => n.o !== f);
  f.parent = inf.folder;
  if (f.space !== inf.space) { SPACES.forEach((s) => { if (s.def === fid) s.def = null; }); setFolderSpace(f, inf.space); }
  sibs.splice(clampIdx(idx, sibs.length), 0, nodeF(f));
  sibs.forEach((n, i) => (n.o.ord = i));
  return true;
}
export const moveNode = (n, key, idx) => (n.t === "f" ? moveFolder(n.o.id, key, idx) : moveItem(n.o.id, key, idx));
/* one way back: every restore path (⌘D, ⌘⇧T, Undo, Library, Favourites, ⌘K) goes through place()
   A saved spot is { key, idx, section }. It is read against the state now, never trusted as it was:
   a folder key follows the folder to whatever Space it is in, a parent key needs a live parent,
   and anything stale falls back by section (Pinned → the chat's project folder → Pinned root; Today → Today). */
export function spotOf(it) { return { key: keyOfItem(it), idx: indexIn(nodeI(it)), section: it.section }; }
function resolveSpot(it, saved, { want = null, sp = null, fb = null } = {}) {
  const home = sp || space().id, idx = saved?.idx ?? Infinity;
  const [k, a, b] = keyParts(saved?.key);
  let key = null;
  if (k === "i") { const p = items[a]; if (LIVE(p) && !p.blank && a !== it.id && !isDesc(a, it.id)) key = "i:" + a; }
  else if (k === "p") key = b ? (folders[b] ? `p:${folders[b].space}:${b}` : null) : spIdx(a) >= 0 ? `p:${a}:` : null;
  else if (k === "t") key = spIdx(a) >= 0 && (!sp || a === sp) ? "t:" + a : null;
  else if (k === "fav") key = "fav";
  const inf = key && keyInfo(key);
  if (inf && (!want || inf.section === want)) return { key, idx };
  const sec = want || fb || saved?.section || "today";
  if (sec === "fav") return { key: "fav", idx: Infinity };
  if (sec === "pinned") { const f = isChat(it) && folders[it.proj]; return f ? { key: `p:${f.space}:${f.id}`, idx: Infinity } : { key: `p:${home}:`, idx: Infinity }; }
  return { key: `t:${home}`, idx: 0 };
}
export function place(it, saved, opts = {}) {
  let at = resolveSpot(it, saved, opts);
  if (!moveItem(it.id, at.key, at.idx, opts.only || null)) { at = { key: `t:${opts.sp || space().id}`, idx: 0 }; moveItem(it.id, at.key, 0, opts.only || null); }
  reconcile();
  return at.key;
}
/* children follow their parent; a root sits in a container that exists. Run after every restore, so items made after an Undo snapshot land with their parent */
export function reconcile() {
  for (let again = true; again; ) {
    again = false;
    for (const it of Object.values(items)) {
      if (!LIVE(it)) continue;
      if (it.parent && !items[it.parent]) it.parent = null;
      if (it.parent && !LIVE(items[it.parent])) {
        const p = items[it.parent];
        Object.assign(it, { section: p.section, space: p.space, folder: null, settledAt: p.settledAt, settleOp: p.settleOp });
        if (p.section === "closed") S.closed.forEach((r) => { if (r.ids?.includes(p.id) && !r.ids.includes(it.id)) r.ids.push(it.id); });
        again = true; continue;
      }
      if (!it.parent && it.section === "pinned" && it.folder && !folders[it.folder]) moveItem(it.id, resolveSpot(it, null, { want: "pinned", sp: spIdx(it.space) >= 0 ? it.space : null }).key);
      if (!it.parent && it.section === "pinned" && it.folder && folders[it.folder].space !== it.space) it.space = folders[it.folder].space;
    }
  }
  const walk = (x) => allKids(x.id).forEach((d) => { if (!LIVE(d)) return; Object.assign(d, { section: x.section, space: x.space, folder: null }); keepUrl(d, x.section); walk(d); });
  Object.values(items).filter((r) => LIVE(r) && !r.parent).forEach(walk);
}
/* when the open item ends up in another Space, the window follows it there, so the sidebar and the main view agree */
export function followCur() {
  const c = items[S.cur]; if (!LIVE(c) || c.section === "fav") return false;
  const r = rootOf(c), i = spIdx(r.space);
  if (i < 0 || i === S.sp) return false;
  S.sp = i; space().cur = S.cur; return true;
}
export const spaceNote = (key, from) => { const inf = keyInfo(key), s = inf && inf.section !== "fav" ? SPACES[spIdx(inf.space)] : null; return s && from && s.id !== from ? ` · in ${s.emoji} ${s.name}` : ""; };
