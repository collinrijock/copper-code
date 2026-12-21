// Drag: nest, reorder, pin or unpin across the divider, file into folders, drop on a Space chip.
import { $, $$, esc, short } from "./util.js";
import { announce, col, dline, ghost, rowHosts, tree } from "./dom.js";
import { folders, isChat, items, LIVE, S, settleWord, space, SPACES, spIdx } from "./store.js";
import { descendants, folderWithin, isDesc, keyInfo, keyOfNode, moveNode, nodesIn, spotOf } from "./tree.js";
import { folderAt } from "./projects.js";
import { snapshot } from "./undo.js";
import { folderIcon, iconHTML } from "./labels.js";
import { finishMove, moveToSpace } from "./moves.js";
import { hidePop } from "./popovers.js";
import { HCSEL, hideHC } from "./hovercard.js";
import { closeMenu, nodeOfEl, selOfEl } from "./menu.js";

export let drag = null;
let eatClick = 0, eatSels = [];
export function cancelDrag() { if (!drag) return; if (drag.on) endDragUI(drag); drag = null; announce("Drag cancelled"); }
function startDrag() {
  drag.on = true; hideHC(); closeMenu(false); hidePop(false);
  document.body.classList.add("dragging"); drag.el.classList.add("dragsrc");
  const o = drag.n.o;
  ghost.innerHTML = `<span class="gt">${drag.n.t === "f" ? folderIcon(o) : iconHTML(o)}<span>${esc(short(drag.n.t === "f" ? o.name : o.title, 30))}</span></span><span class="gh"></span>`;
  ghost.hidden = false;
}
function endDragUI(d) {
  document.body.classList.remove("dragging"); d.el.classList.remove("dragsrc");
  ghost.hidden = true; dline.hidden = true;
  $$(".drop-in").forEach((x) => x.classList.remove("drop-in"));
}
function rowKids(el) { const g = el.nextElementSibling; return g && (g.matches(".kids,.fgroup")) && !g.hidden && g.querySelector("[data-row],[data-folder]"); }
function dropTarget(x, y) {
  const el = document.elementFromPoint(x, y); if (!el) return null;
  const n = drag.n, isF = n.t === "f", from = isF ? n.o.space : n.o.space;
  const chip = el.closest("[data-space]");
  if (chip) { const si = spIdx(chip.dataset.space); if (SPACES[si].id === from || (!isF && n.o.section === "fav")) return null; return { kind: "space", si, box: chip }; }
  if (!col.contains(el)) return null;
  const sp = space().id;
  if (el.closest("#favs")) {
    if (isF) return null;
    const pin = el.closest("[data-pin]"), favs = nodesIn("fav").filter((m) => m.o !== n.o);
    let idx = favs.length;
    if (pin && pin.dataset.id !== n.o.id) { const r = pin.getBoundingClientRect(); idx = favs.findIndex((m) => m.o.id === pin.dataset.id) + (x > r.left + r.width / 2 ? 1 : 0); }
    return { kind: "key", key: "fav", idx, box: $("#favs") };
  }
  const tEl = el.closest("[data-row],[data-folder]");
  if (tEl && rowHosts.some((h) => h.contains(tEl))) {
    const tn = nodeOfEl(tEl); if (!tn || tn.o === n.o) return null;
    if (!isF && tn.t === "i" && isDesc(tn.o.id, n.o.id)) return null;
    if (isF && tn.t === "f" && folderWithin(tn.o.id, n.o.id)) return null;
    const r = tEl.getBoundingClientRect(), fy = (y - r.top) / r.height;
    let zone = fy < 0.28 ? "before" : fy > 0.72 ? "after" : "in";
    if (zone === "in" && ((isF && tn.t === "i") || (tn.t === "i" && tn.o.blank))) zone = fy < 0.5 ? "before" : "after";
    if (zone === "in") return tn.t === "f" ? { kind: "key", key: `p:${tn.o.space}:${tn.o.id}`, idx: Infinity, box: tEl } : { kind: "key", key: "i:" + tn.o.id, idx: Infinity, box: tEl };
    if (zone === "after" && rowKids(tEl)) {
      if (tn.t === "f") return { kind: "key", key: `p:${tn.o.space}:${tn.o.id}`, idx: 0, line: [r, 14] };
      if (!isF) return { kind: "key", key: "i:" + tn.o.id, idx: 0, line: [r, 22] };
    }
    const key = keyOfNode(tn); if (isF && !key.startsWith("p:")) return null;
    const sibs = nodesIn(key).filter((m) => m.o !== n.o), ti = sibs.findIndex((m) => m.o === tn.o);
    return { kind: "key", key, idx: zone === "before" ? ti : ti + 1, line: [r, 0, zone === "before"] };
  }
  if (el.closest("[data-newtab], .divider") && !el.closest(".favkids")) { if (isF) return null; const t = tree.querySelector('[data-section="today"]'), r = $("[data-newtab]", tree).getBoundingClientRect(); return { kind: "key", key: `t:${sp}`, idx: 0, line: [r, 0, false], box: t }; }
  const sec = el.closest("[data-section]");
  if (sec?.dataset.section === "pinned") return { kind: "key", key: `p:${sp}:`, idx: Infinity, box: sec };
  if (sec?.dataset.section === "today" || el.closest("#scroll")) { if (isF) return { kind: "key", key: `p:${sp}:`, idx: Infinity, box: tree.querySelector('[data-section="pinned"]') }; return { kind: "key", key: `t:${sp}`, idx: Infinity, box: tree.querySelector('[data-section="today"]') }; }
  return null;
}
function dropHint(t) {
  if (!t) return "Can't drop here";
  const n = drag.n;
  if (t.kind === "space") { const s = SPACES[t.si]; return `Move to ${s.emoji} ${s.name}`; }
  const inf = keyInfo(t.key), same = keyOfNode(n) === t.key;
  let s = inf.section === "fav" ? "Add to Favourites" : inf.parent ? `Nest under “${short(items[inf.parent].title, 20)}”` : inf.folder ? `File in ${folders[inf.folder].name}` : inf.section === "pinned" ? "Pin" : n.o.section === "today" ? "Move in Today" : "Unpin to Today";
  if (same && !inf.parent) s = "Move here";
  if (n.t === "i") {
    const f = inf.section === "pinned" || inf.parent ? folderAt(t.key) : null;
    const chats = [n.o, ...descendants(n.o)].filter((c) => isChat(c) && LIVE(c));
    if (f && chats.some((c) => c.proj !== f.id)) s += ` · runs in ${f.name}`;
    else if (inf.section === "today" && n.o.section !== "today" && S.after !== Infinity) s += ` · settles after ${settleWord()} idle`;
  }
  return s;
}
function setTarget(t) {
  drag.tgt = t;
  $$(".drop-in").forEach((x) => x.classList.remove("drop-in"));
  dline.hidden = true;
  if (t?.box) t.box.classList.add("drop-in");
  if (t?.line) { const [r, indent, top] = t.line; dline.hidden = false; dline.style.left = r.left + 6 + indent + "px"; dline.style.width = Math.max(40, r.width - 12 - indent) + "px"; dline.style.top = (top ? r.top - 1 : r.bottom) - 1 + "px"; }
  $(".gh", ghost).textContent = dropHint(t);
  ghost.classList.toggle("no", !t);
}
export function performDrop(n, t) {
  if (t.kind === "space") { moveToSpace(n, t.si); return; }
  const undo = snapshot(), before = n.t === "i" ? n.o.section : "pinned", inf = keyInfo(t.key), same = keyOfNode(n) === t.key;
  const from = n.t === "i" ? spotOf(n.o) : null;
  if (!moveNode(n, t.key, t.idx)) return;
  if (from && inf.section === "fav" && !inf.parent && !(before === "fav" && from.key === "fav")) n.o.favFrom = from;
  if (inf.parent) items[inf.parent].collapsed = false;
  if (inf.folder) folders[inf.folder].open = true;
  let text = null;
  if (inf.section === "fav" && before !== "fav") text = "Added to Favourites · in every Space";
  else if (inf.section === "pinned" && before !== "pinned") text = inf.folder ? `Pinned in ${folders[inf.folder].name} · it won't settle` : "Pinned · it won't settle";
  else if (inf.section === "today" && before !== "today") text = S.after === Infinity ? "Moved to Today" : `Moved to Today · settles after ${settleWord()} idle`;
  else if (inf.parent && !same) text = `Nested under “${short(items[inf.parent].title)}”`;
  else if (inf.folder && !same) text = `Filed in ${folders[inf.folder].name}`;
  finishMove(n, undo, text, { focus: true });
}

export function wire() {
  col.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || drag || S.renaming) return;
    if (e.target.closest("[data-close],[data-folderinfo],[data-backpin],[data-twisty],input,.empty")) return;
    const el = e.target.closest(HCSEL); if (!el) return;
    const n = nodeOfEl(el); if (!n || n.o.blank) return;
    drag = { el, n, x0: e.clientX, y0: e.clientY, on: false, tgt: null };
  });
  addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (!drag.on) { if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5) return; startDrag(); }
    ghost.style.left = e.clientX + "px"; ghost.style.top = e.clientY + "px";
    setTarget(dropTarget(e.clientX, e.clientY));
  });
  addEventListener("pointerup", (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.on) return;
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(HCSEL);
    eatSels = [selOfEl(d.el), under && col.contains(under) ? selOfEl(under) : null].filter(Boolean);
    endDragUI(d); eatClick = performance.now() + 300;
    if (d.tgt) performDrop(d.n, d.tgt);
  });
  addEventListener("pointercancel", () => { if (drag?.on) endDragUI(drag); drag = null; });
  document.addEventListener("click", (e) => {
    if (performance.now() >= eatClick) return;
    const el = e.target.closest?.(HCSEL);
    if (el && col.contains(el) && eatSels.some((s) => el.matches(s))) { e.stopPropagation(); e.preventDefault(); eatClick = 0; }
  }, true);
}
