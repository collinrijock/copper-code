// Voice: dictation, push-to-talk, the send countdown, and the shortcut.
import { $, $$ } from "./util.js";
import { MAC } from "./platform.js";
import { after, cancel } from "./clock.js";
import { announce, dock, main } from "./dom.js";
import { asks, needsOK, S } from "./store.js";
import { histOf, histPush } from "./text-undo.js";
import { popEl, popName } from "./popovers.js";
import { settingsHTML } from "./settings.js";
import { drag } from "./drag.js";
import { A, askOK, askQueue } from "./asks.js";
import { askNext, askSend, cardClose, cardOpen, driveShown, hintPaint, MISS, modOnly, pickOf, renderDock, replyEl, setNote } from "./ask-card.js";

export const D = { on: false, el: null, tg: "", mode: "", before: "", base: "", fed: "", real: "", interim: "", rec: null, started: false, sim: false, simT: 0, opened: false };
export const CD = { on: false, n: 0, len: 0, t: 0, ask: null };
export const PTT = { down: false, space: false };
const SRC = window.SpeechRecognition || window.webkitSpeechRecognition || null;
/* the voice shortcut: ⌥Space unless Settings recorded another one */
export const PTT_DEF = { alt: true, ctrl: false, meta: false, shift: false, code: "Space" };
export let PK = { ...PTT_DEF }, REC = false;
export const recOff = () => { REC = false; };
try { const k = JSON.parse(localStorage.getItem("cc-ptt") || "null"); if (k && typeof k.code === "string") PK = { alt: !!k.alt, ctrl: !!k.ctrl, meta: !!k.meta, shift: !!k.shift, code: k.code }; } catch (e) {}
const KEYNAMES = { Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Enter: "⏎", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→" };
const keyName = (c) => (/^Key[A-Z]$/.test(c) ? c.slice(3) : /^Digit\d$/.test(c) ? c.slice(5) : KEYNAMES[c] || c);
export const pttKey = (k = PK) => (MAC ? (k.ctrl ? "⌃" : "") + (k.alt ? "⌥" : "") + (k.shift ? "⇧" : "") + (k.meta ? "⌘" : "") : (k.ctrl ? "Ctrl+" : "") + (k.alt ? "Alt+" : "") + (k.shift ? "Shift+" : "") + (k.meta ? "Meta+" : "")) + keyName(k.code);
export const pttSpoken = (k = PK) => [k.ctrl && "Control", k.alt && (MAC ? "Option" : "Alt"), k.shift && "Shift", k.meta && (MAC ? "Command" : "Meta"), keyName(k.code)].filter(Boolean).join("+");
export const pttMods = (e, k = PK) => e.altKey === k.alt && e.ctrlKey === k.ctrl && e.metaKey === k.meta && e.shiftKey === k.shift;
export const samePtt = (a, b) => a.code === b.code && a.alt === b.alt && a.ctrl === b.ctrl && a.meta === b.meta && a.shift === b.shift;
/* dictation: Web Speech when the browser has it. With no microphone or speech service nothing is typed for you and the reply stays as it was.
   "Demo voice" in Settings types sample words instead, labelled, and those never send by themselves. window.__dictate(text) feeds words as real speech */
const joinT = (...p) => p.map((x) => String(x ?? "").trim()).filter(Boolean).join(" ");
function dictWrite() {
  const el = D.el; if (!el) return;
  D.any = true; histPush(el, "dict"); // each dictation is one undo step of that box
  el.value = joinT(D.base, D.fed, D.real, D.interim);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.scrollTop = el.scrollHeight; if (el.setSelectionRange) el.setSelectionRange(el.value.length, el.value.length);
}
/* you typed while it listened: what's in the box now is the base, and the next words land after it.
   A phrase the recogniser is still revising is already in the box up to the words heard so far (D.got), so only what it adds after those lands, once */
export function dictEdited(el) {
  if ((!D.on && !D.late) || D.el !== el) return;
  if (D.demo) D.demoKept = true;
  D.base = el.value; D.fed = D.real = D.interim = "";
  D.cut = { ...D.got }; D.from = D.open ?? D.seen;
}
export function dictStart(el, mode, tg) {
  if (!el) return;
  if (D.on) dictStop();
  cdAway(); UNSENT.delete(tg); // a countdown under way on another ask stops, and that ask says so
  Object.assign(D, { on: true, late: null, el, tg, mode, before: el.value, base: el.value, fed: "", real: "", interim: "", from: 0, seen: 0, open: null, got: {}, cut: {}, started: false, sim: false, demo: false, demoKept: false, flagged: null, any: false, noReal: false, opened: false });
  if (tg === "hb") A.hbNote = ""; else A.note = "";
  histOf(el).kind = "";
  const deaf = () => { D.rec = null; D.noReal = true; hintPaint(); };
  if (S.demoVoice) dictSim();
  else if (SRC) {
    try {
      const r = new SRC(); r.continuous = true; r.interimResults = true; r.lang = navigator.language || "en-US";
      r.onstart = () => { if (D.rec === r) D.started = true; };
      r.onresult = (e) => { if (D.rec !== r && D.late !== r) return; let fin = "", int = "", open = null; for (let i = D.from; i < e.results.length; i++) { const x = e.results[i], w = String(x[0].transcript).trim().split(/\s+/).filter(Boolean), t = w.slice(D.cut[i] || 0).join(" "); D.got[i] = w.length; if (x.isFinal) fin = joinT(fin, t); else { int = joinT(int, t); open ??= i; } } D.seen = e.results.length; D.open = open; D.real = fin; D.interim = int; dictWrite(); };
      r.onerror = () => { if (D.rec === r) deaf(); };
      r.onend = () => { if (D.rec !== r || !D.on) return; if (!D.started) { deaf(); return; } D.base = joinT(D.base, D.fed, D.real); D.fed = D.real = D.interim = ""; D.from = D.seen = 0; D.open = null; D.got = {}; D.cut = {}; try { r.start(); } catch (err) { deaf(); } };
      D.rec = r; r.start();
    } catch (err) { deaf(); }
  } else D.noReal = true;
  hintPaint();
  announce(S.demoVoice ? "Listening. Demo voice types sample words." : "Listening");
}
export function setDemo(on) {
  S.demoVoice = !!on; try { localStorage.setItem("cc-demovoice", on ? "1" : "0"); } catch (e) {}
  if (D.on) dictStop();
  hintPaint();
  announce(on ? "Demo voice is on. The mic types sample words, and they never send by themselves." : "Demo voice is off. Nothing is typed unless you speak.");
}
export function demoOn(tg) {
  setDemo(true);
  const el = tg === "hb" ? $("[data-hb-note]", main) : replyEl(tg); if (!el) return;
  el.focus({ preventScroll: true }); dictStart(el, "toggle", tg);
}
function demoLine() {
  if (D.tg === "hb" || S.drive?.ask === D.tg) return "done on my side, carry on from this page";
  const a = asks[D.tg];
  return a?.kind === "browser" ? "skip the upload for now and finish the rest" : a?.options[0] ? `${a.options[0].replace(/[.!]$/, "").toLowerCase()}, and tell me when it's done` : "sounds good, go ahead";
}
function dictSim() {
  if (!D.on || D.sim) return;
  D.sim = true; hintPaint(); clearTimeout(D.simT);
  const words = demoLine().split(" "); let i = 0;
  const tick = () => { if (!D.on || D.fed || i >= words.length) return; D.demo = true; const a = asks[D.tg]; if (a && !a.demoed) { a.demoed = true; D.flagged = a.id; } D.interim = joinT(D.interim, words[i++]); dictWrite(); D.simT = setTimeout(tick, 190); };
  D.simT = setTimeout(tick, 600);
}
export function dictStop() {
  if (!D.on) return;
  D.on = false; clearTimeout(D.simT);
  const r = D.rec; D.rec = null;
  if (r) { D.late = r; setTimeout(() => { if (D.late === r) D.late = null; }, 1200); try { r.stop(); } catch (e) {} }
  hintPaint();
}
/* words fed in as real speech (window.__dictate) */
export function dictFeed(text) {
  if (!D.on) return false;
  clearTimeout(D.simT);
  if (D.sim) { D.interim = ""; D.demo = D.demoKept; if (!D.demoKept && asks[D.flagged]) asks[D.flagged].demoed = false; D.flagged = null; } // real words replace the sample ones
  D.fed = joinT(D.fed, text); dictWrite();
  return true;
}
/* Esc or Cancel: what was just dictated goes, what was there before stays */
export function dictDiscard() {
  const el = D.el, tg = D.tg, opened = D.opened;
  PTT.down = false; cdStop(); dictStop(); D.late = null;
  if (el && document.contains(el)) { el.value = D.before; el.dispatchEvent(new Event("input", { bubbles: true })); }
  D.opened = false;
  if (opened && A.open === tg) cardClose(); else if (replyEl(tg)) { setNote(tg, "Discarded. Nothing was sent."); hintPaint(); replyEl(tg).focus({ preventScroll: true }); }
  announce("Discarded. Nothing was sent.");
}
/* push-to-talk: hold ⌥Space anywhere, talk, release. An ordinary question then counts down 3 seconds, and any key stops it. An ask that needs your OK waits for ⏎ */
function pttStart() {
  PTT.down = true;
  const blk = A.open ? null : document.activeElement?.closest?.("[data-askp]"); // you are in an ask's block: it listens there
  if (blk) { const ta = $(".ak-rp", blk); ta.focus({ preventScroll: true }); dictStart(ta, "ptt", blk.dataset.askp); return; }
  const note = driveShown() && !A.open ? $("[data-hb-note]", main) : null;
  if (note) { note.focus({ preventScroll: true }); dictStart(note, "ptt", "hb"); return; }
  const opened = !A.open;
  if (opened) {
    const drv = S.drive?.ask, q = askQueue().filter((a) => a.id !== drv);
    const id = (A.feat && A.feat !== drv && askOK(asks[A.feat]) ? A.feat : q[0]?.id) || (askOK(asks[drv]) ? drv : null); // the tab you drive from elsewhere comes last, but it still listens
    if (!id) { PTT.down = false; askNext(); return; }
    cardOpen(id);
  }
  const ta = $("[data-ask-reply]", dock); ta.focus({ preventScroll: true });
  dictStart(ta, "ptt", A.open); D.opened = opened;
}
function pttEnd({ lost = false } = {}) {
  if (!PTT.down) return;
  PTT.down = false;
  dictEnd(lost ? "lost" : "ptt");
}
/* the mic went off (release, mic click or Esc on a toggle): say what happens to the words. Only an ordinary question, with words you really said, starts the countdown */
export function dictEnd(how) {
  const tg = D.tg, el = D.el, any = D.any, demo = D.demo, a = asks[tg] || null, go = tg === "hb" || S.drive?.ask === tg ? "to hand back" : "to send";
  dictStop();
  let note = "";
  if (!any) note = MISS;
  else if (demo) note = `Demo voice typed that · ⏎ ${go}`;
  else if (a?.kind === "browser") note = `Waits for ⏎ ${go}`;
  else if (tg === "hb" || needsOK(a)) note = `Needs your OK · ⏎ ${go}`;
  else if (how === "toggle" || pickOf(a, el.value) != null) note = "";
  else if (how === "ptt" && autoFor(a)) { cdStart(tg); return; } // a reply demo voice ever wrote into waits for ⏎, even after you add real words
  else note = "⏎ sends. Nothing goes until you press it.";
  if (tg === "hb") A.hbNote = note; else setNote(tg, note);
  hintPaint(); // the line is a status region, so the note is read out as it appears
}
/* will a dictated reply to this ask send itself? Only an ordinary question, with automatic sending on, that demo voice never wrote into */
/* Settings › Voice shortcut › Change: the next key pressed with Ctrl, Alt or ⌘ becomes the shortcut. Esc cancels */
export function recSet(on) { REC = on; if (popName !== "settings") return; popEl.innerHTML = settingsHTML(); $("[data-ptt-change]", popEl).focus({ preventScroll: true }); }
const takenKey = (k) => /^Arrow|^Tab$|^Escape$/.test(k.code) || ((k.ctrl || k.meta) && !k.alt && /^(Key[A-Z]|Digit\d|BracketLeft|BracketRight|Backslash|Enter)$/.test(k.code));
function recKey(e) {
  if (e.key === "Escape") { recSet(false); announce("Kept " + pttSpoken()); return; }
  if (modOnly(e)) return; // still holding only modifiers: wait for the key that goes with them
  const k = { alt: e.altKey, ctrl: e.ctrlKey, meta: e.metaKey, shift: e.shiftKey, code: e.code };
  if (!k.alt && !k.ctrl && !k.meta) { recSet(`Add ${MAC ? "⌃, ⌥ or ⌘" : "Ctrl or Alt"}, so typing never sets it off. Esc cancels.`); return; }
  if (takenKey(k)) { recSet(`${pttKey(k)} already does something else. Try another. Esc cancels.`); return; }
  setPtt(k);
}
export function setPtt(k) {
  PK = k; try { localStorage.setItem("cc-ptt", JSON.stringify(k)); } catch (e) {}
  recSet(false);
  $$("[data-hb-mic]", main).forEach((b) => (b.title = `Dictate · or hold ${pttKey()}`));
  dock.dataset.sig = ""; renderDock(); hintPaint();
  announce(`Voice shortcut is ${pttSpoken()}. Hold it to talk.`);
}
export const autoFor = (a) => !!a && !!S.autoSend && !needsOK(a) && !a.demoed;
/* a longer reply gets longer to look at: 3 s, plus 1 s per 12 words, at most 6 s */
export const cdLen = (text) => Math.min(6, S.autoSend + Math.floor(String(text || "").trim().split(/\s+/).filter(Boolean).length / 12));
function cdStart(ask) {
  cdStop();
  if (!autoFor(asks[ask]) || !replyEl(ask)) return; // nothing counts down out of sight
  UNSENT.delete(ask);
  const len = cdLen(replyEl(ask)?.value);
  Object.assign(CD, { on: true, n: len, len, ask });
  const tick = () => {
    if (--CD.n > 0) { CD.t = after(1000, tick); hintPaint(); return; }
    cdStop();
    if (!needsOK(asks[ask])) askSend(ask, "auto");
  };
  CD.t = after(1000, tick);
  hintPaint();
}
export function cdStop() { if (!CD.on) return; cancel(CD.t); CD.on = false; CD.ask = null; hintPaint(); }
/* the countdown was cut off because you went somewhere else, not because you chose to: its ask says "Not sent" for as long as the words are still there */
export const UNSENT = new Set();
export function cdAway() { const id = CD.ask; if (!CD.on) return; cdStop(); if (askOK(asks[id])) { UNSENT.add(id); hintPaint(); } }

export function wire() {
  document.addEventListener("keydown", (e) => {
    if (REC) { e.preventDefault(); e.stopPropagation(); recKey(e); return; }
    const mod = e.metaKey || e.ctrlKey;
    if (e.code === PK.code && (PTT.space || pttMods(e))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat && !PTT.space && !PTT.down && !drag) { PTT.space = true; pttStart(); } return; }
    if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "j") { e.preventDefault(); e.stopPropagation(); if (!drag) askNext({ skipNote: !!$(".akchip.big", dock) }); }
  }, true);
  document.addEventListener("keyup", (e) => { if (e.code === PK.code) PTT.space = false; if (PTT.down && (e.code === PK.code || (PK.alt && e.key === "Alt") || (PK.ctrl && e.key === "Control") || (PK.meta && e.key === "Meta") || (PK.shift && e.key === "Shift"))) { e.preventDefault(); pttEnd(); } }, true);
  addEventListener("blur", () => { PTT.space = false; pttEnd({ lost: true }); });
}
