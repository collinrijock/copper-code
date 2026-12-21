// Asks: who needs you, an ask arriving, answering, Undo, and telling the source once an answer is final.
import { $, $$, short } from "./util.js";
import { AKS, kb, MAC } from "./platform.js";
import { after, cancel } from "./clock.js";
import { AG } from "./catalog.js";
import { announce, main } from "./dom.js";
import { addPage, asks, isChat, isPage, items, LIVE, mkAsk, needsOK, S, space, SPACES, spIdx } from "./store.js";
import { kidsOf, moveItem, rootOf, touch } from "./tree.js";
import { renderCol } from "./sidebar.js";
import { colShown } from "./layout.js";
import { syncField } from "./nav.js";
import { renderMain, threadOfCur } from "./main-view.js";
import { appendMsg, refreshStatus, syncBlocks, updateChrome } from "./chat-view.js";
import { toast } from "./toast.js";
import { HK } from "./text-undo.js";
import { drag } from "./drag.js";
import { cardClose, cardOpen, renderDock, talkElsewhere } from "./ask-card.js";
import { CD, cdStop, pttSpoken, UNSENT } from "./voice.js";
import { dropDrive, handBack, redrive, startDrive } from "./drive.js";
import { saveSoon } from "./persist.js";
import { source } from "./source/index.js";
import { tap } from "./tap.js";

export const pendingOf = (cid) => Object.values(asks).filter((a) => a.chat === cid && a.state === "pending").sort((x, y) => x.seq - y.seq);
export const askWord = (a) => `${AG[items[a.chat].agent].short} ${a.kind === "browser" ? "needs you in the browser" : a.options.length ? "needs a decision" : "has a question"}`;
export const A = { open: null, feat: null, featT: 0, last: null, ret: null, retK: null, note: "", noteFor: null, hbNote: "" };
export const UNDO_MS = 5000;
export const askOK = (a) => !!a && a.state === "pending" && LIVE(items[a.chat]);
/* the header counts this Space's chats. Favourites belong to no Space: they keep their ring, and the chip and ⌘J reach them from anywhere */
export function askHere(a) { const t = items[a.chat]; return LIVE(t) && rootOf(t).section !== "fav" && t.space === space().id; }
export const askPlace = (a) => { const t = items[a.chat]; if (askHere(a)) return null; if (rootOf(t).section === "fav") return { emoji: "", name: "Favourites" }; return SPACES[spIdx(t.space)] || null; };
/* everything waiting on you, this Space first */
export function askQueue() { const all = Object.values(asks).filter(askOK).sort((x, y) => x.seq - y.seq); return [...all.filter(askHere), ...all.filter((a) => !askHere(a))]; }
export const asksHere = () => Object.values(asks).filter((a) => askOK(a) && askHere(a)).length;
export const asksIn = (spId) => Object.values(asks).filter((a) => askOK(a) && rootOf(items[a.chat]).section !== "fav" && items[a.chat].space === spId).length;
export function needsHTML() {
  const n = asksHere();
  return n ? `<button class="needs" id="needs"${colShown() ? " data-ask-count" : ""} aria-label="${n} ${n === 1 ? "ask needs" : "asks need"} you. Open the next one" aria-keyshortcuts="${AKS}+J" title="Open the next ask · ${kb("J")}"><i class="sdot waiting" aria-hidden="true"></i>${n} need${n === 1 ? "s" : ""} you</button>` : "";
}
/* the column redraws as soon as nothing in it is mid-edit; the count never waits */
function colSoon() {
  clearTimeout(colSoon.t);
  if (drag || S.renaming || $("#projname")) { const b = $("#needs"), h = needsHTML(); if (b) b.outerHTML = h; else $("#spname").insertAdjacentHTML("beforeend", h); colSoon.t = setTimeout(colSoon, 400); return; }
  renderCol();
}
/* cleared first and set a beat later, so the same words twice are announced twice */
export function sayAsk(text) { const el = $("#asklive"); el.textContent = ""; clearTimeout(sayAsk.t); sayAsk.t = setTimeout(() => (el.textContent = text), 60); }
/* the source raised an ask. A browser ask names its tab: if that tab isn't here the chat's first page stands in, and failing that the page the agent says it is on opens under the chat */
export function askRaised(o) {
  const t = items[o?.chat]; if (!isChat(t) || asks[o.id]) return;
  let tab = null;
  if (o.kind === "browser") {
    tab = isPage(items[o.tab]) && !items[o.tab].blank ? o.tab : kidsOf(t.id).find((k) => isPage(k) && !k.blank)?.id || null;
    if (!tab && LIVE(t) && o.page) { tab = "n" + ++S.seq; addPage(tab, { section: "new", ...o.page }); moveItem(tab, "i:" + t.id, Infinity); }
  }
  const a = mkAsk({ ...o, tab });
  if (!tab) a.kind = "question";
  t.status = "waiting"; touch(t);
  A.feat = a.id; cancel(A.featT);
  A.featT = after(12000, () => { if (A.feat === a.id) { A.feat = null; renderDock(); } });
  renderDock({ fresh: true });
  colSoon();
  if (threadOfCur() === t) { syncBlocks(t); updateChrome(t); syncField(); renderDock({ fresh: true }); } // again, now that its block is in the transcript
  const sp = askPlace(a);
  sayAsk(`${askWord(a)}, in ${t.title}${sp ? `, ${sp.name}` : ""}: ${a.text}${a.confirm ? " It needs your OK." : ""} Press ${MAC ? "Command" : "Control"}+J to answer${talkElsewhere() ? "" : `, or hold ${pttSpoken()} to talk`}.`);
  saveSoon();
}
/* one way to settle an ask: an answer (picked, typed or dictated), Skip, or Hand back. The agent reads it when the Undo window closes */
export const resolveAsk = tap("resolveAsk", function (a, how, text = "", { quiet = false, picked = false, via = "" } = {}) {
  const t = items[a?.chat]; if (!t || a.state !== "pending") return false;
  if (via === "auto" && needsOK(a)) return false; // an ask that needs your OK is never answered by a timer
  a.via = via || (how === "answer" ? (picked ? "pick" : "typed") : how);
  const drove = S.drive?.ask === a.id ? { ...S.drive } : null;
  if (how !== "answer") text = (a.draft || "").trim(); // an ask has one text: what you typed for it goes along with a Skip or a Hand back, so resolving it never leaves words behind
  if (CD.ask === a.id) cdStop();
  UNSENT.delete(a.id);
  a.state = how === "skip" ? "skipped" : how === "handback" ? "handed" : "answered";
  a.answer = how === "answer" ? text : (how === "skip" ? "Skip this step" : "Handed back") + (text ? `: ${text}` : "");
  a.was = a.draft || ""; a.draft = ""; a.final = false; // the reply you had typed is kept aside: Undo puts it back
  const m = ["you", a.answer, "qa", a.id]; t.msgs.push(m); touch(t);
  if (!pendingOf(t.id).length) t.status = "working";
  if (drove) dropDrive(how === "handback", how !== "handback");
  if (A.open === a.id) cardClose();
  if (A.feat === a.id) A.feat = null;
  if (drove) renderMain(); else if (threadOfCur() === t) appendMsg(t, m);
  refreshStatus(t);
  cancel(a.commit);
  a.commit = after(quiet ? 0 : UNDO_MS, () => finalizeAsk(a));
  /* Undo goes back to where the answer came from, with the words: the tab you were driving, or else the ask's card */
  if (!quiet) toast(sentMsg(a), () => { if (!unresolveAsk(a, how === "answer" && !picked ? text : null)) return; if (drove && redrive(drove)) announce("Undone. You're driving again."); else { cardOpen(a.id); announce("Pulled back. The ask is open again."); } }, { ms: UNDO_MS, ask: a.id, gone: () => (finalizeAsk(a) ? `Earlier ${how === "skip" ? "skip" : how === "handback" ? "hand-back" : "reply"} is final` : "") });
  saveSoon();
  return true;
});
/* the words that went along with a Skip or a Hand back */
const noteOf = (a) => (a.state === "handed" ? a.answer.replace(/^Handed back(: )?/, "") : a.state === "skipped" ? a.answer.replace(/^Skip this step(: )?/, "") : "");
export function sentMsg(a) {
  const g = AG[items[a.chat].agent].short, note = noteOf(a);
  return a.state === "skipped" ? `Skipped · ${g} carries on${note ? ` · “${short(note, 30)}”` : " without it"}` : a.state === "handed" ? `Handed back to ${g}${note ? ` · “${short(note, 30)}”` : ""}` : `Sent to ${g} · “${short(a.answer, 36)}”`;
}
/* a settled ask goes to the source: an answer, a Skip, or a Hand back with the note that went along */
export function deliver(a) {
  if (a.state === "skipped") source.skipAsk(a.chat, a.id, noteOf(a));
  else if (a.state === "handed") source.handBack({ chat: a.chat, tab: a.tab, ask: a.id, note: noteOf(a) });
  else source.answerAsk(a.chat, a.id, a.answer);
}
/* the Undo window is over (it ran out, or its toast gave way to another): the agent reads the answer. Every answer is either still undoable or final, never neither */
function finalizeAsk(a) {
  const t = items[a?.chat]; if (!t || a.state === "pending" || a.final) return false;
  cancel(a.commit); a.commit = 0; a.final = true; a.was = ""; delete HK[a.id];
  deliver(a);
  saveSoon();
  return true;
}
/* the source says an ask is settled. Ours are final before it hears of them; one settled anywhere else (another window, or the agent moved on) stops needing you */
export function askSettled({ ask, how = "answered" }) {
  const a = asks[ask], t = items[a?.chat]; if (!t || a.state !== "pending") return;
  a.state = how; a.final = true; a.draft = ""; UNSENT.delete(a.id);
  if (!pendingOf(t.id).length) t.status = "working";
  renderCol(); if (threadOfCur() === t) { syncBlocks(t); updateChrome(t); syncField(); }
  saveSoon();
}
function unresolveAsk(a, draft = null) {
  const t = items[a?.chat]; if (!t || a.state === "pending" || a.final) return false;
  cancel(a.commit); a.commit = 0;
  const i = t.msgs.findIndex((m) => m[2] === "qa" && m[3] === a.id); if (i >= 0) t.msgs.splice(i, 1);
  a.state = "pending"; a.answer = ""; a.via = ""; a.draft = draft ?? (a.was || ""); a.was = ""; t.status = "waiting";
  renderCol(); if (threadOfCur() === t) renderMain();
  saveSoon();
  return true;
}
export function askInline(a, act, i) {
  if (!askOK(a)) return;
  if (act === "opt") resolveAsk(a, "answer", a.options[i], { picked: true });
  else if (act === "skip") resolveAsk(a, "skip");
  else if (act === "handback") { handBack(); return; }
  else { startDrive(items[a.tab], a); return; }
  if (!main.contains(document.activeElement) || document.activeElement === document.body) ($("[data-composer]", main) || main).focus({ preventScroll: true });
}
/* runs after every column render: nothing on screen may point at an ask or a tab that is gone */
export function checkDrive() {
  const d = S.drive;
  if (d && (!LIVE(items[d.tab]) || !LIVE(items[d.chat]) || (d.ask && !askOK(asks[d.ask])))) { dropDrive(false); $$(".hb, .hbframe", main).forEach((x) => x.remove()); }
}
export function syncAsks() {
  checkDrive();
  if (CD.on && CD.ask && !askOK(asks[CD.ask])) cdStop();
  renderDock();
}
