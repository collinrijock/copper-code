// Browser hand-off: you drive the paused tab, then hand it back.
import { $, $$, esc, use } from "./util.js";
import { AG } from "./catalog.js";
import { announce, main } from "./dom.js";
import { asks, isChat, items, LIVE, S } from "./store.js";
import { place } from "./tree.js";
import { renderCol } from "./sidebar.js";
import { open } from "./nav.js";
import { renderMain } from "./main-view.js";
import { send } from "./composer.js";
import { toast } from "./toast.js";
import { A, askOK, resolveAsk, sayAsk, UNDO_MS } from "./asks.js";
import { cardClose, cardOpen, hintPaint, noteHome, setDraft } from "./ask-card.js";
import { D, dictDiscard, dictEdited, dictEnd, dictStop, PTT, pttKey } from "./voice.js";
import { source } from "./source/index.js";
import { tap } from "./tap.js";

const taken = (d) => source.takeOver({ chat: d.chat, tab: d.tab, ask: d.ask });
export function startDrive(tab, a = null) {
  const t = a ? items[a.chat] : items[tab?.parent]; if (!tab || !isChat(t)) return;
  const prev = { cur: S.cur, drive: S.drive ? { ...S.drive } : null };
  if (A.open) cardClose({ restore: false });
  if (!LIVE(tab) && LIVE(t)) place(tab, { key: "i:" + t.id, idx: Infinity, section: t.section }, { only: new Set([tab.id]) });
  if (!LIVE(tab)) return;
  if (S.drive && S.drive.tab === tab.id && S.drive.ask === (a?.id || null)) { // already yours: back to the driving view, note intact. If the tab is already beside the chat, nothing moves: its bar takes the focus
    const hb = main.querySelector(`[data-tab="${tab.id}"] > .hb`);
    if (!hb || hb.offsetParent === null) open(tab.id);
    const el = $(".hb", main); if (el) { el.classList.remove("nudge"); void el.offsetWidth; el.classList.add("nudge"); }
    $("[data-hb-note]", main)?.focus({ preventScroll: true }); announce("You're driving this tab. Hand back when you're done.");
    return;
  }
  if (S.drive) dropDrive(false); // what you had typed there stays with its ask, and comes back when you take that tab over again
  S.drive = { ask: a?.id || null, tab: tab.id, chat: t.id, was: !!tab.driving };
  tab.driving = false; taken(S.drive);
  open(tab.id);
  main.focus({ preventScroll: true });
  const g = AG[t.agent].short;
  toast(`You're driving this tab · ${g} is paused here`, () => undoDrive(prev), { ms: UNDO_MS, ask: true, pane: true });
  sayAsk(`You're driving ${tab.title}. ${g} is paused. Hand back when you're done.`);
}
/* your control of the tab ends. The source hears of it here, unless the ask's own hand-back will tell it (tell: false) */
export const dropDrive = tap("dropDrive", function (agentDrives, tell = true) {
  const d = S.drive; if (!d) return;
  if (D.tg === "hb") dictStop();
  A.hbNote = "";
  const tab = items[d.tab]; if (tab) tab.driving = agentDrives ? true : d.was;
  S.drive = null;
  if (tell) source.handBack({ chat: d.chat, tab: d.tab });
});
function undoDrive(prev) {
  const d = S.drive; if (!d) return;
  const a = asks[d.ask], was = prev.drive;
  dropDrive(false); if (A.open) cardClose({ restore: false });
  if (was && LIVE(items[was.tab]) && LIVE(items[was.chat]) && (!was.ask || askOK(asks[was.ask]))) { S.drive = { ...was }; items[was.tab].driving = false; taken(was); } // you were driving another tab before: you are again
  if (LIVE(items[prev.cur])) open(prev.cur, { push: false }); else { renderCol(); renderMain(); }
  if (askOK(a)) cardOpen(a.id); else main.focus({ preventScroll: true });
  announce(a ? "Undone. The ask is open again." : "Undone. The agent is driving again.");
}
/* you are driving again, where you were: the tab comes back to the front with its bar and its text */
export function redrive(d) {
  const tab = items[d.tab]; if (!LIVE(tab)) return false;
  if (A.open) cardClose({ restore: false });
  S.drive = { ...d }; tab.driving = false; taken(d); open(tab.id); $("[data-hb-note]", main)?.focus({ preventScroll: true });
  return true;
}
export let hbHeld = null; // a note handed back with no ask, still inside its Undo window
export function handBack() {
  const d = S.drive; if (!d) return;
  const a = asks[d.ask], t = items[d.chat], tab = items[d.tab];
  if (askOK(a)) resolveAsk(a, "handback");
  else {
    const note = (tab?.draft || "").trim();
    dropDrive(true); if (tab) tab.draft = "";
    /* the note goes to the agent when the Undo window closes, as an answer does, so Undo never leaves a sent message behind */
    let held = !!note;
    const go = () => { if (!held) return ""; held = false; hbHeld = null; if (LIVE(t)) { send(t, note); return "Earlier hand-back is final"; } if (tab) tab.draft = note; return ""; };
    renderCol(); renderMain();
    toast(`Handed back to ${t ? AG[t.agent].short : "the agent"}`, () => { held = false; hbHeld = null; if (tab) tab.draft = note; if (redrive(d)) announce("Undone. You're driving again."); }, { ms: UNDO_MS, ask: true, gone: go });
    hbHeld = note ? go : null;
  }
  if (!main.contains(document.activeElement) || document.activeElement === document.body) main.focus({ preventScroll: true });
}
export function decorateDrive(refocus) {
  const d = S.drive; if (!d) return;
  const t = items[d.chat], pane = main.querySelector(`[data-tab="${d.tab}"]`); if (!pane || !t) return;
  const g = esc(AG[t.agent].short);
  $(".drive", pane)?.remove();
  pane.insertAdjacentHTML("beforeend", `<div class="hbframe" aria-hidden="true"></div><div class="hb" role="group" aria-label="You're driving this tab"><i class="dot" aria-hidden="true"></i><b>You're driving this tab</b><span class="hb-in"><textarea data-hb-note data-hk="${d.ask || "hb:" + d.tab}" rows="1" autocomplete="off" aria-label="Note for ${g}, optional" placeholder="Add a note for ${g}"></textarea><span class="ak-meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><span class="lsn">Listening</span></span><span class="ak-demo" title="Demo voice is on in Settings: the mic types sample words, and they never send by themselves"${S.demoVoice ? "" : " hidden"}>demo voice</span><button type="button" class="ak-mic" data-hb-mic aria-pressed="false" aria-label="Dictate the note" title="Dictate · or hold ${pttKey()}">${use("i-mic", 15)}</button></span><button type="button" class="hb-go" data-handback>Hand back to ${g}</button><span class="hb-st" role="status"></span></div>`);
  const n = $("[data-hb-note]", pane); n.value = noteHome(d)?.draft || "";
  if (D.tg === "hb") D.el = n;
  if (refocus) { n.focus({ preventScroll: true }); n.setSelectionRange(n.value.length, n.value.length); }
  hintPaint(); placeHB();
}
export function placeHB() {
  $$(".hb, .pz", main).forEach((hb) => {
    hb.style.bottom = "";
    const p = hb.parentElement, pr = p.getBoundingClientRect(), r = hb.getBoundingClientRect();
    const tops = $$(".botbar > *, .askbar, .pinchip", p).filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).filter((o) => o.width && o.right > r.left - 8 && o.left < r.right + 8).map((o) => o.top);
    if (tops.length) hb.style.bottom = Math.round(pr.bottom - Math.min(...tops) + 10) + "px";
  });
}

export function wire() {
  main.addEventListener("input", (e) => {
    if (!e.target.matches("[data-hb-note]")) return;
    const h = noteHome(); if (h) setDraft(h, e.target.value, e.target);
    if (e.isTrusted || e.edit) { dictEdited(e.target); A.hbNote = ""; }
    hintPaint();
  });
  main.addEventListener("keydown", (e) => {
    if (!e.target.matches?.("[data-hb-note]")) return;
    if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); handBack(); return; }
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (PTT.down) dictDiscard(); else if (D.on) dictEnd("toggle"); else main.focus({ preventScroll: true }); return; }
  });
}
