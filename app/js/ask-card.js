// The ask chip and card in the dock, and the reply row the card shares with the blocks in the transcript.
import { $, $$, esc, fmt, short, use } from "./util.js";
import { AKS, kb } from "./platform.js";
import { cancel } from "./clock.js";
import { AG } from "./catalog.js";
import { announce, col, dock, field, main, palwrap } from "./dom.js";
import { asks, items, LIVE, needsOK, S } from "./store.js";
import { projName } from "./projects.js";
import { favInner } from "./labels.js";
import { focusSel } from "./sidebar.js";
import { afterNav, colShown, isNarrow, setCol } from "./layout.js";
import { fieldLabel, open } from "./nav.js";
import { siteHTML, threadOfCur } from "./main-view.js";
import { blocksReady, okBadge, replyRowHTML } from "./chat-view.js";
import { placeToast, toast } from "./toast.js";
import { hideSuggest } from "./results.js";
import { closePalette, palReturn } from "./palette.js";
import { reduceMQ } from "./spaces.js";
import { hidePop, popEl, popTrigger } from "./popovers.js";
import { hideHC } from "./hovercard.js";
import { closeMenu, menuEl, menuOrigin } from "./menu.js";
import { A, askHere, askOK, askPlace, askQueue, asksHere, askWord, resolveAsk } from "./asks.js";
import {
  autoFor, CD, cdAway, cdLen, cdStop, D, demoOn, dictDiscard, dictEdited, dictEnd, dictStart, dictStop, PK, PTT, pttKey, pttMods, UNSENT,
} from "./voice.js";
import { handBack, startDrive } from "./drive.js";
import { placeDock } from "./dock.js";
import { saveSoon } from "./persist.js";

/* an ask is answered in its own place: its card while that is open, otherwise its block in the transcript. The composer is neither */
const placeEl = (id) => { if (A.open === id) return $(".ak", dock); const b = main.querySelector(`[data-askp="${id}"]`); return b?.offsetParent ? b : null; };
export const replyEl = (id) => { const p = placeEl(id); return p ? $(".ak-rp", p) : null; };
export const setNote = (id, n) => { A.note = n; A.noteFor = id; };
const spWord = (sp) => (sp.emoji ? sp.emoji + " " : "") + sp.name;
/* where the asks outside this Space are: one place is named, several are "elsewhere" */
function elsewhere(list) { const ps = [...new Set(list.map((a) => spWord(askPlace(a))))]; return ps.length === 1 ? `in ${ps[0]}` : "elsewhere"; }
function chipHTML(q) {
  const here = q.filter(askHere).length, out = q.filter((a) => !askHere(a)), el = out.length, n = here || el, w = el ? elsewhere(out) : "";
  return `<button type="button" class="akchip" data-akchip aria-label="${q.length} ${q.length === 1 ? "ask needs" : "asks need"} you${el ? `, ${el} ${esc(w)}` : ""}. Open the next one" aria-keyshortcuts="${AKS}+J" title="Answer · ${kb("J")}, or hold ${pttKey()} to talk"><i class="sdot waiting" aria-hidden="true"></i><span class="akc-n"${here && !colShown() ? " data-ask-count" : ""}>${here && el ? `${n} here` : `${n} need${n === 1 ? "s" : ""} you`}</span>${el ? `<span class="akc-s">· ${here ? `${el} ` : ""}${esc(w)}</span>` : ""}<kbd aria-hidden="true">${kb("J")}</kbd></button>`;
}
function chipBigHTML(a, carry) {
  const t = items[a.chat], sp = askPlace(a), br = a.kind === "browser", n = carry ? asksHere() : 0; // with the column away, the arrival chip carries the count too
  const why = (br ? "needs you in the browser" : needsOK(a) ? "needs your OK" : "needs you") + (sp ? `${br ? " ·" : " in"} ${spWord(sp)}` : "");
  return `<button type="button" class="akchip big" data-akchip data-askid="${a.id}" aria-label="${esc(askWord(a))}, in ${esc(t.title)}${sp ? `, ${esc(sp.name)}` : ""}: ${esc(a.text)} Answer" aria-keyshortcuts="${AKS}+J"><span class="ic">${use(AG[t.agent].icon, 16)}</span><span class="akc-b"><span class="akc-t"><b>${esc(t.title)}</b><span>${esc(why)}</span>${n ? `<span class="akc-c" data-ask-count role="img" aria-label="${n} need${n === 1 ? "s" : ""} you in this Space" title="${n} need${n === 1 ? "s" : ""} you in this Space"><i class="sdot waiting" aria-hidden="true"></i>${n}</span>` : ""}</span><span class="akc-q">${fmt(a.text)}</span></span><span class="akc-k" aria-hidden="true"><span>Reply <kbd>${kb("J")}</kbd></span>${talkElsewhere() ? "" : `<span>Talk <kbd>hold ${pttKey()}</kbd></span>`}</span></button>`;
}
function cardHTML(a) {
  const t = items[a.chat], g = AG[t.agent], br = a.kind === "browser", tab = items[a.tab], drv = S.drive?.ask === a.id;
  const sp = askPlace(a);
  const kbdn = (n) => `<kbd aria-hidden="true">${n}</kbd>`;
  let mid = "";
  if (br) mid = `<div class="ak-shot"><div class="ak-thumb" aria-hidden="true"><div class="mini" inert>${siteHTML(tab)}</div><div class="cap">${favInner(tab, 13)}<span>${esc(tab.title)}${LIVE(tab) ? "" : " · closed"}</span></div></div>
      <div class="ak-acts"><button type="button" class="ak-o pri" data-ask-takeover${drv ? "" : ` title="Click, or type 1 and press ⏎"`}>${drv ? "" : kbdn(1)}<span>${drv ? "Back to the tab" : "Take over this tab"}</span></button><button type="button" class="ak-o" data-ask-skip${drv ? "" : ` title="Click, or type 2 and press ⏎"`}>${drv ? "" : kbdn(2)}<span>Skip this step</span></button><span class="note">${drv ? `You're driving it. ⏎ below hands back with your note.` : `${esc(g.short)} is paused on this tab and keeps working on the rest.`}</span></div></div>`;
  else if (a.options.length) mid = `<div class="ak-opts" role="group" aria-label="Suggested answers">${a.options.map((o, i) => `<button type="button" class="ak-o${i ? "" : " pri"}" data-ask-option data-i="${i}" title="${a.notes?.[i] ? esc(a.notes[i]) + " · " : ""}Click, or type ${i + 1} and press ⏎">${kbdn(i + 1)}<span>${esc(o)}</span></button>`).join("")}</div>`;
  return `<section class="ak" data-ask data-askid="${a.id}" role="dialog" aria-label="${esc(askWord(a))}: ${esc(t.title)}" aria-describedby="ak-q" tabindex="-1">
    <div class="ak-hd">${use(g.icon, 14)}<b>${esc(t.title)}</b><span class="w">· ${sp ? esc((sp.emoji + " " + sp.name).trim()) + " · " : ""}${esc(projName(t))} on ${esc(t.machine)}</span><span class="ak-nav" id="ak-nav"></span></div>
    <div class="ak-q" id="ak-q"><small>${esc(askWord(a))}${okBadge(a)}</small>${fmt(a.text)}</div>${mid}
    ${replyRowHTML(a, true)}
    <div class="ak-ft"><span class="ak-hint" id="ak-hint" role="status"></span><span class="ak-r"><button type="button" data-ask-later aria-keyshortcuts="Escape">Later <kbd aria-hidden="true">esc</kbd></button><button type="button" data-ask-open aria-keyshortcuts="${AKS}+Enter">Open chat <kbd aria-hidden="true">${kb("⏎")}</kbd></button></span></div></section>`;
}
export const driveShown = () => !!S.drive && !!$(".hb", main);
/* where holding the voice shortcut goes instead of to the newest ask: the note of the tab you drive, or the block you are in. The arrival chip offers Talk only when it would reach its own ask */
export const talkElsewhere = () => driveShown() || !!document.activeElement?.closest?.("[data-askp]");
/* a tab an agent paused for you, on screen but not being driven (you came by its row, or took over another tab since): a slim bar says so.
   What you had typed for it is the ask's one text, and Resume brings the hand-back bar back with it */
function syncPaused() {
  $$("[data-tab]", main).forEach((pane) => {
    const id = pane.dataset.tab, a = S.drive?.tab === id ? null : Object.values(asks).filter((x) => x.kind === "browser" && x.tab === id && askOK(x)).sort((x, y) => x.seq - y.seq)[0];
    const g = a ? esc(AG[items[a.chat].agent].short) : "";
    const h = a ? `<i class="sdot waiting" aria-hidden="true"></i><b>Paused for you</b>${a.draft ? `<span>· note saved</span>` : ""}<button type="button" data-pz="${a.id}" aria-label="${a.draft ? `Resume driving this tab. Your note for ${g} is saved` : "Take over this tab"}">${a.draft ? "Resume driving" : "Take over this tab"}</button>` : "";
    let b = $(":scope > .pz", pane);
    if (!h) { b?.remove(); return; }
    if (!b) { pane.insertAdjacentHTML("beforeend", `<div class="pz" role="group" aria-label="${g} paused this tab for you"></div>`); b = $(":scope > .pz", pane); }
    if (b.dataset.h !== h) { const had = b.contains(document.activeElement); b.innerHTML = h; b.dataset.h = h; if (had) $("button", b).focus({ preventScroll: true }); }
  });
}
/* is this ask's block on screen in the transcript right now? */
function blockSeen(id) {
  const b = main.querySelector(`#convo [data-askp="${id}"]`), c = $("#convo", main); if (!b?.offsetParent || !c) return false;
  const r = b.getBoundingClientRect(), v = c.getBoundingClientRect();
  return r.top < v.bottom - 48 && r.bottom > v.top + 24;
}
export function renderDock({ fresh = false } = {}) {
  saveSoon(); syncPaused();
  if (A.open && !askOK(asks[A.open])) cardClose();
  if (A.feat && !askOK(asks[A.feat])) A.feat = null;
  if (A.open) { hbSync(askQueue()); cardSync(); placeDock(); return; }
  /* while you drive a tab, its hand-back bar is that ask's UI; the chip stays for anything else, with the same count as the header */
  const drv = driveShown() ? S.drive.ask : null, q = askQueue();
  const merged = hbSync(q);
  const f = A.feat && A.feat !== drv && !(isNarrow() && !merged && blockSeen(A.feat)) ? asks[A.feat] : null; // in a narrow window the big chip would sit right under the block it announces: the small chip does there
  const h = !q.some((a) => a.id !== drv) ? "" : f ? chipBigHTML(f, !colShown() && !merged) : merged ? "" : chipHTML(q);
  if (dock.dataset.sig !== h) {
    const had = dock.contains(document.activeElement);
    dock.innerHTML = h; dock.dataset.sig = h;
    const c = $(".akchip", dock);
    if (c && fresh) c.classList.add("new");
    if (had) (c || main).focus({ preventScroll: true });
  }
  placeDock();
}
/* one place to answer at a time: while the card is open for an ask, the same ask in the transcript points at the card */
function markInCard() { $$("#convo [data-askp]", main).forEach((b) => b.classList.toggle("incard", b.dataset.askp === A.open)); const t = threadOfCur(); if (t) blocksReady(t); }
/* in a narrow window there is no room for a chip above the driving bar, and with the column away the header's count is out of sight: either way the bar carries the count itself */
function hbSync(q) {
  const hb = $(".hb", main); if (!hb || !S.drive) return false;
  const away = !colShown(), tight = main.clientWidth < 560, merged = tight || away;
  const rest = q.filter((a) => a.id !== S.drive.ask).length, here = q.filter(askHere).length, n = here || q.length - here;
  const h = merged && !A.open && (rest || (away && here)) ? `<i class="sdot waiting" aria-hidden="true"></i><span${here && away ? " data-ask-count" : ""}>${n} need${n === 1 ? "s" : ""} you${here ? "" : ` · ${esc(elsewhere(q))}`}</span>` : "";
  let b = $("[data-hb-more]", hb);
  hb.classList.toggle("tight", tight);
  if (!h) { b?.remove(); return merged; }
  if (!b) { $("b", hb).insertAdjacentHTML("afterend", `<button type="button" class="hb-more" data-hb-more aria-keyshortcuts="${AKS}+J"></button>`); b = $("[data-hb-more]", hb); }
  if (b.dataset.h !== h + rest) { b.innerHTML = h; b.dataset.h = h + rest; b.disabled = !rest; b.title = rest ? `Answer · ${kb("J")}` : "The one you're driving"; b.setAttribute("aria-label", rest ? `${rest} more ${rest === 1 ? "ask needs" : "asks need"} you. Open the next one` : "1 ask needs you: the tab you're driving"); }
  return merged;
}
export function sizeReply(ta) { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 100) + "px"; }
export function cardOpen(id, { anim = false, focus = true } = {}) {
  const a = asks[id]; if (!askOK(a)) return false;
  if (A.open === id) { if (focus) $("[data-ask-reply]", dock)?.focus({ preventScroll: true }); return true; }
  if (A.open) cardStash();
  else {
    if (D.on && D.tg !== "hb") dictStop(); // the card takes over from a block: its mic and countdown stop, its words are the ask's draft already
    cdAway();
    const ae = document.activeElement, r = !palwrap.hidden ? palReturn : popEl?.contains(ae) ? popTrigger : menuEl?.contains(ae) ? menuOrigin() : ae;
    A.ret = r && r !== document.body && !dock.contains(r) ? r : null;
    A.fieldText = ae === field && field.value !== fieldLabel() ? field.value : null; // the field resets itself on blur; what you were typing comes back with the focus
    A.retK = !A.ret ? null : A.ret.matches("[data-composer]") ? "composer" : A.ret.id === "needs" ? "#needs" : focusSel(A.ret);
    closePalette(false); hidePop(false); closeMenu(false); hideHC(); hideSuggest();
    if (isNarrow() && S.colOpen) setCol(false, { focus: false });
  }
  A.open = id; A.last = id; A.feat = null; A.note = ""; cancel(A.featT);
  dock.innerHTML = cardHTML(a); dock.dataset.sig = "";
  if (anim && !reduceMQ.matches) $(".ak", dock).classList.add("popin");
  const ta = $("[data-ask-reply]", dock); ta.value = a.draft || ""; sizeReply(ta);
  markInCard();
  hbSync(askQueue()); cardSync(); placeDock(); placeToast();
  if (focus) { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); }
  return true;
}
/* leaving a card (to another ask, or away) stops the mic and any countdown, and keeps what was typed with its ask */
function cardStash() {
  if (D.tg === A.open) dictStop();
  if (CD.ask === A.open) cdAway();
  const a = asks[A.open], ta = $("[data-ask-reply]", dock);
  if (a && a.state === "pending" && ta) a.draft = ta.value;
}
export function cardClose({ restore = true } = {}) {
  if (!A.open) return;
  cardStash();
  const had = dock.contains(document.activeElement);
  A.open = null; dock.innerHTML = ""; dock.dataset.sig = ""; markInCard();
  renderDock();
  if (restore && had) focusBack();
  A.ret = A.retK = A.fieldText = null; placeToast();
}
function focusBack() {
  const r = A.ret, k = A.retK;
  let el = r && document.contains(r) && r.offsetParent !== null && !r.closest("[inert]") ? r : null;
  if (!el && k === "composer") el = $("[data-composer]", main);
  else if (!el && k === "#needs") el = $("#needs");
  else if (!el && k) el = col.querySelector(`[data-pin]${k}, [data-nav]${k}`);
  if (el?.closest("[inert]")) el = null;
  (el || main).focus({ preventScroll: true });
  if (el === field && A.fieldText != null) { field.value = A.fieldText; field.setSelectionRange(field.value.length, field.value.length); field.dispatchEvent(new Event("input")); }
}
function cardSync() {
  const a = asks[A.open], nav = $("#ak-nav", dock); if (!a || !nav) return;
  const q = askQueue(), i = q.findIndex((x) => x.id === a.id);
  const n = asksHere(), cnt = !colShown() && n ? `<span class="ak-cnt" data-ask-count><i class="sdot waiting" aria-hidden="true"></i>${n} need${n === 1 ? "s" : ""} you</span>` : ""; // with the column away and the card open, the card carries the count
  const h = cnt + (q.length > 1 ? `<span title="Ask ${i + 1} of ${q.length}, counting every Space">${i + 1} of ${q.length}</span><button type="button" class="pv" data-ask-prev aria-label="Previous ask">${use("i-car", 12)}</button><button type="button" data-ask-next aria-label="Next ask" aria-keyshortcuts="${AKS}+J" title="Next · ${kb("J")}">${use("i-car", 12)}</button>` : "");
  if (nav.dataset.h !== h) { const had = nav.contains(document.activeElement); nav.innerHTML = h; nav.dataset.h = h; if (had) $("[data-ask-reply]", dock).focus({ preventScroll: true }); }
  hintPaint();
}
/* the line under the reply says what the keys do right now. Below 440px it uses the short form */
export const MISS = "Didn't catch that. Try again or type.";
const NOTSENT = "Not sent. ⏎ sends when you're ready.";
const two = (long, short) => `<span class="h-l">${long}</span><span class="h-s">${short}</span>`;
/* a lone digit in a reply points at an answer. Not while you drive the ask's tab: the reply is the note then, and a digit there is just text */
export const pickOf = (a, v) => { if (!a || S.drive?.ask === a.id || !/^[1-9]$/.test(v)) return null; const i = +v - 1; return i < (a.kind === "browser" ? 2 : a.options.length) ? i : null; };
function noteHTML(n, tg) {
  if (n !== MISS) return `<span${/⏎/.test(n) ? ' class="h-go"' : ""}>${esc(n)}</span>`;
  return `<span>${two(MISS, "Didn't catch that.")}</span>${S.demoVoice ? "" : `<i aria-hidden="true">·</i><button type="button" data-demo-on="${tg}">Use demo voice</button>`}`;
}
function hintHTML(tg) {
  const sep = `<i aria-hidden="true">·</i>`, kesc = (w) => `<kbd>esc</kbd> ${w}`, go = tg === "hb" || S.drive?.ask === tg ? "hands back" : "sends"; // while you drive its tab, an ask's reply is the hand-back note
  if (CD.on && CD.ask === tg) return `<span class="cd" aria-hidden="true">Sending in <span data-cd-n></span>…</span><span class="sr">Sending in ${CD.len} seconds.</span>${sep}<button type="button" data-cd-edit aria-label="Edit, don't send yet">Edit</button>${sep}<button type="button" data-cd-cancel aria-label="Cancel and discard" aria-keyshortcuts="Escape">Cancel <kbd class="h-l" aria-hidden="true">(esc)</kbd></button>`;
  if (D.on && D.tg === tg) {
    const deaf = D.noReal && !D.sim && !D.fed;
    if (PTT.down) { // said while you hold: what letting go will do
      const n = tg !== "hb" && autoFor(asks[tg]) ? cdLen(replyEl(tg)?.value) : 0;
      return `<span>${deaf ? two("No microphone or speech service here", "No microphone here") : n ? two(`Release ${pttKey()} to send in ${n} s`, `Release to send in ${n} s`) : two(`Release ${pttKey()}, then ⏎ ${go}`, `Release, then ⏎ ${go}`)} · ${kesc("discards")}</span>`;
    }
    return `<span>${deaf ? two("No microphone or speech service here", "No microphone here") : "Listening"} · ${kesc("stops")}<span class="h-l"> · ⏎ ${go}</span></span>${deaf && !S.demoVoice ? `${sep}<button type="button" data-demo-on="${tg}">Use demo voice</button>` : ""}`;
  }
  if (tg === "hb") return A.hbNote ? noteHTML(A.hbNote, tg) : "";
  const a = asks[tg], pk = pickOf(a, replyEl(tg)?.value ?? "");
  if (pk != null) return `<span class="h-go">${a.kind === "browser" ? (pk ? "⏎ to skip this step" : "⏎ to take over this tab") : two(`⏎ to send “${esc(short(a.options[pk], 30))}”`, "⏎ to send")}</span>`;
  if (A.note && A.noteFor === tg) return noteHTML(A.note, tg);
  if (UNSENT.has(tg)) { if ((a?.draft || "").trim()) return noteHTML(NOTSENT, tg); UNSENT.delete(tg); }
  /* at rest the line says how to talk and, before you do, what happens when you let go */
  return `<span class="h-rest">${autoFor(a) ? two(`Hold ${pttKey()} to talk · sends ${S.autoSend} s after you let go`, `Hold ${pttKey()} · sends after ${S.autoSend} s`) : two(`Hold ${pttKey()} to talk · ⏎ ${go}`, `Hold ${pttKey()} · ⏎ ${go}`)}</span><span class="h-idle">⏎ ${go}</span>`;
}
const ACTS = "[data-ask-option], [data-ask-takeover], [data-ask-skip], [data-askin]";
export function hintPaint() {
  let moved = false;
  const paint = (tg, root, lab) => {
    const hb = tg === "hb", st = root && $(hb ? ".hb-st" : ".ak-hint", root), wrap = root && $(hb ? ".hb-in" : ".ak-in", root); if (!st || !wrap) return;
    const h = hintHTML(tg), on = D.on && D.tg === tg, cd = CD.on && CD.ask === tg, inp = $("textarea, input", wrap), mic = $(".ak-mic", wrap);
    if (st.dataset.h !== h) { st.innerHTML = h; st.dataset.h = h; moved = moved || hb; }
    wrap.classList.toggle("live", on);
    if (!inp.dataset.ph) inp.dataset.ph = inp.placeholder; inp.placeholder = on ? (hb ? "Say your note…" : "Say your reply…") : inp.dataset.ph;
    mic.setAttribute("aria-pressed", on); mic.setAttribute("aria-label", on ? "Stop dictating" : lab);
    if (hb) return;
    const sb = $(".ak-send", wrap), pk = pickOf(asks[tg], inp.value), bar = $(".cdbar", wrap);
    if (sb.dataset.cd !== String(cd)) { sb.dataset.cd = cd; sb.innerHTML = cd ? `<b data-cd-n aria-hidden="true"></b>` : use("i-up", 14); }
    sb.setAttribute("aria-label", cd ? "Send now" : S.drive?.ask === tg ? `Hand back to ${AG[items[asks[tg].chat].agent].short}` : "Send reply");
    sb.hidden = !inp.value.trim();
    [...$$("[data-cd-n]", st), ...$$("[data-cd-n]", wrap)].forEach((x) => (x.textContent = CD.n));
    if (cd && !bar) wrap.insertAdjacentHTML("beforeend", `<i class="cdbar" aria-hidden="true" style="animation-duration:${CD.len}s"></i>`); else if (!cd && bar) bar.remove();
    $$(ACTS, root).forEach((b, i) => b.classList.toggle("hl", i === pk)); // a lone 1, 2 or 3 points at an answer; Enter sends it
  };
  if (A.open) {
    paint(A.open, $(".ak", dock), "Dictate a reply");
    const k = $("[data-ask-later] kbd", dock); if (k) k.hidden = CD.on || (D.on && D.tg === A.open); // Esc is Later only when it isn't stopping or discarding
  }
  $$("#convo [data-askp]:not(.incard)", main).forEach((b) => paint(b.dataset.askp, b, "Dictate a reply"));
  $$(".ak-demo").forEach((x) => (x.hidden = !S.demoVoice));
  paint("hb", $(".hb", main), "Dictate the note");
  if (moved) placeDock(); // the hand-back bar grew or shrank: the chip and toast keep clear of it
}
export function askLater({ restore = true } = {}) { if (!A.open) return; cardClose({ restore }); announce("Put away. It still needs you."); }
export function askNext({ anim = false, skipNote = false } = {}) {
  const q = askQueue();
  if (!q.length) { if (!$(".toast")) toast("Nothing needs you right now", null, { ms: 2200 }); announce("Nothing needs you right now"); return false; }
  if (A.open) { cardStep(1); return true; }
  const drv = driveShown() ? S.drive.ask : null, note = drv && $("[data-hb-note]", main);
  if (note && !skipNote && document.activeElement !== note) { note.focus({ preventScroll: true }); return true; }
  const rest = q.filter((a) => a.id !== drv); if (!rest.length) return true;
  const pickId = [A.feat, A.last].find((id) => id !== drv && askOK(asks[id])) || rest[0].id;
  return cardOpen(pickId, { anim });
}
function cardStep(d) {
  const q = askQueue(), i = q.findIndex((x) => x.id === A.open), nx = q[(i + d + q.length) % q.length];
  if (nx && nx.id !== A.open) cardOpen(nx.id); else $("[data-ask-reply]", dock)?.focus({ preventScroll: true });
}
/* ⏎ (or the send button, or the countdown) in an ask's reply, in its card or its block: it answers that ask and no other */
export function askSend(id, via = "enter") {
  const a = asks[id], root = placeEl(id), ta = root && $(".ak-rp", root); if (!askOK(a) || !ta) return;
  if (D.tg === id) dictStop();
  const text = ta.value.trim(), pk = pickOf(a, ta.value);
  if (pk != null && via !== "auto") { setDraft(a, "", null); $$(ACTS, root)[pk].click(); return; } // a lone 1, 2 or 3 was pointing at an answer: the same as clicking it
  if (S.drive?.ask === id) { handBack(); return; } // while you drive its tab the reply is the hand-back note, and ⏎ here is Hand back
  if (!text || pk != null) { cdStop(); setNote(id, a.options.length ? "Type a reply, pick an answer, or hold " + pttKey() + " to talk." : "Type a reply, or hold " + pttKey() + " to talk."); hintPaint(); return; }
  resolveAsk(a, "answer", text, { via });
}
/* Open chat: the same ask, in its block in the chat, with the reply you had started. The composer and its text are not touched */
function openChatOf(a) {
  cardClose({ restore: false });
  open(a.chat); afterNav();
  const hb = $("[data-hb-note]", main), ta = replyEl(a.id); if (!ta) return;
  if (!ta.offsetParent && hb) { hb.focus({ preventScroll: true }); return; } // you are driving its tab: its words are in the bar
  ta.closest("[data-askp]").scrollIntoView({ block: "nearest" });
  ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length);
}
/* the reply row's buttons, and the reply's typing and keys, work the same in the card and in a block */
export function replyClick(e, a) {
  const on = (s) => e.target.closest(s), ta = replyEl(a?.id); if (!ta) return false;
  if (on(".ak-mic")) { if (D.on && D.tg === a.id) dictEnd("toggle"); else dictStart(ta, "toggle", a.id); ta.focus({ preventScroll: true }); }
  else if (on("[data-demo-on]")) demoOn(a.id);
  else if (on(".ak-send")) askSend(a.id);
  else if (on("[data-cd-edit]")) { cdStop(); setNote(a.id, NOTSENT); hintPaint(); ta.focus({ preventScroll: true }); }
  else if (on("[data-cd-cancel]")) dictDiscard();
  else return false;
  return true;
}
export function replyInput(e, a) {
  const ta = e.target; sizeReply(ta);
  if (e.isTrusted || e.edit) { if (CD.ask === a?.id) cdStop(); dictEdited(ta); if (A.noteFor === a?.id && (A.note !== NOTSENT || !ta.value.trim())) A.note = ""; } // "Not sent" stays for as long as there are words that didn't go
  if (a) setDraft(a, ta.value, ta);
  hintPaint(); placeToast();
}
/* one text per ask. Its card reply, its block reply and, while you drive its tab, the hand-back note are views of that text: typing in one shows in the others.
   A tab you took over with no ask keeps the note itself */
export const noteHome = (d = S.drive) => (d ? asks[d.ask] || items[d.tab] : null);
export function setDraft(home, v, from) {
  home.draft = v;
  const views = [A.open === home.id && $(".ak-rp", dock), main.querySelector(`[data-askp="${home.id}"] .ak-rp`), S.drive?.ask === home.id && $("[data-hb-note]", main)].filter(Boolean);
  for (const el of views) if (el !== from && el.value !== v) { el.value = v; if (el.matches(".ak-rp")) sizeReply(el); }
  if (D.el !== from && views.includes(D.el)) dictEdited(D.el); // a mic listening in another view carries on after what you typed here
}
export function replyKey(e, a, ta) {
  const cd = CD.on && CD.ask === a.id; // only this ask's countdown: Esc or a key in another ask's reply leaves it alone
  if (e.key === "Escape" && (cd || PTT.down || (D.on && D.tg === a.id))) { if (cd || PTT.down) dictDiscard(); else { dictEnd("toggle"); ta.focus({ preventScroll: true }); } return true; }
  if (e.target === ta && e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.isComposing) { askSend(a.id); return true; }
  if (cd && !modOnly(e) && !(e.code === PK.code && pttMods(e))) { cdStop(); setNote(a.id, NOTSENT); hintPaint(); }
  return false;
}
export const modOnly = (e) => ["Shift", "Alt", "Control", "Meta", "CapsLock"].includes(e.key);
/* a press outside the card puts it away when the button comes up, not before: the page then moves under the pointer (the block gets its reply back, the transcript loses the card's room), and a click on an answer there must still land */
let lateClose = null;

export function wire() {
  document.addEventListener("focusin", () => renderDock());
  document.addEventListener("focusout", (e) => { if (!e.relatedTarget) queueMicrotask(renderDock); }); // focus went nowhere (a click on empty space): the chip is brought up to date all the same
  dock.addEventListener("click", (e) => {
    const on = (s) => e.target.closest(s), a = asks[A.open];
    if (on("[data-akchip]")) { askNext({ anim: true, skipNote: true }); return; }
    if (!a || replyClick(e, a)) return;
    const o = on("[data-ask-option]");
    if (o) resolveAsk(a, "answer", a.options[+o.dataset.i], { picked: true });
    else if (on("[data-ask-takeover]")) startDrive(items[a.tab], a);
    else if (on("[data-ask-skip]")) resolveAsk(a, "skip");
    else if (on("[data-ask-later]")) askLater();
    else if (on("[data-ask-open]")) openChatOf(a);
    else if (on("[data-ask-prev]")) cardStep(-1);
    else if (on("[data-ask-next]")) cardStep(1);
  });
  dock.addEventListener("input", (e) => { if (e.target.matches("[data-ask-reply]")) replyInput(e, asks[A.open]); });
  dock.addEventListener("keydown", (e) => {
    const a = asks[A.open]; if (!a) return;
    const ta = $("[data-ask-reply]", dock), mod = e.metaKey || e.ctrlKey;
    if (e.key === "Enter" && mod) { e.preventDefault(); e.stopPropagation(); openChatOf(a); return; }
    if (replyKey(e, a, ta)) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); askLater(); return; }
    if (e.key === "Tab") {
      const f = $$("button, textarea", dock).filter((x) => !x.hidden && x.offsetParent !== null), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  document.addEventListener("mousedown", (e) => {
    if (e.target.closest("[data-akchip], [data-hb-more], #needs, .toast button")) { e.preventDefault(); return; } // opening an ask by mouse leaves focus where it was, so Esc can give it back
    removeEventListener("mouseup", lateClose, true);
    if (A.open && !dock.contains(e.target) && !e.target.closest(".toast")) addEventListener("mouseup", (lateClose = () => askLater({ restore: false })), { once: true, capture: true });
  });
}
