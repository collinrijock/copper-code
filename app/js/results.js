// Results for the field's dropdown and the palette, and what choosing one does.
import { $, $$, esc, host, isUrl, use } from "./util.js";
import { KA, kb, KS } from "./platform.js";
import { agoText, now } from "./clock.js";
import { AG, MACHINES, PICKS } from "./catalog.js";
import { field, main, palin, palwrap } from "./dom.js";
import { isChat, isPage, items, LIVE, S, space, SPACES, spIdx, stat } from "./store.js";
import { nodesIn } from "./tree.js";
import { projName } from "./projects.js";
import { iconHTML, whereOf } from "./labels.js";
import { focusRowById, rowMachine, waitingIds } from "./sidebar.js";
import { afterNav, isNarrow } from "./layout.js";
import { fieldLabel, open, syncField } from "./nav.js";
import { ask, dropBlank, navigate, search } from "./create.js";
import { clearToday, restoreSettled } from "./close.js";
import { closePalette } from "./palette.js";
import { openFootPop } from "./popovers.js";
import { hideHC } from "./hovercard.js";
import { resetState } from "./persist.js";
import { source } from "./source/index.js";

function matches(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), out = [];
  for (const it of Object.values(items)) {
    if (!LIVE(it) || it.blank) continue;
    const hay = [it.title, it.url, isChat(it) ? AG[it.agent].name + " " + it.model + " " + it.machine + " " + projName(it) : ""].join(" ").toLowerCase();
    if (!words.every((w) => hay.includes(w))) continue;
    const tl = it.title.toLowerCase();
    let score = tl.startsWith(words[0]) ? 0 : tl.includes(words[0]) ? 1 : 2;
    if (isChat(it) && it.status === "waiting") score -= 0.5;
    out.push([score, it.ord, it.id]);
  }
  return out.sort((a, b) => a[0] - b[0]).map((x) => x[2]);
}
function recent() {
  const ids = [], push = (id) => { if (!ids.includes(id) && LIVE(items[id]) && !items[id].blank) ids.push(id); };
  waitingIds(true).forEach(push);
  const walk = (key) => nodesIn(key).forEach((n) => (n.t === "f" ? walk(`p:${n.o.space}:${n.o.id}`) : (push(n.o.id), walk("i:" + n.o.id))));
  walk(`p:${space().id}:`); walk(`t:${space().id}`);
  return ids.filter((id) => id !== S.cur);
}
const CMDS = [
  { id: "library", label: "Open Library", sub: "Settled tabs and chats", icon: "i-lib", keys: "library settled restore archive", key: () => kb(KS + "L") },
  { id: "settings", label: "Settings", sub: "Appearance, settle Today after", icon: "i-gear", keys: "settings preferences appearance theme dark light settle" },
  { id: "clear", label: "Clear Today", sub: "Settle everything in Today into the Library", icon: "i-restore", keys: "clear today settle all" },
  { id: "reset", label: source.lazy ? "Reset the layout" : "Reset the prototype", sub: source.lazy ? "Spaces, folders and pins start over. Your chats stay in T3 Code" : "Back to how it first loaded", icon: "i-reload", keys: "reset prototype start over demo seed" },
];
function settledMatches(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return Object.values(items).filter((i) => i.section === "settled" && words.every((w) => (i.title + " " + (i.url || "") + " " + (isChat(i) ? projName(i) : "")).toLowerCase().includes(w)))
    .sort((a, b) => (b.settledAt || 0) - (a.settledAt || 0)).map((i) => i.id);
}
function results(q, mode) {
  q = q.trim();
  const out = [], url = q && isUrl(q);
  if (url) out.push({ type: "go", q });
  const ms = q ? matches(q) : mode === "palette" ? recent() : [];
  ms.slice(0, mode === "palette" ? 7 : 5).forEach((id) => out.push({ type: "item", id }));
  if (mode === "palette" && q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    CMDS.filter((c) => words.every((w) => (c.label + " " + c.keys).toLowerCase().includes(w))).forEach((c) => out.push({ type: "cmd", id: c.id }));
    settledMatches(q).slice(0, 4).forEach((id) => out.push({ type: "settled", id }));
  }
  if (q && !url) out.push({ type: "search", q });
  if (q || mode === "palette") out.push({ type: "ask", q });
  return out;
}
function resultHTML(r, i, ctx) {
  const on = i === ctx.hi ? " on" : "";
  const attrs = `id="${ctx.mode}-o${i}" role="option" aria-selected="${i === ctx.hi}" data-i="${i}"${ctx.mode === "palette" ? " data-palette-item" : ""}`;
  if (r.type === "item") {
    const it = items[r.id], sp = SPACES[spIdx(it.space)], other = sp && sp !== space() && it.section !== "fav" ? `${sp.emoji} ${sp.name} · ` : "";
    let sub = other + (it.parent && items[it.parent] ? "in " + items[it.parent].title : whereOf(it)), right = "";
    if (isChat(it)) right = it.status !== "idle" ? `<i class="sdot ${it.status}"></i>${stat(it)}` : rowMachine(it) ? esc(it.machine) : "";
    const showSub = !(ctx.mode === "field" && right);
    return `<div class="opt${on}" ${attrs}>${iconHTML(it)}<span class="ot">${esc(it.title)}</span>${showSub ? `<span class="os">${esc(sub)}</span>` : `<span class="os"></span>`}${right ? `<span class="or"${it.status === "waiting" ? ' style="color:var(--wait-ink);font-weight:550"' : ""}>${right}</span>` : ""}</div>`;
  }
  if (r.type === "settled") {
    const it = items[r.id], sp = SPACES[spIdx(it.space)];
    return `<div class="opt${on}" ${attrs}>${iconHTML(it)}<span class="ot">${esc(it.title)}</span><span class="os">${sp && sp !== space() ? esc(sp.emoji + " " + sp.name) + " · " : ""}Settled ${esc(agoText(it.settledAt || now()))}</span><span class="or">Restore <kbd class="k">⏎</kbd></span></div>`;
  }
  if (r.type === "cmd") {
    const c = CMDS.find((x) => x.id === r.id);
    return `<div class="opt${on}" ${attrs}><span class="ic" style="color:var(--mut)">${use(c.icon, 15)}</span><span class="ot">${esc(c.label)}</span><span class="os">${esc(c.sub)}</span>${c.key ? `<span class="or"><kbd class="k">${esc(c.key())}</kbd></span>` : ""}</div>`;
  }
  if (r.type === "go") return `<div class="opt${on}" ${attrs}><span class="ic" style="color:var(--mut)">${use("i-globe", 15)}</span><span class="ot">Go to <b style="font-weight:600">${esc(host(r.q))}</b></span><span class="os"></span><span class="or"><kbd class="k">⏎</kbd></span></div>`;
  if (r.type === "search") return `<div class="opt${on}" ${attrs}><span class="ic" style="color:var(--mut)">${use("i-search", 15)}</span><span class="ot">“${esc(r.q)}”</span><span class="os">Search Google</span></div>`;
  const p = PICKS[S.pick], a = AG[p.agent], c = items[S.cur];
  const aboutPg = ctx.mode === "field" && isPage(c) && !c.blank && LIVE(c);
  return `<div class="opt ask${on}" ${attrs}><div class="askrow"><span class="ic">${use(a.icon, 16)}</span><span class="ot">${aboutPg ? "Ask about this page" : `Ask ${esc(a.short)} ${esc(p.model)}`}</span><span class="os">${r.q ? "“" + esc(r.q) + "”" : "a new question"}</span><span class="or"><kbd class="k">${kb("⏎")}</kbd></span></div></div>`;
}
/* the agent and machine pickers sit just below the Ask option, outside the listbox, so no button is nested in role=option */
function picksHTML(ctx) {
  if (!ctx.items.some((r) => r.type === "ask")) return "";
  return `<div class="picks" role="group" aria-label="Agent and machine for Ask">${PICKS.map((x, j) => `<button class="pk" data-pick="${j}" tabindex="-1" aria-pressed="${j === S.pick}" aria-label="${esc(AG[x.agent].name)}, ${esc(x.model)}" title="${esc(AG[x.agent].name)} · ${esc(x.model)}">${use(AG[x.agent].icon, 12)}${ctx.mode === "palette" || j === S.pick ? esc(x.model) : ""}</button>`).join("")}<button class="pk mach" data-mach tabindex="-1" aria-label="Machine: ${esc(MACHINES[S.mach])}. Click to change">on ${esc(MACHINES[S.mach])}</button></div>`;
}
const lbHTML = (ctx, inner) => `<div role="listbox" id="${ctx.mode}-lb" aria-label="${ctx.mode === "field" ? "Suggestions" : "Results"}">${inner}</div>${picksHTML(ctx)}`;
const fctx = { mode: "field", input: field, list: $("#sugg"), items: [], hi: 0 };
export const pctx = { mode: "palette", input: $("#palin"), list: $("#pallist"), items: [], hi: 0 };
export function refresh(ctx) {
  ctx.items = results(ctx.input.value, ctx.mode);
  ctx.hi = Math.max(0, Math.min(ctx.hi, ctx.items.length - 1));
  if (ctx.mode === "field") {
    const show = ctx.input.value.trim() && document.activeElement === field;
    ctx.list.hidden = !show; field.setAttribute("aria-expanded", !!show);
    if (!show) return;
    const ty = ctx.items[ctx.hi]?.type;
    ctx.list.innerHTML = lbHTML(ctx, ctx.items.map((r, i) => resultHTML(r, i, ctx)).join("")) + `<div class="sg-sep"></div><div class="sg-hint"><span>⏎ ${ty === "item" ? "open" : ty === "go" ? "go" : ty === "search" ? "search" : "ask"}</span><span>${kb("⏎")} ask agent</span><span>${KA}↑↓ change agent</span></div>`;
  } else {
    const GH = { cmd: "Commands", settled: "Settled · in Library" };
    ctx.list.innerHTML = ctx.items.length ? lbHTML(ctx, ctx.items.map((r, i) => (GH[r.type] && ctx.items[i - 1]?.type !== r.type ? `<div class="pal-grp" role="presentation" aria-hidden="true">${GH[r.type]}</div>` : "") + resultHTML(r, i, ctx)).join("")) : `<div class="pal-empty" role="status">No matches.</div>`;
  }
  ctx.input.setAttribute("aria-activedescendant", ctx.items.length ? `${ctx.mode}-o${ctx.hi}` : "");
  if (ctx.mode === "palette") { const has = !palwrap.hidden && ctx.items.length > 0; palin.setAttribute("aria-expanded", has); if (has) palin.setAttribute("aria-controls", "palette-lb"); else { palin.removeAttribute("aria-controls"); palin.removeAttribute("aria-activedescendant"); } }
}
function setHi(ctx, i) {
  ctx.hi = (i + ctx.items.length) % ctx.items.length;
  $$(".opt", ctx.list).forEach((o) => { const on = +o.dataset.i === ctx.hi; o.classList.toggle("on", on); o.setAttribute("aria-selected", on); });
  ctx.input.setAttribute("aria-activedescendant", `${ctx.mode}-o${ctx.hi}`);
  $(`#${ctx.mode}-o${ctx.hi}`)?.scrollIntoView({ block: "nearest" });
  if (ctx.mode === "field") refresh(ctx);
}
function run(r, ctx) {
  const q = ctx.input.value.trim(), c = items[S.cur];
  if (ctx.mode === "palette") closePalette(false); else hideSuggest();
  if (!r) return;
  field.blur();
  if (r.type === "item") { if (c?.blank && r.id !== c.id) dropBlank(c.id); open(r.id, { focusRow: !isNarrow() }); afterNav(); return; }
  if (r.type === "settled") { if (items[r.id]?.section !== "settled") return; restoreSettled(r.id); open(r.id, { focusRow: !isNarrow() }); afterNav(); return; }
  if (r.type === "cmd") { if (r.id === "clear") { clearToday(); return; } if (r.id === "reset") { resetState(); return; } openFootPop(r.id); return; }
  if (r.type === "go") { navigate(r.q, ctx.mode); main.focus({ preventScroll: true }); afterNav(); return; }
  if (r.type === "search") { search(r.q, ctx.mode); main.focus({ preventScroll: true }); afterNav(); return; }
  ask(q, ctx.mode); afterNav();
}
export function listKeys(e, ctx) {
  const mod = e.metaKey || e.ctrlKey;
  if ((e.key === "ArrowDown" || e.key === "ArrowUp") && e.altKey) { e.preventDefault(); S.pick = (S.pick + (e.key === "ArrowDown" ? 1 : -1) + PICKS.length) % PICKS.length; refresh(ctx); return true; }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!ctx.items.length || (ctx.mode === "field" && ctx.list.hidden)) return false; e.preventDefault(); setHi(ctx, ctx.hi + (e.key === "ArrowDown" ? 1 : -1)); return true; }
  if (e.key === "Enter" && mod) { e.preventDefault(); run({ type: "ask" }, ctx); return true; }
  if (e.key === "Enter") { e.preventDefault(); if (ctx.input.value.trim() || ctx.mode === "palette") run(ctx.items[ctx.hi], ctx); return true; }
  return false;
}
function bindList(ctx) {
  ctx.list.addEventListener("mousedown", (e) => e.preventDefault());
  ctx.list.addEventListener("mousemove", (e) => { const o = e.target.closest(".opt"); if (o && +o.dataset.i !== ctx.hi) { ctx.hi = +o.dataset.i; $$(".opt", ctx.list).forEach((x) => { x.classList.toggle("on", x === o); x.setAttribute("aria-selected", x === o); }); } });
  ctx.list.addEventListener("click", (e) => {
    const pk = e.target.closest("[data-pick]"); if (pk) { S.pick = +pk.dataset.pick; refresh(ctx); return; }
    if (e.target.closest("[data-mach]")) { S.mach = (S.mach + 1) % MACHINES.length; refresh(ctx); return; }
    const o = e.target.closest(".opt"); if (o) run(ctx.items[+o.dataset.i], ctx);
  });
}
export function hideSuggest() { fctx.list.hidden = true; field.setAttribute("aria-expanded", "false"); }

export function wire() {
  bindList(fctx);
  bindList(pctx);
  field.addEventListener("focus", () => { field.select(); hideHC(); });
  field.addEventListener("input", () => { fctx.hi = 0; refresh(fctx); });
  field.addEventListener("blur", () => { hideSuggest(); setTimeout(syncField, 0); });
  field.addEventListener("keydown", (e) => {
    if (listKeys(e, fctx)) { e.stopPropagation(); return; }
    if (e.key === "Escape") {
      e.stopPropagation(); e.preventDefault();
      if (!fctx.list.hidden || field.value !== fieldLabel()) { field.value = fieldLabel(); hideSuggest(); field.select(); }
      else { field.blur(); focusRowById(S.cur); }
    }
  });
}
