// The column: rows, folders, Favourites, Space chips, the usage ring, and keeping focus through a redraw.
import { $, $$, esc, plural, short, use } from "./util.js";
import { AKS, KA, kb } from "./platform.js";
import { AG, HERE, USAGE } from "./catalog.js";
import { col, favkidsEl, field, tree } from "./dom.js";
import { asks, domKind, isChat, isPage, items, LIVE, S, settleWord, space, SPACES, spIdx } from "./store.js";
import { indexed, isDesc, kidsOf, nodesIn, rootOf } from "./tree.js";
import { boundFolder, folderStats } from "./projects.js";
import { backable, settlesSoon } from "./lifecycle.js";
import { favInner, folderIcon, iconHTML, kidsWord, label } from "./labels.js";
import { inSplit } from "./main-view.js";
import { askOK, asksIn, checkDrive, needsHTML, pendingOf, stopStale } from "./asks.js";
import { renderDock } from "./ask-card.js";
import { agoText } from "./clock.js";
import { groupToday, unread } from "./sync.js";
import { saveSoon } from "./persist.js";

export function rowMachine(it) {
  if (!isChat(it)) return "";
  const r = rootOf(it), f = r.section === "pinned" && r.folder ? boundFolder(r.folder) : null;
  return (f ? f.machine : HERE) !== it.machine ? it.machine : "";
}
/* a tab an agent paused for you says so on its row, and so does the tab you're driving: leaving the tab never hides either */
export function tabHand(it) {
  if (!isPage(it)) return "";
  if (S.drive?.tab === it.id) return "you're driving";
  return Object.values(asks).some((a) => a.kind === "browser" && a.tab === it.id && askOK(a)) ? "paused for you" : "";
}
function rowHTML(it, level, nk) {
  const id = it.id, cur = S.cur === id, anc = S.cur && isDesc(S.cur, id);
  let meta = "";
  const hand = tabHand(it);
  if (hand) meta = `<span class="meta needs" aria-hidden="true">${hand}</span>`;
  else if (isChat(it) && it.status === "waiting") { const n = pendingOf(id).length; meta = `<span class="meta needs" aria-hidden="true">needs you${n > 1 ? ` · ${n}` : ""}</span>`; }
  else if (it.choosing) meta = `<span class="meta needs" aria-hidden="true">pick project</span>`;
  else if (nk && it.collapsed) meta = `<span class="meta" aria-hidden="true">${kidsWord(it)}</span>`;
  else if (rowMachine(it)) meta = `<span class="meta" aria-hidden="true">${esc(rowMachine(it))}</span>`;
  else if (it.fixed && it.status === "idle") meta = `<span class="meta" aria-hidden="true">${esc(agoText(it.lastActive).replace(/ ago$|^just /, ""))}</span>`;
  const soon = settlesSoon(it) ? `<span class="soon" aria-hidden="true">settles soon</span>` : "";
  const bp = backable(it) ? `<span class="bp" data-backpin aria-hidden="true" title="Back to pinned page · ${KA}←">${use("i-back", 13)}</span>` : "";
  const exp = nk ? ` aria-expanded="${!it.collapsed}" aria-owns="g-${id}"` : "";
  const cls = [anc ? "anc" : "", it.blank ? "blank" : "", it.status === "waiting" || it.choosing ? "wait" : "", unread(it) ? "news" : it.fixed && it.status === "idle" ? "read" : "", bp ? "hasbp" : "", soon ? "hassoon" : "", it.parent ? "kid" : "", !cur && inSplit() && S.split.includes(id) ? "insplit" : ""].filter(Boolean).join(" ");
  return `<div data-row data-nav data-kind="${domKind(it)}" data-id="${id}"${it.parent ? ` data-parent="${it.parent}"` : ""} role="treeitem" aria-level="${level}" tabindex="-1" aria-label="${esc(label(it))}" aria-keyshortcuts="Delete Shift+F10 ${AKS}+D Alt+${AKS}+ArrowUp Alt+${AKS}+ArrowDown Alt+${AKS}+ArrowRight Alt+${AKS}+ArrowLeft${bp ? " Alt+ArrowLeft" : ""}"${exp}${cur ? ' aria-current="page" aria-selected="true"' : ' aria-selected="false"'} class="${cls}">${iconHTML(it, nk)}<span class="tm"><span class="t">${esc(it.title)}</span>${meta}</span>${soon}<span class="ra">${bp}<span data-close aria-hidden="true" title="Close">${use("i-close", 14)}</span></span></div>`;
}
function unitHTML(it, level) {
  const kids = kidsOf(it.id);
  let h = rowHTML(it, level, kids.length);
  if (kids.length) h += `<div class="kids" role="group" id="g-${it.id}" aria-label="Under ${esc(it.title)}"${it.collapsed ? " hidden" : ""}>${kids.map((k) => unitHTML(k, level + 1)).join("")}</div>`;
  return `<div class="unit" role="none">${h}</div>`;
}
function folderUnit(f, level) {
  const kids = nodesIn(`p:${f.space}:${f.id}`), b = boundFolder(f.id), st = folderStats(f), cnt = st.chats + st.pages;
  const def = SPACES[spIdx(f.space)]?.def === f.id;
  const where = b ? `${b.repo} on ${b.machine}${b !== f ? `, from ${b.name}` : ""}` : "no project yet";
  const name = S.renaming === f.id ? `<input class="frename" id="fren" value="${esc(f.name)}" aria-label="Folder name" autocomplete="off" spellcheck="false">` : `<span class="fn">${esc(f.name)}</span>`;
  let h = `<div class="folder" data-folder="${f.id}" data-nav role="treeitem" aria-level="${level}" aria-expanded="${f.open}" aria-owns="fg-${f.id}" tabindex="-1" aria-label="${esc(f.name)}, project folder, ${esc(where)}${def ? ", Space default" : ""}, ${plural(cnt, "item")}" aria-keyshortcuts="Shift+F10"><svg class="car" width="12" height="12" aria-hidden="true"><use href="#i-car"/></svg>${folderIcon(f)}${name}<span class="fb" aria-hidden="true">${esc(b ? b.machine : "No project")}</span><span class="n" aria-hidden="true">${cnt || ""}</span><span class="fi" data-folderinfo aria-hidden="true" title="Project settings">${use("i-more", 14)}</span></div>`;
  h += `<div class="fgroup" role="group" id="fg-${f.id}" aria-label="${esc(f.name)}"${f.open ? "" : " hidden"}>${kids.length ? kids.map((n) => nodeHTML(n, level + 1)).join("") : `<div class="fempty" aria-hidden="true">Drag tabs or chats here</div>`}</div>`;
  return `<div class="unit" role="none">${h}</div>`;
}
function todayHTML(today) {
  const g = groupToday(today);
  if (!g || (g.length === 1 && g[0][0] === "Recent")) return today.map((n) => nodeHTML(n, 1)).join("");
  return g.map(([name, l]) => `<div class="tgrp${name === "Needs you" ? " need" : ""}" role="presentation">${name}</div>${l.map((n) => nodeHTML(n, 1)).join("")}`).join("");
}
const nodeHTML = (n, level) => (n.t === "f" ? folderUnit(n.o, level) : unitHTML(n.o, level));
export function waitingIds(withFavs = false) {
  return Object.values(items).filter((t) => isChat(t) && LIVE(t) && (t.status === "waiting" || t.choosing) && (rootOf(t).section === "fav" ? withFavs : t.space === space().id)).map((t) => t.id);
}
const capText = () => (S.after === Infinity ? "Today keeps everything until you close it." : `Today settles into the Library after ${settleWord()} idle. Pin to keep.`);
function emptyHTML(sp) {
  const adding = S.adding === sp.id;
  return `<div class="empty"><b>${esc(sp.name)} is empty</b><p>Add a project folder to pin chats and bookmarks to a repo, or open a tab. ${esc(capText())}</p>
    <div class="acts">
      <button class="btn" data-startthread data-nav tabindex="-1">${use("i-plus", 14)}Start a chat</button>
      ${adding ? `<div class="addproj"><input id="projname" aria-label="New project name" placeholder="Project name" autocomplete="off" spellcheck="false"><span>⏎ add · esc cancel</span></div>` : `<button class="btn sec" data-addproject data-nav tabindex="-1">${use("i-folder", 14)}Add a project</button>`}
      <button class="btn sec" data-newtab data-nav tabindex="-1" aria-keyshortcuts="${AKS}+T">${use("i-globe", 14)}New Tab<kbd>${kb("T")}</kbd></button>
    </div></div>`;
}
export function focusSel(ae) {
  if (!ae || !col.contains(ae)) return null;
  if (ae.matches("[data-pin]")) return `[data-id="${ae.dataset.id}"]`;
  if (ae.dataset?.id) return `[data-id="${ae.dataset.id}"]`;
  if (ae.dataset?.folder) return `[data-folder="${ae.dataset.folder}"]`;
  if (ae.matches("[data-newtab]")) return "[data-newtab]";
  if (ae.matches("[data-clear]")) return "[data-clear]";
  return null;
}
export function renderCol() {
  saveSoon(); checkDrive(); stopStale();
  indexed(drawCol);
}
function drawCol() {
  const sp = space(), ae = document.activeElement, fs = focusSel(ae), wasIn = col.contains(ae) && ae !== field && !ae.closest(".foot");
  document.body.dataset.wash = sp.wash || sp.id;
  const nf = document.activeElement?.id === "needs";
  $("#spname").innerHTML = `<span class="em" aria-hidden="true">${sp.emoji}</span><span class="sn">${esc(sp.name)}</span>${needsHTML()}`;
  if (nf) ($("#needs") || field).focus({ preventScroll: true });
  renderFavs();
  const pins = nodesIn(`p:${sp.id}:`), today = nodesIn(`t:${sp.id}`);
  const fr = LIVE(items[S.cur]) ? rootOf(items[S.cur]) : null, fk = fr && fr.section === "fav" ? kidsOf(fr.id) : [];
  favkidsEl.innerHTML = fk.length ? `<div class="zone favkids" data-under="favorites"><div class="divider"><span>Under favourite · ${esc(short(fr.title, 26))}</span></div><div class="tree" role="tree" aria-label="Under ${esc(fr.title)}, a favourite">${fk.map((k) => unitHTML(k, 1)).join("")}</div></div>` : "";
  let h = `<div data-section="pinned" class="zone">${pins.length ? `<div class="tree" role="tree" aria-label="Pinned">${groupToday([]) ? `<div class="tgrp" role="presentation">Pinned</div>` : ""}${pins.map((n) => nodeHTML(n, 1)).join("")}</div>` : ""}<div class="secempty" aria-hidden="true">Drop here to pin</div></div>`;
  if (!pins.length && !today.length) h += emptyHTML(sp) + `<div data-section="today" class="zone"></div>`;
  else {
    h += `<div class="divider"><span>Today</span><span class="dl" aria-hidden="true"></span>${today.length ? `<button class="clear" data-clear data-nav tabindex="-1" aria-label="Clear Today: settle everything in Today into the Library, including open chats" aria-describedby="tcap" title="Clear Today: settles everything here, including open chats. Undo available.">Clear</button>` : ""}</div>`;
    h += `<button class="newtab" data-newtab data-nav tabindex="-1" aria-keyshortcuts="${AKS}+T">${use("i-plus", 14)}<span>New Tab</span><kbd>${kb("T")}</kbd></button>`;
    h += `<div data-section="today" class="zone">${today.length ? `<div class="tree" role="tree" aria-label="Today" aria-describedby="tcap">${todayHTML(today)}</div>` : ""}<div class="secempty" aria-hidden="true">Drop here for Today</div></div>`;
  }
  const capEl = $("#tcap"); capEl.textContent = capText(); capEl.hidden = !pins.length && !today.length;
  tree.innerHTML = h;
  renderChips(); roving(); renderDock();
  if (S.renaming) { const r = $("#fren"); if (r) { r.focus(); r.select(); return; } }
  if (fs && wasIn) {
    const n = col.querySelector(`[data-pin]${fs}, [data-nav]${fs}`);
    if (n && n.offsetParent) { if (n.matches("[data-nav]")) { navItems().forEach((x) => (x.tabIndex = -1)); n.tabIndex = 0; } n.focus({ preventScroll: true }); n.scrollIntoView({ block: "nearest" }); }
    else (curNav() || field).focus({ preventScroll: true });
  }
}
function renderFavs() {
  const favs = nodesIn("fav").map((n) => n.o);
  $("#favs").innerHTML = favs.map((it) => {
    const ic = isChat(it) ? use(AG[it.agent].icon, 16) : it.fav?.[0]?.startsWith("i-") ? use(it.fav[0], 15) : favInner(it, 16);
    const dot = isChat(it) && it.status !== "idle" ? `<i class="pdot ${it.status}"></i>` : "";
    return `<button data-pin data-kind="${domKind(it)}" data-id="${it.id}" aria-label="${esc(label(it))}, favourite" aria-keyshortcuts="Shift+F10 ${AKS}+D"${S.cur === it.id ? ' aria-current="page"' : inSplit() && S.split.includes(it.id) ? ' class="insplit"' : ""}>${ic}${dot}</button>`;
  }).join("") + (favs.length ? "" : `<div class="secempty fe" aria-hidden="true">Drop for Favourites</div>`);
  $("#favs").classList.toggle("none", !favs.length);
}
function renderChips() {
  requestAnimationFrame(() => { fitFoot(); const c = $("#chips"), on = $('[data-space][aria-pressed="true"]', c); if (!on) return; const d = on.getBoundingClientRect(), r = c.getBoundingClientRect(); if (d.right > r.right) c.scrollLeft += d.right - r.right + 2; else if (d.left < r.left) c.scrollLeft -= r.left - d.left + 2; });
  $("#chips").innerHTML = SPACES.map((sp, i, _, n = i === S.sp ? 0 : asksIn(sp.id)) => `<button data-space="${sp.id}" aria-pressed="${i === S.sp}" aria-label="${esc(sp.name)} Space${n ? `, ${n} need${n === 1 ? "s" : ""} you` : ""}"${i < 9 ? ` aria-keyshortcuts="${AKS}+${i + 1}"` : ""} title="${esc(sp.name)}${i < 9 ? " · " + kb(i + 1) : ""} · drop here to move">${sp.emoji}${n ? `<i class="pdot waiting" aria-hidden="true"></i>` : ""}</button>`).join("");
}
/* the footer's usage ring: the tightest limit the source reports */
export function renderUsage() {
  const u = $("#usage"), t = USAGE.tightest;
  u.hidden = !t; if (!t) return; // an engine that reports no limits shows no ring
  u.setAttribute("aria-label", `Usage: tightest limit ${t.pct}%, ${t.name} window`);
  u.innerHTML = `<span class="ring" style="--p:${t.pct}%"></span><span class="upct">${t.pct}%</span>`;
}
function fitFoot() {
  const ft = $(".foot"), c = $("#chips"), u = $("#usage");
  ft.classList.remove("tight");
  const tight = c.scrollWidth > c.clientWidth + 1;
  ft.classList.toggle("tight", tight);
  u.title = tight && USAGE.tightest ? `Usage and limits: ${USAGE.tightest.pct}%, ${USAGE.tightest.name} window` : "Usage and limits";
}
export function navItems() { return $$("#favkids [data-nav], #scroll [data-nav]", col).filter((e) => e.offsetParent !== null); }
export const curNav = () => col.querySelector('#favkids [data-nav][tabindex="0"], #scroll [data-nav][tabindex="0"]');
export function roving() {
  const list = navItems();
  list.forEach((e) => (e.tabIndex = -1));
  const c = list.find((e) => e.dataset.id === S.cur) || list[0];
  if (c) c.tabIndex = 0;
}
export function focusRowById(id) { const r = col.querySelector(`[data-nav][data-id="${id}"], [data-pin][data-id="${id}"]`); if (r) { if (r.matches("[data-nav]")) { navItems().forEach((x) => (x.tabIndex = -1)); r.tabIndex = 0; } r.focus(); r.scrollIntoView({ block: "nearest" }); } }

export function wire() {
  new ResizeObserver(() => fitFoot()).observe(document.querySelector(".foot"));
}
