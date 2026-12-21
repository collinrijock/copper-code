// Split view, and stepping between an item and what it is nested in.
import { $ } from "./util.js";
import { kb } from "./platform.js";
import { announce, col, main } from "./dom.js";
import { items, LIVE, S } from "./store.js";
import { kidsOf } from "./tree.js";
import { open } from "./nav.js";
import { inSplit, renderMain } from "./main-view.js";

export function splitWith(id) {
  const base = S.cur, it = items[id]; if (!LIVE(it) || it.blank || base === id) return;
  if (!LIVE(items[base]) || items[base].blank) { open(id, { focusRow: col.contains(document.activeElement) }); return; }
  S.split = [base, id];
  open(id, { focusRow: col.contains(document.activeElement) });
  if (!inSplit()) { S.split = null; return; }
  announce(`Split view: ${items[base].title} and ${it.title}. ${kb("[")} and ${kb("]")} switch sides, ${kb("\\")} closes the split.`);
}
export function unsplit() {
  if (!S.split) { announce("No split view is open"); return; }
  S.split = null; renderMain(); announce("Closed split view");
}
function stepTo(id) {
  const inMain = !col.contains(document.activeElement);
  open(id, { focusRow: !inMain });
  if (inMain) ($("[data-composer]", main) || main).focus({ preventScroll: true });
}
export function stepOut() {
  const c = items[S.cur]; if (!LIVE(c)) return;
  if (inSplit()) { if (S.split[0] !== c.id) { const l = items[S.split[0]]; stepTo(l.id); announce(`Left side: ${l.title}`); } else announce(`Already on the left side. ${kb("]")} switches to the right`); return; }
  const p = items[c.parent];
  if (LIVE(p)) { p.active = c.id; stepTo(p.id); announce(`${p.title}. ${kb("]")} goes back to ${c.title}`); }
  else announce(`${c.title} isn't nested in anything`);
}
export function stepIn() {
  const c = items[S.cur]; if (!LIVE(c)) return;
  if (inSplit()) { if (S.split[1] !== c.id) { const r = items[S.split[1]]; stepTo(r.id); announce(`Right side: ${r.title}`); } else announce(`Already on the right side. ${kb("[")} switches to the left`); return; }
  const ks = kidsOf(c.id), k = ks.find((x) => x.id === c.active) || ks[0];
  if (k) { stepTo(k.id); announce(`${k.title}, under ${c.title}. ${kb("[")} goes back`); }
  else announce(`Nothing is nested in ${c.title}`);
}
