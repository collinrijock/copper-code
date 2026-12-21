// Settings: appearance, when Today settles, and voice.
import { esc } from "./util.js";
import { MAC } from "./platform.js";
import { announce } from "./dom.js";
import { S, SETTLE_OPTS } from "./store.js";
import { renderCol } from "./sidebar.js";
import { markSoon, sweep } from "./close.js";
import { PK, PTT_DEF, pttKey, pttSpoken, REC, samePtt } from "./voice.js";

const darkMQ = matchMedia("(prefers-color-scheme: dark)");
const themePref = () => document.documentElement.dataset.pref || "auto";
function applyTheme() { const p = themePref(); document.documentElement.dataset.theme = p === "dark" || (p === "auto" && darkMQ.matches) ? "dark" : "light"; }
export function setTheme(p) { document.documentElement.dataset.pref = p; try { localStorage.setItem("cc-theme", p); } catch (e) {} applyTheme(); announce(`Appearance: ${p === "auto" ? "Auto, follows the system" : p}`); }
export function setSettle(k) {
  const o = SETTLE_OPTS.find((x) => x[0] === k); if (!o) return;
  S.after = o[1]; markSoon(); renderCol();
  announce(o[1] === Infinity ? "Today items never settle" : `Today items settle after ${o[2]} idle`);
  sweep();
}
export function settingsHTML() {
  const p = themePref();
  return `<div class="hd"><b>Settings</b><span>Copper Code</span></div>
  <div class="grp" style="padding:10px 16px 14px"><div id="appl" class="slab">Appearance</div>
  <div class="seg" role="radiogroup" aria-labelledby="appl">${[["light", "Light"], ["dark", "Dark"], ["auto", "Auto"]].map(([k, l]) => `<button role="radio" data-theme-set="${k}" aria-checked="${p === k}">${l}</button>`).join("")}</div>
  <div class="sub2" style="margin:7px 0 0">${p === "auto" ? `Auto follows your system, now ${document.documentElement.dataset.theme}.` : "Auto follows your system."}</div></div>
  <div class="grp" style="padding:10px 16px 14px"><div id="setl" class="slab">Settle Today items after</div>
  <div class="seg" role="radiogroup" aria-labelledby="setl">${SETTLE_OPTS.map(([k, ms, l]) => `<button role="radio" data-settle="${k}" aria-checked="${S.after === ms}">${l}</button>`).join("")}</div>
  <div class="sub2" style="margin:7px 0 0">${S.after === Infinity ? "Today items stay until you close them." : `Idle tabs and chats in Today move to Library › Settled, with what's under them.`} Pinned items never settle.</div></div>
  <div class="grp" style="padding:10px 16px 14px"><div class="swrow"><div id="pttl" class="slab">Voice shortcut</div><span class="pttrow"><kbd class="k${REC ? " rec" : ""}" id="pttkey">${REC ? "Press keys…" : esc(pttKey())}</kbd><button type="button" data-ptt-change aria-pressed="${REC}" aria-describedby="pttd" aria-label="${REC ? "Cancel recording" : `Change the voice shortcut, now ${esc(pttSpoken())}`}">${REC ? "Cancel" : "Change"}</button></span></div>
  <div class="sub2" id="pttd" role="status" style="margin:7px 0 0">${REC ? esc(REC === true ? `Press the new shortcut: ${MAC ? "⌃, ⌥ or ⌘" : "Ctrl or Alt"} with one more key. Esc cancels.` : REC) : `Hold it anywhere to answer an ask by voice.${samePtt(PK, PTT_DEF) ? "" : ` <button type="button" class="lnk" data-ptt-reset>Reset to ${esc(pttKey(PTT_DEF))}</button>`}`}</div></div>
  <div class="grp" style="padding:10px 16px 14px"><div id="autl" class="slab">Send dictated replies automatically</div>
  <div class="seg" role="radiogroup" aria-labelledby="autl">${[[3, "After 3 seconds"], [0, "Never"]].map(([k, l]) => `<button role="radio" data-autosend="${k}" aria-checked="${S.autoSend === k}">${l}</button>`).join("")}</div>
  <div class="sub2" style="margin:7px 0 0">${S.autoSend ? `After you release ${pttKey()}, the reply waits 3 seconds, or up to 6 for a long one. Any key stops it, and Undo pulls it back.` : `After you release ${pttKey()}, the words stay in the reply until you press ⏎.`}</div>
  <div class="sub2" style="margin:5px 0 0">An ask the agent marks as needing your OK (for example deploy, delete or pay), or anything in the browser, always waits for you to press ⏎.</div></div>
  <div class="grp" style="padding:10px 16px 14px"><div class="swrow"><div id="demol" class="slab">Demo voice</div><button type="button" class="sw" role="switch" data-demovoice aria-checked="${S.demoVoice}" aria-labelledby="demol" aria-describedby="demod"><i aria-hidden="true"></i></button></div>
  <div class="sub2" id="demod" style="margin:7px 0 0">${S.demoVoice ? `On: the mic types sample words instead of listening, marked “demo voice”. They never send by themselves.` : `Off: with no microphone, nothing is typed for you. Turn it on to try dictation with sample words.`}</div></div>`;
}

export function wire() {
  darkMQ.addEventListener("change", applyTheme);
}
