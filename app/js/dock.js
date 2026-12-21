// Where the chip and card sit: bottom centre, above the composer or bottom bar, never on top of them.
import { $, $$ } from "./util.js";
import { dock, main } from "./dom.js";
import { placeToast } from "./toast.js";
import { placeHB } from "./drive.js";

export function placeDock() {
  placeHB();
  const m = main.getBoundingClientRect(), cmp = $(".cmp", main), c = cmp && cmp.offsetParent ? cmp.getBoundingClientRect() : m;
  dock.style.setProperty("--akw", Math.max(160, Math.round(m.width - 24)) + "px");
  dock.style.bottom = "";
  if (!dock.firstElementChild) { setPad(0); placeToast(); return; }
  const w = dock.offsetWidth, half = w / 2 + 12;
  dock.style.setProperty("--akx", Math.round(Math.max(m.left + half, Math.min(c.left + c.width / 2, m.right - half))) + "px");
  const r = dock.getBoundingClientRect();
  const tops = $$(".cmp, .plain, .botbar > *, .askbar, .pinchip, .drive, .hb, .pz", main).filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).filter((o) => o.width && o.bottom > innerHeight - 240 && o.right > r.left - 8 && o.left < r.right + 8).map((o) => o.top);
  if (tops.length) dock.style.bottom = Math.max(22, Math.round(innerHeight - Math.min(...tops) + 10)) + "px";
  const cv = $("#convo", main), cr = cv?.getBoundingClientRect(), dr = dock.getBoundingClientRect();
  setPad(cr && cr.right > dr.left && cr.left < dr.right && dr.top < cr.bottom ? Math.max(0, Math.ceil(cr.bottom - dr.top) - 16) : 0); // the last message ends 8px above the chip or card
  placeToast();
}
/* the transcript keeps room for the chip or the open card, so neither sits on what you're reading */
function setPad(px) {
  const cv = $("#convo", main), was = main.dataset.akpad || "0";
  if (String(px) === was) return;
  const atEnd = cv && cv.scrollHeight - cv.scrollTop - cv.clientHeight < 12;
  main.dataset.akpad = px; main.style.setProperty("--akpad", px + "px");
  if (atEnd) cv.scrollTop = cv.scrollHeight;
}

export function wire() {
  addEventListener("resize", placeDock);
}
