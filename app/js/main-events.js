// Clicks in the main view.
import { $ } from "./util.js";
import { main } from "./dom.js";
import { asks, items } from "./store.js";
import { open } from "./nav.js";
import { threadOfCur } from "./main-view.js";
import { toggleSteps } from "./chat-view.js";
import { chooseProject, setChoice, stopChat } from "./composer.js";
import { askAbout, newTab, startThread } from "./create.js";
import { backToPinned } from "./moves.js";
import { unsplit } from "./split.js";
import { focusDetail, popEl, togglePop } from "./popovers.js";
import { askInline, askOK } from "./asks.js";
import { askNext, replyClick } from "./ask-card.js";
import { D, demoOn, dictEnd, dictStart } from "./voice.js";
import { handBack, startDrive } from "./drive.js";

export function wire() {
  main.addEventListener("click", (e) => {
    const tt = e.target.closest("[data-thread-title]"); if (tt) { togglePop("details", tt); return; }
    const dk = e.target.closest("[data-dk]"); if (dk) { togglePop("details", dk); if (popEl) focusDetail(dk.dataset.dk); return; }
    const md = e.target.closest("#mdl"); if (md) { togglePop("model", md); return; }
    const st = e.target.closest("[data-steps-toggle]"); if (st) { toggleSteps(st); return; }
    const blk = e.target.closest("[data-askp]"); if (blk && replyClick(e, asks[blk.dataset.askp])) return;
    const pz = e.target.closest("[data-pz]"); if (pz) { const a = asks[pz.dataset.pz]; if (askOK(a)) startDrive(items[a.tab], a); return; }
    const ai = e.target.closest("[data-askin]"); if (ai) { askInline(asks[ai.dataset.askin], ai.dataset.do, +ai.dataset.i); return; }
    if (e.target.closest("[data-stop]")) { stopChat(); return; }
    if (e.target.closest("[data-handback]")) { handBack(); return; }
    if (e.target.closest("[data-hb-mic]")) { const n = $("[data-hb-note]", main); if (D.on && D.tg === "hb") dictEnd("toggle"); else dictStart(n, "toggle", "hb"); n.focus({ preventScroll: true }); return; }
    const dm = e.target.closest("[data-demo-on]"); if (dm) { demoOn(dm.dataset.demoOn); return; }
    if (e.target.closest("[data-hb-more]")) { askNext({ anim: true, skipNote: true }); return; }
    const chp = e.target.closest("[data-chp]"); if (chp) { const t = threadOfCur(); if (t?.choosing) setChoice(t, chp.dataset.chp); return; }
    if (e.target.closest("[data-chgo]")) { const t = threadOfCur(); if (t?.choosing) chooseProject(t, t.choosing.sel); return; }
    const tk = e.target.closest("[data-takeover]"); if (tk) { startDrive(items[tk.dataset.takeover]); return; }
    const ot = e.target.closest("[data-opentab]"); if (ot) { open(ot.dataset.opentab); ($(".backchip", main) || $(".askchip", main))?.focus(); return; }
    const oi = e.target.closest("[data-openid]"); if (oi) { open(oi.dataset.openid); $("[data-composer]", main)?.focus(); return; }
    const bt = e.target.closest("[data-backthread]"); if (bt) { open(bt.dataset.backthread); $(".tabchip", main)?.focus(); return; }
    const ap = e.target.closest("[data-askpage]"); if (ap) { askAbout(ap.dataset.askpage); return; }
    const bp = e.target.closest("[data-backpin]"); if (bp) { backToPinned(bp.dataset.backpin); main.focus({ preventScroll: true }); return; }
    if (e.target.closest("[data-unsplit]")) { unsplit(); ($("[data-composer]", main) || main).focus({ preventScroll: true }); return; }
    if (e.target.closest("[data-startthread]")) { startThread(); return; }
    if (e.target.closest("[data-newtab]")) newTab();
  });
}
