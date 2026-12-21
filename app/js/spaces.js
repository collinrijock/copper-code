// Spaces: switching by chip, key or two-finger swipe, and making a new one.
import { $, esc } from "./util.js";
import { announce, col, hud, main, tree } from "./dom.js";
import { items, LIVE, S, space, SPACES } from "./store.js";
import { renderCol } from "./sidebar.js";
import { colShown } from "./layout.js";
import { syncField, updateNav } from "./nav.js";
import { renderMain } from "./main-view.js";
import { dropBlank } from "./create.js";
import { hidePop, popEl } from "./popovers.js";
import { hideHC } from "./hovercard.js";
import { menuEl } from "./menu.js";
import { drag } from "./drag.js";

export function switchSpace(i, { focus = true } = {}) {
  if (i < 0 || i >= SPACES.length) return;
  if (i === S.sp) { $(`[data-space="${space().id}"]`)?.focus({ preventScroll: true }); return; }
  hidePop(false); hideHC();
  if (S.cur && items[S.cur]?.blank) dropBlank(S.cur);
  S.sp = i; const sp = space();
  const cur = LIVE(items[sp.cur]) && items[sp.cur].space === sp.id ? sp.cur : null;
  if (S.cur) { S.hist.push(S.cur); S.fut = []; }
  S.cur = cur;
  if (S.split && !S.split.includes(cur)) S.split = null;
  renderCol(); renderMain(); syncField(true); updateNav();
  document.title = `${cur ? items[cur].title : sp.name} · Copper Code`;
  const chip = $(`[data-space="${sp.id}"]`);
  if (!focus) { if (document.activeElement === document.body) main.focus({ preventScroll: true }); }
  else if (chip && colShown()) chip.focus({ preventScroll: true }); else main.focus({ preventScroll: true });
  announce(`${sp.name} Space`);
}
export const NS = { emoji: "📚", wash: "rs" };
const NS_EMOJI = ["📚", "🧪", "🎧", "✈️", "🏠", "🌙", "⚡️", "🍋"];
const NS_WASH = [["cc", "#c26a3a", "Copper"], ["hb", "#5b5fc7", "Indigo"], ["st", "#3a8f5c", "Green"], ["rs", "#c2506e", "Rose"], ["sk", "#3a7fb5", "Sky"]];
export function newSpaceHTML() {
  return `<div class="hd" style="padding-bottom:2px"><b>New Space</b></div><div class="ns">
    <div><label for="nsname">Name</label><input id="nsname" placeholder="Space name" autocomplete="off" spellcheck="false"></div>
    <div><label id="nsel">Emoji</label><div class="swatches" role="radiogroup" aria-labelledby="nsel" id="nsemoji">${nsEmojiHTML()}</div></div>
    <div><label id="nscl">Colour</label><div class="swatches" role="radiogroup" aria-labelledby="nscl" id="nswash">${nsWashHTML()}</div></div>
    <div class="row"><button class="btn sec" data-ns-cancel>Cancel</button><button class="btn" data-ns-create>Create Space</button></div></div>`;
}
const nsEmojiHTML = () => NS_EMOJI.map((x) => `<button role="radio" data-ns-emoji="${x}" aria-checked="${x === NS.emoji}" aria-label="${x}">${x}</button>`).join("");
const nsWashHTML = () => NS_WASH.map(([k, c, n]) => `<button role="radio" data-ns-wash="${k}" aria-checked="${k === NS.wash}" aria-label="${n}"><span class="cs" style="background:${c}"></span></button>`).join("");
export function refreshNS(which) {
  if (which === "emoji") { $("#nsemoji", popEl).innerHTML = nsEmojiHTML(); $(`[data-ns-emoji="${NS.emoji}"]`, popEl).focus(); }
  else { $("#nswash", popEl).innerHTML = nsWashHTML(); $(`[data-ns-wash="${NS.wash}"]`, popEl).focus(); document.body.dataset.wash = NS.wash; }
}
export function createSpace() {
  const name = ($("#nsname", popEl)?.value || "").trim() || "Untitled";
  SPACES.push({ id: "sp" + ++S.seq, name, emoji: NS.emoji, wash: NS.wash, def: null, cur: null }); hidePop(false);
  switchSpace(SPACES.length - 1);
  const b = $("[data-startthread]", tree); if (b && colShown()) b.focus();
  announce(`Created ${name} Space`);
}
let swAcc = 0, swLock = false, swIdle = 0, hudTimer = 0;
export const reduceMQ = matchMedia("(prefers-reduced-motion: reduce)");
function showHUD(sp) {
  const c = col.getBoundingClientRect();
  hud.innerHTML = `<span aria-hidden="true">${sp.emoji}</span><span>${esc(sp.name)}</span>`;
  hud.style.left = (c.width ? c.left + c.width / 2 : innerWidth / 2) + "px";
  hud.classList.add("on");
  clearTimeout(hudTimer); hudTimer = setTimeout(() => hud.classList.remove("on"), reduceMQ.matches ? 900 : 700);
}

export function wire() {
  col.addEventListener("wheel", (e) => {
    const dx = e.deltaX, dy = e.deltaY;
    if (Math.abs(dx) <= Math.abs(dy) * 1.5) return;
    e.preventDefault();
    clearTimeout(swIdle); swIdle = setTimeout(() => { swAcc = 0; swLock = false; }, 300);
    if (swLock || menuEl || popEl || drag) return;
    swAcc += dx;
    if (Math.abs(swAcc) < 50) return;
    const n = SPACES.length, to = (S.sp + (swAcc > 0 ? 1 : -1) + n) % n;
    swAcc = 0; swLock = true;
    switchSpace(to, { focus: col.contains(document.activeElement) });
    showHUD(space());
  }, { passive: false });
}
