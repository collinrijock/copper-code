// The session: saved in this window, put back on reload.
import { clockOff, setClockOff } from "./clock.js";
import { asks, folders, items, N, S, SPACES } from "./store.js";
import { A, deliver } from "./asks.js";
import { toast } from "./toast.js";
import { source } from "./source/index.js";

/* A reload keeps the session: tabs, chats, folders, Spaces, every ask with its state and draft, the steps you opened, where you were and the clock.
   With an engine, the source keeps the layout (`source.keep`: the helper writes it to disk), so every window and restart has it. The demo has no such place: it lives in this window (sessionStorage), and a new window starts from the sample */
export const SKEY = "copper-code:" + location.pathname;
const SVER = 4;
const windowKeep = {
  load: () => { try { return JSON.parse(sessionStorage.getItem(SKEY) || "null"); } catch (e) { return null; } },
  save: (d) => sessionStorage.setItem(SKEY, JSON.stringify(d)),
  clear: () => sessionStorage.removeItem(SKEY),
};
const keep = () => source.keep || windowKeep;
let saving = false, lost = false;
/* nothing is saved until the screen has its layout: a start that failed must never write an empty one over yours */
export function startSaving() { saving = true; }
/* a save that fails is said once, not swallowed */
function saveFailed(e) { if (!lost) toast(e?.says || "Your layout couldn't be saved. Changes are lost when this window closes.", null, { ms: 10000 }); lost = true; }
export function saveState() {
  if (!saving) return;
  clearTimeout(saveSoon.t);
  const d = { v: SVER, items: source.trim ? source.trim(items) : items, folders, SPACES, asks, n: [N.ord, N.ops, N.ask], clockOff, ak: { open: A.open, last: A.last }, S: Object.assign({}, S, { undo: null, undoAsk: null, adding: null, renaming: null, colOpen: false, after: S.after === Infinity ? "never" : S.after }) };
  try { Promise.resolve(keep().save(d)).then(() => (lost = false), saveFailed); } catch (e) { saveFailed(e); }
}
export function saveSoon() { clearTimeout(saveSoon.t); saveSoon.t = setTimeout(saveState, 250); }
export async function loadState() {
  const d = await keep().load();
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
export async function resetState() { saving = false; clearTimeout(saveSoon.t); try { await keep().clear(); } catch (e) {} source.reset?.(); location.reload(); }
export const sentOnLoad = [];
