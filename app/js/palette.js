// The ⌘K palette.
import { $ } from "./util.js";
import { KA, kb } from "./platform.js";
import { palin, palwrap } from "./dom.js";
import { hideSuggest, listKeys, pctx, refresh } from "./results.js";
import { hidePop } from "./popovers.js";
import { hideHC } from "./hovercard.js";
import { A } from "./asks.js";
import { cardClose } from "./ask-card.js";

export let palReturn = null;
export function openPalette() { const from = A.open ? A.ret : null; cardClose({ restore: false }); hidePop(false); hideHC(); hideSuggest(); palReturn = from || document.activeElement; palwrap.hidden = false; palin.value = ""; pctx.hi = 0; refresh(pctx); palin.focus(); }
export function closePalette(restore = true) { if (palwrap.hidden) return; palwrap.hidden = true; palin.setAttribute("aria-expanded", "false"); palin.removeAttribute("aria-controls"); palin.removeAttribute("aria-activedescendant"); if (restore && palReturn && document.contains(palReturn)) palReturn.focus(); }

export function wire() {
  $("#palhint").innerHTML = `<span>↑↓ move</span><span>⏎ open</span><span>${kb("⏎")} ask agent</span><span>${KA}↑↓ change agent</span><span>esc close</span>`;
  palin.addEventListener("input", () => { pctx.hi = 0; refresh(pctx); });
  palin.addEventListener("keydown", (e) => {
    if (listKeys(e, pctx)) { e.stopPropagation(); return; }
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePalette(); }
    if (e.key === "Tab") e.preventDefault();
  });
  palwrap.addEventListener("mousedown", (e) => { if (e.target === palwrap) { e.preventDefault(); closePalette(); } });
}
