// Showing and hiding the sidebar, and the overlay it becomes in a narrow window.
import { $, $$ } from "./util.js";
import { col, field, main } from "./dom.js";
import { S } from "./store.js";
import { curNav } from "./sidebar.js";
import { hideSuggest } from "./results.js";
import { hidePop } from "./popovers.js";
import { hideHC } from "./hovercard.js";
import { renderDock } from "./ask-card.js";

const narrowMQ = matchMedia("(max-width: 720px)");
export const isNarrow = () => narrowMQ.matches;
export const colShown = () => (isNarrow() ? S.colOpen : !S.colHidden);
export function applyCol() {
  const n = isNarrow(), shown = colShown(), b = document.body.classList;
  b.toggle("colhidden", !n && S.colHidden); b.toggle("colopen", n && S.colOpen); b.toggle("floating", n || S.colHidden);
  document.body.style.setProperty("--colw", !n && !S.colHidden ? "256px" : "0px");
  col.inert = !shown; main.inert = n && S.colOpen; $("#floatbar").inert = n && S.colOpen; $("#akdock").inert = n && S.colOpen;
  $$("[data-sidetog]").forEach((t) => { t.setAttribute("aria-expanded", shown); t.setAttribute("aria-label", shown ? "Hide sidebar" : "Show sidebar"); t.title = shown ? "Hide sidebar" : "Show sidebar"; });
  updateNarrowMain();
  $("#needs")?.toggleAttribute("data-ask-count", shown); renderDock(); // the count is always on something you can see: the header, or the chip when the column is away
}
export function setCol(show, { focus = true } = {}) {
  if (isNarrow()) S.colOpen = show; else S.colHidden = !show;
  hideHC(); hidePop(false); hideSuggest();
  applyCol();
  if (!focus) return;
  if (show) { const r = curNav(); (r || field).focus({ preventScroll: true }); }
  else $("#sidetog2").focus();
}
export function ensureCol() { if (isNarrow() && !S.colOpen) setCol(true, { focus: false }); else if (!isNarrow() && S.colHidden) setCol(true, { focus: false }); }
export function afterNav() {
  if (!(isNarrow() && S.colOpen)) return;
  setCol(false, { focus: false });
  ($("[data-composer]", main) || main).focus({ preventScroll: true });
}
export function updateNarrowMain() { main.classList.toggle("narrow", main.clientWidth > 0 && main.clientWidth < 760); }

export function wire() {
  narrowMQ.addEventListener("change", () => { S.colOpen = false; applyCol(); });
  new ResizeObserver(updateNarrowMain).observe(main);
  document.addEventListener("click", (e) => { const t = e.target.closest("[data-sidetog]"); if (t) setCol(!colShown()); });
  $("#colscrim").addEventListener("click", () => setCol(false));
}
