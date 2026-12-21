// Settings: appearance, when Today settles, and voice.
import { $, esc, host, plural } from "./util.js";
import { bringIn } from "./sync.js";
import { toast } from "./toast.js";
import { hidePop, popEl, popName, showPop } from "./popovers.js";
import { connect, copperTabs, disconnect, whereT3 } from "./source/t3.js";
import { source } from "./source/index.js";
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
  return `<div class="hd"><b>Settings</b><span>Copper Code</span></div>${engineHTML()}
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

/* where the chats come from: the sample, or your T3 Code. Shown only when there is a helper that can connect */
let found = null, said = "", busy = false;
const helper = () => "helper" in document.documentElement.dataset;
let copper = 0;
const copperHTML = () => (copper && source.name === "t3" ? `<div class="grp" style="padding:10px 16px 14px"><div class="swrow"><div class="slab">Copper</div><button type="button" class="rs" data-copper>Bring in ${plural(copper, "tab")}</button></div><div class="sub2" style="margin:7px 0 0">Your Copper Spaces, favourites, saved tabs and Today, next to your chats. Copper itself doesn't change.</div></div>` : "");
function engineHTML() {
  if (!helper()) return "";
  const t3 = source.name === "t3";
  return `<div class="grp" style="padding:10px 16px 14px"><div class="slab">T3 Code</div>${t3
    ? `<div class="swrow"><span class="sub2" style="margin:0">Connected to ${esc(host(source.url))}</span><button type="button" class="rs" data-t3-off>Disconnect</button></div>`
    : `<div class="t3row"><input id="t3url" type="text" inputmode="url" aria-label="T3 Code address" placeholder="http://127.0.0.1:3773" value="${esc(found ?? "")}" autocomplete="off" spellcheck="false"><button type="button" class="btn" data-t3-on${busy ? " disabled" : ""}>${busy ? "Connecting…" : "Connect"}</button></div>
  <div class="sub2" role="status" style="margin:7px 0 0">${esc(said) || "These are sample chats. To see your own, press Connect, then approve it in T3 Code. If it asks for a sign-in code, get one in T3 Code: ⌘K, “Use T3 Code in another app”. Choose Full access, so replies and Stop work."}</div>`}</div>${copperHTML()}`;
}
const redraw = () => { if (popName === "settings") popEl.innerHTML = settingsHTML(); };
async function connectT3() {
  found = $("#t3url", popEl).value.trim(); busy = true; said = ""; redraw();
  try { const { go } = await connect(found); if (window.shell) { const back = await window.shell.signIn(go); if (back) location.assign(back); else { busy = false; redraw(); } } else location.assign(go); } catch (e) { busy = false; said = e.says || "That didn't work."; redraw(); $("#t3url", popEl)?.focus(); }
}
/* on the sample, with a helper: Settings opens once so you can connect, and again with the reason if a sign-in failed */
async function takeCopper() { try { bringIn(await copperTabs(true)); } catch (e) { toast(e.says || "Couldn't read Copper's tabs.", null); } }
export async function offerT3() {
  if (!helper()) return;
  if (source.name === "t3") {
    try { copper = (await copperTabs()).count; } catch (e) {}
    let told = ""; try { told = localStorage.getItem("cc-copper"); localStorage.setItem("cc-copper", "1"); } catch (e) {}
    if (copper && !told) toast(`Copper has ${plural(copper, "tab")} on this Mac`, null, { ms: 20000, go: takeCopper, goLabel: "Bring them in" });
    return;
  }
  const q = new URLSearchParams(location.search); said = q.get("connect") || "";
  if (location.search) history.replaceState(null, "", "/");
  try { found = (await whereT3()).url; } catch (e) {}
  let seen = "1"; try { seen = localStorage.getItem("cc-offered"); localStorage.setItem("cc-offered", "1"); } catch (e) {}
  if (said || q.has("settings") || !seen) showPop("settings", $("#setbtn")); else redraw();
}

export function wire() {
  document.addEventListener("click", async (e) => {
    if (e.target.closest("[data-t3-on]")) connectT3();
    if (e.target.closest("[data-copper]")) { hidePop(false); takeCopper(); }
    if (e.target.closest("[data-t3-off]")) { await disconnect().catch(() => {}); location.reload(); }
  });
  document.addEventListener("keydown", (e) => { if (e.target.id === "t3url" && e.key === "Enter") { e.preventDefault(); connectT3(); } });
  darkMQ.addEventListener("change", applyTheme);
}
