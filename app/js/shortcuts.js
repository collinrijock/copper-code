// Global keys.
import { $$ } from "./util.js";
import { announce, col, field, hc, palwrap } from "./dom.js";
import { isPage, items, LIVE, S, SPACES } from "./store.js";
import { nodeI } from "./tree.js";
import { ensureCol, isNarrow, setCol } from "./layout.js";
import { askAbout, newTab } from "./create.js";
import { closeCurrent, reopen } from "./close.js";
import { runUndo, zRuns } from "./toast.js";
import { histStep } from "./text-undo.js";
import { moveBy, nestNode, togglePin, unnestNode } from "./moves.js";
import { closePalette, openPalette } from "./palette.js";
import { switchSpace } from "./spaces.js";
import { stepIn, stepOut, unsplit } from "./split.js";
import { backToDetails, hidePop, openFootPop, popEl, popName, popSub } from "./popovers.js";
import { HCSEL, hideHC } from "./hovercard.js";
import { menuEl, nodeOfEl } from "./menu.js";
import { cancelDrag, drag } from "./drag.js";

function kbTarget() {
  const el = document.activeElement?.closest?.(HCSEL);
  if (el && col.contains(el)) return nodeOfEl(el);
  return LIVE(items[S.cur]) ? nodeI(items[S.cur]) : null;
}

export function wire() {
  document.addEventListener("keydown", (e) => {
    if (drag && e.key === "Escape") { e.preventDefault(); cancelDrag(); return; }
    const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
    const typing = !!e.target.closest?.("input, textarea");
    if (mod && e.shiftKey && k === "t") { e.preventDefault(); closePalette(false); hidePop(false); reopen(); return; }
    if (mod && !e.shiftKey && k === "w") { e.preventDefault(); closePalette(false); hidePop(false); closeCurrent(); return; }
    if (mod && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key)) { e.preventDefault(); if (SPACES[+e.key - 1]) { closePalette(false); switchSpace(+e.key - 1); } return; }
    if (mod && k === "k") { e.preventDefault(); palwrap.hidden ? openPalette() : closePalette(); return; }
    if (mod && k === "t") { e.preventDefault(); newTab(); return; }
    if (mod && e.shiftKey && !e.altKey && k === "l") { e.preventDefault(); if (popName === "library") hidePop(); else openFootPop("library"); return; }
    if (mod && k === "l") { e.preventDefault(); closePalette(false); ensureCol(); field.focus(); return; }
    if (mod && !e.altKey && !e.shiftKey && (e.key === "\\" || e.code === "Backslash")) { e.preventDefault(); unsplit(); return; }
    if (mod && !e.altKey && !e.shiftKey && (e.key === "[" || e.code === "BracketLeft") && palwrap.hidden && !popEl && !menuEl) { e.preventDefault(); stepOut(); return; }
    if (mod && !e.altKey && !e.shiftKey && (e.key === "]" || e.code === "BracketRight") && palwrap.hidden && !popEl && !menuEl) { e.preventDefault(); stepIn(); return; }
    if (mod && !e.altKey && k === "z") { // the app's Undo, or the undo of the text box you are in: never the browser's own, which reaches across boxes
      e.preventDefault();
      const box = e.target.closest?.("input, textarea");
      if (!e.shiftKey && palwrap.hidden && !popEl && !menuEl && zRuns(e.target)) runUndo(); else if (box) histStep(box, e.shiftKey ? 1 : -1);
      return;
    }
    if (!typing && palwrap.hidden && !popEl && !menuEl) {
      if (mod && e.altKey && /^Arrow(Up|Down|Left|Right)$/.test(e.key)) {
        e.preventDefault(); const n = kbTarget(); if (!n) return;
        if (e.key === "ArrowUp") moveBy(n, -1); else if (e.key === "ArrowDown") moveBy(n, 1); else if (e.key === "ArrowRight") nestNode(n); else unnestNode(n);
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && k === "d") { e.preventDefault(); const n = kbTarget(); if (n?.t === "i") togglePin(n.o.id); else announce("Folders are always pinned"); return; }
      if (mod && e.key === "Enter" && isPage(items[S.cur]) && !items[S.cur].blank) { e.preventDefault(); askAbout(S.cur); return; }
    }
    if (e.key === "Escape") {
      if (popEl) { e.preventDefault(); if (popSub) backToDetails(popSub); else hidePop(); return; }
      if (!palwrap.hidden) { e.preventDefault(); closePalette(); return; }
      if (hc.classList.contains("on")) { hideHC(); return; }
      if (isNarrow() && S.colOpen) { e.preventDefault(); setCol(false); return; }
    }
    if (popEl && e.key === "Tab") {
      const f = $$('button, input, [tabindex="0"]', popEl).filter((x) => x.offsetParent !== null); if (!f.length) { e.preventDefault(); return; }
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
}
