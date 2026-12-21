// Clicks and keys in the column.
import { $ } from "./util.js";
import { announce, field, onRows, tree } from "./dom.js";
import { folders, items, S, spIdx } from "./store.js";
import { isDesc, kidsOf } from "./tree.js";
import { backable } from "./lifecycle.js";
import { kidsWord } from "./labels.js";
import { focusRowById, navItems, renderCol } from "./sidebar.js";
import { afterNav } from "./layout.js";
import { open } from "./nav.js";
import { beginAddProject, newTab, startThread } from "./create.js";
import { clearToday, closeItem } from "./close.js";
import { backToPinned } from "./moves.js";
import { switchSpace } from "./spaces.js";
import { togglePop } from "./popovers.js";
import { quietHC } from "./hovercard.js";
import { askNext } from "./ask-card.js";

function toggleKids(id, collapse) {
  const t = items[id]; t.collapsed = collapse;
  if (collapse && S.cur && isDesc(S.cur, id)) open(id, { push: false });
  renderCol(); focusRowById(id);
  announce(`${t.title}: ${kidsWord(t)} ${collapse ? "collapsed" : "expanded"}`);
}
export function toggleFolder(fid, val) {
  const f = folders[fid]; if (!f) return;
  f.open = val === undefined ? !f.open : val;
  renderCol();
  const el = tree.querySelector(`[data-folder="${fid}"]`); if (el) { navItems().forEach((x) => (x.tabIndex = -1)); el.tabIndex = 0; el.focus(); }
  announce(`${f.name} ${f.open ? "expanded" : "collapsed"}`);
}

export function wire() {
  onRows("click", (e) => {
    if (e.target.closest("input")) return;
    const cl = e.target.closest("[data-close]"); if (cl) { e.stopPropagation(); closeItem(cl.closest("[data-row]").dataset.id); return; }
    const bp = e.target.closest("[data-backpin]"); if (bp) { backToPinned(bp.closest("[data-row]").dataset.id); return; }
    const tw = e.target.closest("[data-twisty]"); if (tw) { const id = tw.closest("[data-row]").dataset.id; toggleKids(id, !items[id].collapsed); return; }
    const fi = e.target.closest("[data-folderinfo]"); if (fi) { const el = fi.closest("[data-folder]"); togglePop("folder", el); return; }
    const f = e.target.closest("[data-folder]"); if (f) { toggleFolder(f.dataset.folder); return; }
    if (e.target.closest("[data-clear]")) { clearToday(); return; }
    if (e.target.closest("[data-newtab]")) { newTab(); return; }
    if (e.target.closest("[data-startthread]")) { startThread(); return; }
    if (e.target.closest("[data-addproject]")) { beginAddProject(); return; }
    const r = e.target.closest("[data-row]"); if (r) { quietHC(r); open(r.dataset.id, { focusRow: true }); afterNav(); }
  });
  onRows("dblclick", (e) => { const f = e.target.closest("[data-folder] .fn"); if (f) { S.renaming = f.closest("[data-folder]").dataset.folder; renderCol(); } });
  onRows("mousedown", (e) => { if (e.button === 1 && e.target.closest("[data-row]")) e.preventDefault(); });
  onRows("auxclick", (e) => { const r = e.target.closest("[data-row]"); if (r && e.button === 1) { e.preventDefault(); closeItem(r.dataset.id); } });
  onRows("keydown", (e) => {
    if (e.target.matches("input")) return;
    const el = e.target.closest("[data-nav]"); if (!el) return;
    if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.key === "ArrowLeft" && backable(items[el.dataset.id])) { e.preventDefault(); const id = el.dataset.id; backToPinned(id); focusRowById(id); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const list = navItems(), i = list.indexOf(el);
    const go = (n) => { const t = list[Math.max(0, Math.min(list.length - 1, n))]; if (t) { list.forEach((x) => (x.tabIndex = -1)); t.tabIndex = 0; t.focus(); t.scrollIntoView({ block: "nearest" }); } };
    const id = el.dataset.id, fid = el.dataset.folder, it = items[id];
    switch (e.key) {
      case "ArrowDown": e.preventDefault(); go(i + 1); break;
      case "ArrowUp": e.preventDefault(); if (i === 0) field.focus(); else go(i - 1); break;
      case "Home": e.preventDefault(); go(0); break;
      case "End": e.preventDefault(); go(list.length - 1); break;
      case "F2": if (fid) { e.preventDefault(); S.renaming = fid; renderCol(); } break;
      case "Enter": case " ":
        e.preventDefault();
        if (fid) toggleFolder(fid);
        else if (el.matches("[data-newtab]")) newTab();
        else if (el.matches("[data-clear]")) clearToday();
        else if (el.matches("[data-startthread]")) startThread();
        else if (el.matches("[data-addproject]")) beginAddProject();
        else { open(id, { focusRow: true }); afterNav(); }
        break;
      case "Backspace": case "Delete": if (id) { e.preventDefault(); closeItem(id); } break;
      case "ArrowLeft":
        e.preventDefault();
        if (fid) { if (folders[fid].open) toggleFolder(fid, false); else if (folders[fid].parent) go(list.indexOf(tree.querySelector(`[data-folder="${folders[fid].parent}"]`))); }
        else if (it && kidsOf(id).length && !it.collapsed) toggleKids(id, true);
        else if (it?.parent) focusRowById(it.parent);
        else if (it?.folder && it.section === "pinned") go(list.indexOf(tree.querySelector(`[data-folder="${it.folder}"]`)));
        break;
      case "ArrowRight":
        e.preventDefault();
        if (fid) { if (!folders[fid].open) toggleFolder(fid, true); else go(i + 1); }
        else if (it && kidsOf(id).length) { if (it.collapsed) toggleKids(id, false); else go(i + 1); }
        break;
    }
  });
  $("#favs").addEventListener("click", (e) => { const p = e.target.closest("[data-pin]"); if (p) { quietHC(p); open(p.dataset.id); afterNav(); } });
  $("#chips").addEventListener("click", (e) => { const c = e.target.closest("[data-space]"); if (c) switchSpace(spIdx(c.dataset.space)); });
  $("#spname").addEventListener("click", (e) => { if (e.target.closest("#needs")) askNext({ anim: true, skipNote: true }); });
}
