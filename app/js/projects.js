// Projects follow the item: a chat runs where its pinned folder is bound.
import { folders, isChat, items, LIVE } from "./store.js";
import { keyInfo, kidsOf, nodesIn, rootOf } from "./tree.js";

export function boundFolder(fid) { for (let f = folders[fid]; f; f = folders[f.parent]) if (f.repo) return f; return null; }
export function folderAt(key) {
  const inf = keyInfo(key); if (!inf) return null;
  if (inf.parent) { const r = rootOf(items[inf.parent]); return r.section === "pinned" && r.folder ? boundFolder(r.folder) : null; }
  return inf.folder ? boundFolder(inf.folder) : null;
}
/* an engine that runs a chat where it started: filing it elsewhere moves its row, not its work */
function effProj(t) { if (t.fixed) return t.proj; const r = rootOf(t); if (r.section === "pinned" && r.folder) { const f = boundFolder(r.folder); if (f) return f.id; } return t.proj; }
export function bindChat(t, fid) { const f = folders[fid]; if (!f || t.fixed) return; t.proj = fid; t.dir = f.repo; t.machine = f.machine; }
export function syncProjects() {
  const ch = [];
  for (const t of Object.values(items)) {
    if (!isChat(t) || !LIVE(t)) continue;
    const p = effProj(t);
    if (p && p !== t.proj && folders[p]) { bindChat(t, p); ch.push(t); }
  }
  return ch;
}
export const projOf = (t) => folders[t.proj] || null;
export const needsProject = (t) => !t.proj && !t.dir;
export function projName(t) { const f = projOf(t); return t.fixed && t.project ? t.project : f ? f.name : t.dir ? t.dir.split("/").pop() : "No project"; }
export function rebindText(ch) { const f = projOf(ch[0]); return ch.length === 1 ? `Now runs in ${f.name} on ${f.machine}` : `${ch.length} chats now run in ${f.name} on ${f.machine}`; }
export function foldersInOrder(spId) { const out = []; const walk = (key, d) => nodesIn(key).forEach((n) => { if (n.t === "f") { out.push([n.o, d]); walk(`p:${spId}:${n.o.id}`, d + 1); } }); walk(`p:${spId}:`, 0); return out; }
export function folderStats(f) {
  let chats = 0, pages = 0;
  const walkI = (it) => { isChat(it) ? chats++ : pages++; kidsOf(it.id).forEach(walkI); };
  const walk = (fid) => nodesIn(`p:${f.space}:${fid}`).forEach((n) => (n.t === "f" ? walk(n.o.id) : walkI(n.o)));
  walk(f.id);
  return { chats, pages };
}
