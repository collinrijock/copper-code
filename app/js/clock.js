// The clock. Everything time-based reads now(), and timers made with after() move when the clock does (window.__clock.advance).

const BOOT = Date.now();
export let clockOff = 0;
export const now = () => BOOT + clockOff;
export function setClockOff(ms) { clockOff = ms; }
export const MINS = 60e3, HRS = 3600e3, DAYS = 24 * HRS;
export const ago = (ms) => now() - ms;
/* timers the clock can move (the reply countdown, the Undo window, the arrival chip): a real setTimeout for people, and __clock.advance(ms) runs whatever falls due, in order */
const TM = new Map();
let TMSEQ = 0, tmOff = 0;
const tmNow = () => performance.now() + tmOff;
export function after(ms, fn) { const id = ++TMSEQ; TM.set(id, { fn, at: tmNow() + ms, h: setTimeout(() => { TM.delete(id); fn(); }, ms) }); return id; }
export function cancel(id) { const t = TM.get(id); if (t) { clearTimeout(t.h); TM.delete(id); } }
function runTimers(ms) {
  const end = tmNow() + ms;
  for (;;) {
    let next = null, nid = 0;
    for (const [id, t] of TM) if (t.at <= end && (!next || t.at < next.at)) { next = t; nid = id; }
    if (!next) break;
    clearTimeout(next.h); TM.delete(nid);
    tmOff += Math.max(0, next.at - tmNow());
    next.fn();
  }
  tmOff += Math.max(0, end - tmNow());
  for (const [id, t] of TM) { clearTimeout(t.h); t.h = setTimeout(() => { TM.delete(id); t.fn(); }, Math.max(0, t.at - tmNow())); }
}
export function advanceClock(ms) { clockOff += ms; runTimers(ms); }
export function agoText(t) {
  const d = now() - t;
  if (d < 2 * MINS) return "just now";
  if (d < HRS) return Math.round(d / MINS) + "m ago";
  if (d < DAYS) return Math.round(d / HRS) + "h ago";
  if (d < 2 * DAYS) return "yesterday";
  return Math.round(d / DAYS) + "d ago";
}
