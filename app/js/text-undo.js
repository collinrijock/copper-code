// Undo inside text boxes.

/* every text box keeps its own undo history: ⌘Z steps back through that box's own values, ⌘⇧Z forward, and neither reaches into another box (the browser's own undo does).
   A run of typing is one step and so is each dictation. A composer, reply or note is known by its key (data-hk), so its history outlives a redraw; any other box forgets on blur */
export const HK = {};
const HEL = new WeakMap();
export function histOf(el) { const k = el.dataset.hk; if (k) return (HK[k] = HK[k] || { u: [], r: [] }); if (!HEL.has(el)) HEL.set(el, { u: [], r: [] }); return HEL.get(el); }
export function histDrop(el) { delete HK[el.dataset.hk]; HEL.delete(el); }
/* called before a change, while the box still holds the old value: a new step starts unless this carries on the same run */
export function histPush(el, kind, at = 0) {
  const h = histOf(el);
  if (kind !== h.kind || (kind !== "dict" && at - h.at > 600)) { if (h.u[h.u.length - 1] !== el.value) h.u.push(el.value); if (h.u.length > 100) h.u.shift(); }
  h.kind = kind; h.at = at; h.r.length = 0;
}
export function histStep(el, d) {
  const h = histOf(el), from = d < 0 ? h.u : h.r, to = d < 0 ? h.r : h.u;
  while (from.length && from[from.length - 1] === el.value) from.pop();
  if (!from.length) return;
  to.push(el.value); el.value = from.pop(); h.kind = "";
  el.setSelectionRange(el.value.length, el.value.length);
  el.dispatchEvent(Object.assign(new Event("input", { bubbles: true }), { edit: true })); // the box's own handler keeps its draft in step, as if you had typed
}

export function wire() {
  document.addEventListener("beforeinput", (e) => {
    if (!e.target.matches?.("input, textarea")) return;
    if (/^history/.test(e.inputType)) e.preventDefault(); else histPush(e.target, /^delete/.test(e.inputType) ? "del" : "ins", e.timeStamp);
  }, true);
  document.addEventListener("focusout", (e) => { if (!e.target.dataset?.hk) HEL.delete(e.target); });
}
