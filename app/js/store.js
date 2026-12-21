// The store: items (a tab and a chat are the same record, only kind differs), folders, asks, Spaces, and where you are.
import { DAYS, HRS, MINS, now } from "./clock.js";
import { HERE } from "./catalog.js";

const STATUS = { working: "Working", waiting: "Needs you", idle: "Done", failed: "Failed" };
export const stat = (t) => (t.choosing ? "Needs a project" : t.fresh && !t.msgs.length ? "New" : STATUS[t.status]);
export const SETTLE_OPTS = [["12h", 12 * HRS, "12 hours"], ["24h", DAYS, "24 hours"], ["7d", 7 * DAYS, "7 days"], ["never", Infinity, "Never"]];
export const items = {}, folders = {};
export const N = { ord: 0, ops: 0, ask: 0 };
export const isChat = (it) => it?.kind === "chat";
export const isPage = (it) => it?.kind === "page";
export const domKind = (it) => (isChat(it) ? "thread" : "page");
export const LIVE = (it) => !!it && (it.section === "fav" || it.section === "pinned" || it.section === "today");
/* when you or its agent last used it: what Today's clock counts from */
export const usedAt = (it) => Math.max(it.lastActive, it.seen || 0);
export const KEPT = (sec) => sec === "fav" || sec === "pinned";
function add(o) { return (items[o.id] = Object.assign({ parent: null, folder: null, space: null, ord: N.ord++, lastActive: now() - 40 * MINS, collapsed: false }, o)); }
export function addChat(id, o) { return add(Object.assign({ id, kind: "chat", msgs: [], tasks: [], status: "idle", proj: null }, o)); }
export function addPage(id, o) { return add(Object.assign({ id, kind: "page" }, o)); }
export function addFolder(id, o) { return (folders[id] = Object.assign({ id, parent: null, open: true, repo: "", machine: HERE, ord: N.ord++ }, o)); }
/* asks: an agent messages you separately from its turn. An ask belongs to its chat and goes wherever the chat goes */
export const asks = {};
export function mkAsk(o) {
  const id = o.id;
  return (asks[id] = { id, seq: ++N.ask, chat: o.chat, kind: o.kind === "browser" ? "browser" : "question", confirm: !!o.confirm, text: String(o.text ?? ""), options: (Array.isArray(o.options) ? o.options : []).slice(0, 9).map(String), notes: Array.isArray(o.notes) ? o.notes.slice(0, 9).map(String) : [], tab: o.tab || null, state: "pending", answer: "", draft: "", later: false });
}
/* an ask that needs your OK: the agent says so (confirm: true) for anything it can't take back, and anything in the browser always does. Dictated words are never sent for one by themselves */
export const needsOK = (a) => !!a && (a.confirm || a.kind === "browser");
export const SPACES = [];
export const S = { sp: 0, cur: null, pick: 0, mach: 0, hist: [], fut: [], seq: 0, drafts: {}, closed: [], colHidden: false, colOpen: false, adding: null, after: DAYS, renaming: null, undo: null, split: null };
export const space = () => SPACES[S.sp];
export const spIdx = (id) => SPACES.findIndex((s) => s.id === id);
export const settleWord = () => SETTLE_OPTS.find((o) => o[1] === S.after)[2];
/* what a dictated reply to an ordinary question does when you let go, until Settings says otherwise: "3s" counts down and sends, "never" waits for ⏎. One switch, here */
export const AUTO_SEND_DEFAULT = "never";
S.drive = null; S.autoSend = AUTO_SEND_DEFAULT === "never" ? 0 : 3; S.demoVoice = false; S.undoAsk = null;
try { const v = localStorage.getItem("cc-autosend"); if (v === "0" || v === "3") S.autoSend = +v; S.demoVoice = localStorage.getItem("cc-demovoice") === "1"; } catch (e) {}
