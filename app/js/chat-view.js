// A chat on screen: its transcript, its open asks as blocks, its header, and how a change from the source lands in it.
import { $, $$, esc, fmt, plural, use } from "./util.js";
import { md } from "./md.js";
import { AG, HERE } from "./catalog.js";
import { announce, main } from "./dom.js";
import { asks, isChat, isPage, items, LIVE, needsOK, S, stat } from "./store.js";
import { kidsOf, touch } from "./tree.js";
import { projName } from "./projects.js";
import { favHTML, favInner } from "./labels.js";
import { renderCol } from "./sidebar.js";
import { syncField } from "./nav.js";
import { pinchipHTML, renderMain, sidePage, siteHTML, threadOfCur } from "./main-view.js";
import { chooserHTML, sizeComposer } from "./composer.js";
import { placeToast } from "./toast.js";
import { popFollow } from "./popovers.js";
import { A, askWord, pendingOf } from "./asks.js";
import { hintPaint, renderDock, replyEl, sizeReply } from "./ask-card.js";
import { CD, cdAway, D, dictStop, pttKey } from "./voice.js";
import { placeDock } from "./dock.js";
import { saveSoon } from "./persist.js";
import { now } from "./clock.js";
import { openChat, pagesUnder } from "./sync.js";
import { source } from "./source/index.js";

/* "Waits for ⏎" only says something when dictated replies can send themselves; by default every reply waits for ⏎ */
export const okBadge = (a) => (needsOK(a) && (a.kind !== "browser" || S.autoSend) ? ` <span class="ak-ok" title="Nothing you dictate is sent for this one until you press ⏎">${a.kind === "browser" ? "Waits for ⏎" : "Needs your OK"}</span>` : "");
function stepHTML(x) { const i = x.indexOf(" "); return `<li data-step><span class="v">${esc(i < 0 ? x : x.slice(0, i))}</span><span class="d">${esc(i < 0 ? "" : x.slice(i + 1))}</span></li>`; }
/* one reply row for an ask, in its card or in its block: the mic, the ask's own draft, send. Only the card carries the contract hooks */
export function replyRowHTML(a, card) {
  const g = esc(AG[items[a.chat].agent].short), h = (n) => (card ? ` data-ask-${n}` : ""), drv = S.drive?.ask === a.id; // while you drive its tab, the reply is the hand-back note
  return `<div class="ak-in"${card ? ' id="ak-in"' : ""}><button type="button" class="ak-mic"${h("mic")} aria-pressed="false" aria-label="Dictate a reply" title="Dictate · or hold ${pttKey()}${card ? " from anywhere" : ""}">${use("i-mic", 15)}</button><span class="ak-meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><span class="lsn">Listening</span></span><textarea class="ak-rp"${h("reply")} data-hk="${a.id}" rows="1" autocomplete="off" aria-label="${drv ? `Note for ${g}, optional` : `Reply to ${g}`}${card ? "" : `: ${esc(a.text)}`}" placeholder="${drv ? `Add a note for ${g}` : a.kind === "browser" ? `Or tell ${g} what to do instead` : `Reply to ${g}`}"></textarea><span class="ak-demo" title="Demo voice is on in Settings: the mic types sample words, and they never send by themselves"${S.demoVoice ? "" : " hidden"}>demo voice</span><button type="button" class="ak-send"${h("send")} aria-label="${drv ? `Hand back to ${g}` : "Send reply"}" hidden>${use("i-up", 14)}</button></div>`;
}
/* a waiting chat's open asks sit at the end of its transcript. Each block is a place to answer its ask, with the same parts as the card */
const blockSig = (a) => `${S.drive?.ask === a.id}${S.autoSend}`; // what a block's buttons and badge depend on
function blockHTML(a) {
  const g = AG[items[a.chat].agent].short, drv = S.drive?.ask === a.id;
  const b = (act, lab, i) => `<button type="button" class="btn${i ? " sec" : ""}" data-askin="${a.id}" data-do="${act}"${act === "opt" ? ` data-i="${i}"` : ""}${drv ? "" : ` title="Click, or type ${i + 1} in the reply and press ⏎"`}>${esc(lab)}</button>`;
  const acts = a.kind !== "browser" ? a.options.map((o, i) => b("opt", o, i)).join("") : drv ? b("takeover", "Back to the tab", 0) + b("handback", `Hand back to ${g}`, 1) : b("takeover", "Take over this tab", 0) + b("skip", "Skip this step", 1);
  return `<div data-msg class="m-agent m-askp${A.open === a.id ? " incard" : ""}" data-askp="${a.id}" data-sig="${blockSig(a)}"${drv ? " data-driven" : ""} role="group" aria-label="${esc(askWord(a))}"><small>${esc(askWord(a))}${okBadge(a)}</small><span class="m-q">${fmt(a.text)}</span>${acts ? `<div class="m-ask">${acts}</div>` : ""}<div class="m-incard">Answer in the card below</div><div class="m-drv">You're driving this tab. Hand it back from the bar on the page.</div>${replyRowHTML(a, false)}<div class="ak-hint" role="status"></div></div>`;
}
const pendingHTML = (t) => pendingOf(t.id).map(blockHTML).join("");
function msgHTML(m, t, fresh) {
  const [who, text, kind] = m;
  if (who === "steps") return `<div class="m-steps${fresh ? " m-new" : ""}"><button type="button" data-steps-toggle aria-expanded="${!!t.showSteps}">${use("i-car", 12)}Worked ${text} min · ${plural(kind.length, "step")}</button><ol class="steps" aria-label="Steps"${t.showSteps ? "" : " hidden"}>${kind.map(stepHTML).join("")}</ol></div>`;
  if (kind === "qa") { const a = asks[m[3]] || (m[4] ? { text: m[4] } : null); return `<div class="m-qa${fresh ? " m-new" : ""}">${a ? `<div class="qa-q">${use(AG[t.agent].icon, 12)}<span>${esc(AG[t.agent].short)} asked: ${fmt(a.text)}</span></div>` : ""}<div data-msg class="m-you" aria-label="You: ${esc(text)}">${esc(text)}</div></div>`; }
  if (who === "meta") return `<div class="m-meta"${fresh ? ' style="animation:rise .22s var(--ease)"' : ""}>${use("i-check", 13)}${esc(text)}</div>`;
  const body = who === "you" ? esc(text) : md(text);
  return `<div data-msg class="m-${who}${who === "agent" ? " md" : ""}${fresh ? " m-new" : ""}"${who === "you" ? ' aria-label="You: ' + esc(text) + '"' : ""}>${body}</div>`;
}
function workHTML(t) { return t.status === "working" ? `<div class="m-meta m-work">${use(AG[t.agent].icon, 13)}${esc(AG[t.agent].short)} is working${t.machine !== HERE ? " on " + esc(t.machine) : ""}…</div>` : ""; }
function hdSubHTML(t) {
  const a = AG[t.agent], st = t.status, b = (k, lab, inner, cls = "") => `<button data-dk="${k}"${cls ? ` class="${cls}"` : ""} aria-haspopup="dialog" aria-expanded="false" aria-label="${esc(lab)}. Open details">${inner}</button>`;
  const dot = '<i aria-hidden="true">·</i>', pj = projName(t);
  return [b("agent", `Agent: ${a.name} ${a.ver}`, `${use(a.icon, 12)}${esc(a.short)}`), b("model", modelWords(t), esc(t.model)), b("machine", `Project ${pj} on ${t.machine}`, `${use("i-folder", 12)}${esc(pj)} · ${esc(t.machine)}`, "pj"), t.ctx == null ? "" : b("context", `Context: ${t.ctx}% used`, `${t.ctx}% context`), b("status", `Status: ${stat(t)}`, `${st !== "idle" ? `<i class="sdot ${st}" aria-hidden="true"></i>` : ""}${stat(t)}`, st === "waiting" || t.choosing ? "need" : "")].filter(Boolean).join(dot);
}
const modelWords = (t) => `Model: ${t.model}${t.effort ? `, ${t.effort} effort` : ""}`;
function mdlHTML(t) { return `<span class="mn">${esc(t.model)}</span>${t.effort ? `<span class="eff">· ${esc(t.effort)}</span>` : ""}${use("i-chevd", 10)}`; }
function crumbHTML(t) {
  const p = items[t.parent]; if (!LIVE(p)) return "";
  return `<button class="crumb" data-openid="${p.id}" aria-label="${isChat(p) ? "Follow-up to" : "About"} ${esc(p.title)}">${isChat(p) ? use(AG[p.agent].icon, 12) : favInner(p, 13)}<span>${isChat(p) ? "Follow-up to" : "About"} ${esc(p.title)}</span></button>`;
}
export function chatView(t, page, host = main, solo = false) {
  const pg = solo ? null : page || sidePage(t), own = pg && pg.parent === t.id;
  const a = AG[t.agent], n = kidsOf(t.id).filter(isPage).length;
  host.innerHTML = `<div class="view"><div class="tv${pg ? " split" : ""}${page ? " pf" : ""}">
    <section class="chat" data-owner="${t.id}" aria-label="Chat: ${esc(t.title)}">
      <div class="chat-hd">${crumbHTML(t) ? `<div class="crumbs">${crumbHTML(t)}</div>` : ""}<div class="in">
        <button data-thread-title aria-haspopup="dialog" aria-expanded="false" title="Chat details"><span class="tt">${esc(t.title)}</span><svg class="chev" width="12" height="12" aria-hidden="true"><use href="#i-chevd"/></svg></button>
        ${pg ? `<button class="tabchip" data-opentab="${pg.id}" aria-label="Show ${own ? `this chat's ${n === 1 ? "tab" : n + " tabs"}` : "the page it's about"}: ${esc(pg.title)}">${favHTML(pg, 14)}${own ? `${n} tab${n === 1 ? "" : "s"}` : "Page"}</button>` : ""}
      </div>
      <div class="hd-sub" role="group" aria-label="Chat summary">${hdSubHTML(t)}</div></div>
      <div class="convo" id="convo" role="log" aria-label="Messages"><div class="in">${t.msgs.map((m) => msgHTML(m, t)).join("")}${source.lazy && t.fixed && !t.synced && !t.msgs.length ? `<div class="m-meta m-load">Loading…</div>` : ""}${t.choosing ? chooserHTML(t) : ""}${pendingHTML(t)}${workHTML(t)}</div></div>
      <div class="cmpwrap"><div class="plain" id="plain" hidden></div><form class="cmp" id="cmp">
        <textarea data-composer data-for="${t.id}" data-hk="c:${t.id}" rows="1" aria-describedby="plain" aria-label="Reply to ${esc(a.short)}" placeholder="Reply to ${esc(a.short)}"></textarea>
        <button type="button" class="mdl" id="mdl" aria-haspopup="dialog" aria-expanded="false" aria-label="${esc(modelWords(t))}">${mdlHTML(t)}</button>
        <button type="button" class="stop" data-stop aria-label="Stop ${esc(a.short)}" title="Stop ${esc(a.short)}"${t.status === "working" ? "" : " hidden"}><i aria-hidden="true"></i></button>
        <button type="submit" class="send" aria-label="Send" disabled>${use("i-up", 15)}</button>
      </form></div>
    </section>
    ${pg ? `<section class="web" data-tab="${pg.id}" aria-label="Tab: ${esc(pg.title)}">${page ? `<button class="backchip" data-backthread="${t.id}" aria-label="Back to chat ${esc(t.title)}">${use("i-back", 13)}<span>${esc(t.title)}</span></button>` : ""}${pinchipHTML(pg)}<div class="site">${siteHTML(pg)}</div>${pg.driving && t.status === "working" ? `<div class="drive"><i></i>${esc(a.short)} is driving this tab<button data-takeover="${pg.id}">Take over</button></div>` : ""}</section>` : ""}
  </div></div>`;
  const ta = $("[data-composer]", main), d = S.drafts[t.id];
  if (d) { ta.value = d; sizeComposer(ta); $(".send", main).disabled = !d.trim(); }
  blocksReady(t);
  const c = $("#convo"); c.scrollTop = c.scrollHeight; cvEnd = true;
  cvSize.disconnect(); cvSize.observe(c);
  openChat(t);
}
/* the composer sends plain messages only. While this chat has open asks a quiet line by it says so; they are answered in their own blocks */
function syncPlain(t) {
  const el = $("#plain", main); if (!el) return;
  const n = pendingOf(t.id).length, h = n ? `Plain message · ${n === 1 ? "the ask above stays open" : `${n} asks above stay open`}` : "";
  if (el.textContent !== h) { el.textContent = h; el.hidden = !n; placeDock(); }
}
/* after the blocks are drawn: each reply shows its ask's draft, a dictation under way follows its field (or stops if the field is gone), and the hints are painted */
export function blocksReady(t) {
  $$("#convo [data-askp] .ak-rp", main).forEach((ta) => { const d = asks[ta.dataset.hk]?.draft || ""; if (ta.value !== d) ta.value = d; sizeReply(ta); });
  if (D.on && asks[D.tg] && A.open !== D.tg) { const el = replyEl(D.tg); if (el) D.el = el; else dictStop(); }
  if (CD.on && A.open !== CD.ask && !replyEl(CD.ask)) cdAway();
  syncPlain(t); hintPaint();
}
export function refreshChrome() { const t = threadOfCur(); if (t) updateChrome(t); }
export function updateChrome(t) {
  if (threadOfCur() !== t) return;
  const hs = $(".hd-sub", main); if (hs) hs.innerHTML = hdSubHTML(t);
  popFollow();
  const mb = $("#mdl", main); if (mb) { mb.innerHTML = mdlHTML(t); mb.setAttribute("aria-label", modelWords(t)); }
  const ta = $("[data-composer]", main); if (ta) { ta.placeholder = ta.ariaLabel = `Reply to ${AG[t.agent].short}`; }
  const sp = $("[data-stop]", main); if (sp) sp.hidden = t.status !== "working";
  const tt = $("[data-thread-title] .tt", main); if (tt) tt.textContent = t.title;
}
/* the source says a chat changed: new messages, where its turn stands, anything else it knows of the chat.
   A chat with an open ask is waiting on you whatever its turn is doing, and a closed chat keeps up without a redraw */
export function chatChanged({ chat, add = [], msgs, ...facts }) {
  const t = items[chat]; if (!isChat(t)) return;
  if (msgs) syncMsgs(t, msgs);
  t.msgs.push(...add);
  if (facts.status) facts.status = pendingOf(t.id).length ? "waiting" : facts.status;
  Object.assign(t, facts);
  if (t.fixed && threadOfCur() === t) t.seen = now();
  if (facts.pages && pagesUnder(t, facts.pages)) { renderCol(); if (threadOfCur() === t && !$(".tv.split", main) && sidePage(t)) renderMain(); }
  if (!LIVE(t)) { saveSoon(); return; }
  if (facts.status && !facts.lastActive) touch(t);
  add.forEach((m) => appendMsg(t, m));
  if (Object.keys(facts).length) refreshStatus(t); else saveSoon();
}
/* the whole chat as the engine has it now. Only what differs is drawn again, from the first message that changed; one you just sent stays at the end until the engine has it too */
function syncMsgs(t, list) {
  const mine = t.msgs.slice(t.synced || 0).filter((m) => m[0] === "you"), fresh = list.slice(t.synced || 0), left = mine.filter((m) => !fresh.some((x) => x[0] === "you" && x[1] === m[1]));
  const next = [...list, ...left], was = t.msgs; let i = 0;
  while (i < next.length && i < was.length && JSON.stringify(next[i].slice(0, 3)) === JSON.stringify(was[i].slice(0, 3))) i++;
  t.msgs = next; t.synced = list.length;
  if (threadOfCur() !== t || (i === next.length && i === was.length && !$(".m-load", main))) return;
  const box = $("#convo .in", main), c = $("#convo", main); if (!box) return;
  const stick = c.scrollHeight - c.scrollTop - c.clientHeight < 40;
  $(".m-load", box)?.remove();
  const drawn = [...box.children].filter((e) => !e.matches("[data-chooser], [data-askp], .m-work"));
  drawn.slice(i).forEach((e) => e.remove());
  const at = $("[data-chooser], [data-askp], .m-work", box), html = next.slice(i).map((m, k) => msgHTML(m, t, was.length > 0 && i + k >= was.length)).join("");
  if (at) at.insertAdjacentHTML("beforebegin", html); else box.insertAdjacentHTML("beforeend", html);
  if (stick || !was.length) { c.scrollTop = c.scrollHeight; cvEnd = true; }
}
export function appendMsg(t, m) {
  if (threadOfCur() !== t) return;
  const box = $("#convo .in", main); if (!box) return;
  const at = $("[data-chooser], [data-askp], .m-work", box), c = $("#convo", main);
  const stick = m[0] === "you" || c.scrollHeight - c.scrollTop - c.clientHeight < 40; // your own message always shows; anything else follows only if you were reading the end
  if (at) at.insertAdjacentHTML("beforebegin", msgHTML(m, t, true)); else box.insertAdjacentHTML("beforeend", msgHTML(m, t, true));
  syncBlocks(t);
  if (stick) c.scrollTop = c.scrollHeight;
}
/* the open asks at the end of the transcript, brought up to date in place. A block that is still wanted is never rebuilt, so its reply keeps focus, caret and words; one that has to be rebuilt gets them back */
export function syncBlocks(t) {
  if (threadOfCur() !== t) return;
  const box = $("#convo .in", main), c = $("#convo", main); if (!box) return;
  const p = pendingOf(t.id), atEnd = c.scrollHeight - c.scrollTop - c.clientHeight < 40, ae = document.activeElement, had = box.contains(ae);
  const blk = had ? ae.closest("[data-askp]") : null, was = blk ? [blk.dataset.askp, ae.matches(".ak-rp") ? [ae.selectionStart, ae.selectionEnd] : null] : null;
  $$("[data-askp]", box).forEach((b) => { const a = p.find((x) => x.id === b.dataset.askp); if (!a || b.dataset.sig !== blockSig(a)) b.remove(); });
  $(".m-work", box)?.remove();
  let prev = null;
  for (const a of p) {
    const q = `[data-askp="${a.id}"]`, first = $("[data-askp]", box);
    if (!$(q, box)) (prev || first || box).insertAdjacentHTML(prev ? "afterend" : first ? "beforebegin" : "beforeend", blockHTML(a));
    prev = $(q, box);
  }
  box.insertAdjacentHTML("beforeend", workHTML(t));
  blocksReady(t);
  if (had && !box.contains(document.activeElement)) {
    const ta = was && replyEl(was[0]); // the block you were in was rebuilt: you are still in its reply, caret where it was
    if (ta) { ta.focus({ preventScroll: true }); const [s0, s1] = was[1] || [ta.value.length, ta.value.length]; ta.setSelectionRange(s0, s1); }
    else ($("[data-composer]", main) || main).focus({ preventScroll: true });
  }
  if (atEnd) c.scrollTop = c.scrollHeight;
}
export function refreshStatus(t) {
  renderCol();
  if (threadOfCur() === t) { updateChrome(t); syncField(); const d = $(".drive", main); if (d && t.status !== "working") d.remove(); }
}
export function toggleSteps(btn) {
  const t = threadOfCur(), c = $("#convo", main); if (!t || !c) return;
  const y = btn.getBoundingClientRect().top;
  t.showSteps = !t.showSteps; saveSoon();
  $$("[data-steps-toggle]", c).forEach((b) => { b.setAttribute("aria-expanded", t.showSteps); b.nextElementSibling.hidden = !t.showSteps; });
  c.scrollTop += btn.getBoundingClientRect().top - y;
  announce(t.showSteps ? "Steps shown in this chat" : "Steps hidden");
}
/* a transcript you were reading the end of stays at its end when the window is resized, so the chip or card never ends up on its last message */
let cvEnd = true;
const keepEnd = () => { const c = $("#convo", main); if (c && cvEnd) c.scrollTop = c.scrollHeight; };
const cvSize = new ResizeObserver(keepEnd); // the header above it can wrap after the window has settled

export function wire() {
  main.addEventListener("scroll", (e) => { if (e.target.id === "convo") cvEnd = e.target.scrollHeight - e.target.scrollTop - e.target.clientHeight < 40; }, true);
  new ResizeObserver(() => { renderDock(); placeToast(); keepEnd(); }).observe(main);
}
