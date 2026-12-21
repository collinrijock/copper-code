// The session: saved in this window, put back on reload.
import { clockOff, setClockOff } from "./clock.js";
import { asks, folders, items, N, S, SPACES } from "./store.js";
import { A, deliver } from "./asks.js";
import { source } from "./source/index.js";

/* A reload keeps the session: tabs, chats, folders, Spaces, every ask with its state and draft, the steps you opened, where you were and the clock.
   It lives in this window only (sessionStorage), so a new window starts from the seed; "Reset the prototype" in ⌘K starts over */
export const SKEY = "copper-code:" + location.pathname;
const SVER = 4;
let saving = true;
export function saveState() {
  if (!saving) return;
  clearTimeout(saveSoon.t);
  try { sessionStorage.setItem(SKEY, JSON.stringify({ v: SVER, items, folders, SPACES, asks, n: [N.ord, N.ops, N.ask], clockOff, ak: { open: A.open, last: A.last }, S: Object.assign({}, S, { undo: null, undoAsk: null, adding: null, renaming: null, colOpen: false, after: S.after === Infinity ? "never" : S.after }) })); } catch (e) {}
}
export function saveSoon() { clearTimeout(saveSoon.t); saveSoon.t = setTimeout(saveState, 250); }
export function loadState() {
  let d = null;
  try { d = JSON.parse(sessionStorage.getItem(SKEY) || "null"); } catch (e) {}
  if (!d || d.v !== SVER || !d.items || !d.S) return null;
  for (const o of [items, folders, asks]) for (const k in o) delete o[k];
  Object.assign(items, d.items); Object.assign(folders, d.folders); Object.assign(asks, d.asks);
  SPACES.length = 0; SPACES.push(...d.SPACES);
  Object.assign(S, d.S, { after: d.S.after === "never" ? Infinity : d.S.after, autoSend: S.autoSend, demoVoice: S.demoVoice });
  [N.ord, N.ops, N.ask] = d.n; setClockOff(d.clockOff || 0); A.last = d.ak?.last || null;
  /* an answer still inside its Undo window when the page went away is final now: it goes to the source, and a note says so once the page is back */
  for (const a of Object.values(asks)) {
    if (a.state === "pending" || a.final) continue;
    a.commit = 0; a.final = true; sentOnLoad.push(a);
    if (items[a.chat]) deliver(a);
  }
  return { ask: d.ak?.open || null };
}
export function resetState() { saving = false; clearTimeout(saveSoon.t); try { sessionStorage.removeItem(SKEY); } catch (e) {} source.reset?.(); location.reload(); }
export const sentOnLoad = [];
