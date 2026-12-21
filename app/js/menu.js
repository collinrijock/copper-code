// The context menu: the same items for tabs and chats.
import { $, $$, esc, short, use } from "./util.js";
import { KA, kb, kba } from "./platform.js";
import { announce, col, field, rowHosts, tree } from "./dom.js";
import { folders, isChat, isPage, items, LIVE, S, space, SPACES, spIdx } from "./store.js";
import { nodeF, nodeI, rootOf } from "./tree.js";
import { boundFolder, foldersInOrder } from "./projects.js";
import { backable } from "./lifecycle.js";
import { curNav, navItems, renderCol } from "./sidebar.js";
import { inSplit } from "./main-view.js";
import { askAbout, followUp, startThread } from "./create.js";
import { closeItem } from "./close.js";
import { toast } from "./toast.js";
import { backToPinned, deleteFolder, isFavTile, moveToProject, moveToSpace, newFolderFrom, newSubfolder, toggleFav, togglePin, unnestNode } from "./moves.js";
import { hideSuggest } from "./results.js";
import { splitWith } from "./split.js";
import { hidePop, showPop } from "./popovers.js";
import { HCSEL, hideHC } from "./hovercard.js";
import { cardClose } from "./ask-card.js";

export let menuEl = null;
let menuFor = null;
function linkFor(it) { return isChat(it) ? it.link || `copper://chat/${it.id}` : (/^localhost/.test(it.url) ? "http://" : "https://") + it.url; }
function copyLink(id) {
  const it = items[id]; if (!it) return;
  const link = linkFor(it);
  try { navigator.clipboard?.writeText(link)?.catch(() => {}); } catch (e) {}
  toast(`Copied ${link}`, null); announce("Link copied");
}
const mi = (act, text, key = "", extra = "") => `<button class="cmi" role="menuitem" tabindex="-1" data-act="${act}"${extra}><span>${text}</span>${key ? ` <kbd aria-hidden="true">${key}</kbd>` : ""}</button>`;
const msub = (act, text) => `<button class="cmi" role="menuitem" tabindex="-1" data-act="${act}" aria-haspopup="menu"><span>${text}</span> <span class="go" aria-hidden="true">›</span></button>`;
const SEP = `<div class="cmsep" role="separator"></div>`;
const anyBound = () => SPACES.some((sp) => foldersInOrder(sp.id).some(([f]) => f.repo));
function menuItems(n) {
  if (n.t === "f") {
    const f = n.o, b = boundFolder(f.id), sp = SPACES[spIdx(f.space)];
    return [mi("fchat", `New chat in ${esc(short(f.name, 18))}`), mi("fsettings", "Project settings…"), mi("frename", "Rename", "F2"), mi("fsub", "New sub-folder"),
      b && sp.def !== f.id ? mi("fdef", "Make Space default") : "", SPACES.length > 1 ? msub("space", "Move to Space") : "", SEP, mi("fdelete", "Remove folder, keep items")].join("");
  }
  const it = n.o, cur = S.cur === it.id, splitOk = LIVE(items[S.cur]) && !items[S.cur].blank && !it.blank && S.cur !== it.id && !(inSplit() && S.split.includes(it.id));
  return [
    it.blank ? "" : it.section === "pinned" ? mi("unpin", "Unpin", kb("D")) : it.section === "fav" ? mi("pin", "Move to Pinned", kb("D")) : mi("pin", "Pin", kb("D")),
    it.blank ? "" : isFavTile(it) ? mi("unfav", "Remove from Favourites") : mi("fav", "Add to Favourites"),
    isPage(it) && !it.blank ? mi("askpage", "Ask about this page", cur ? kb("⏎") : "") : "",
    isChat(it) ? mi("followup", "Ask a follow-up") : "",
    backable(it) ? mi("backpin", "Back to pinned page", KA + "←") : "",
    splitOk ? mi("split", "Open in split view") : "",
    SEP,
    it.section !== "fav" && !it.blank ? mi("newfolder", "New folder from this") : "",
    anyBound() && !it.blank ? msub("proj", "Move to project") : "",
    SPACES.length > 1 && it.section !== "fav" ? msub("space", "Move to Space") : "",
    it.parent || (it.section === "pinned" && it.folder) ? mi("unnest", it.parent ? "Move out of parent" : "Move out of folder", kba("←")) : "",
    SEP,
    it.blank || it.section !== "today" ? "" : mi("settle", "Settle", "", ' title="Move to Library › Settled now"'),
    mi("close", "Close", cur ? kb("W") : "Del"),
    it.blank ? "" : SEP + mi("copy", "Copy link"),
  ].join("");
}
function subMenuItems(n, which) {
  const back = `<button class="cmi back" role="menuitem" tabindex="-1" data-act="back"><span aria-hidden="true">‹</span><span>Back</span></button>${SEP}`;
  if (which === "space") {
    const from = n.t === "f" ? n.o.space : n.o.space || space().id;
    return back + SPACES.map((s, i) => (s.id === from ? "" : `<button class="cmi" role="menuitem" tabindex="-1" data-act="to" data-si="${i}"><span class="ce" aria-hidden="true">${s.emoji}</span><span>${esc(s.name)}</span></button>`)).join("");
  }
  const curF = n.t === "i" && rootOf(n.o).section === "pinned" ? rootOf(n.o).folder : null;
  return back + SPACES.map((sp) => foldersInOrder(sp.id).filter(([f]) => f.repo).map(([f, d]) => `<button class="cmi" role="menuitem" tabindex="-1" data-act="toproj" data-fid="${f.id}"${f.id === curF ? ' aria-current="true"' : ""}><span class="ce" style="color:${esc(f.color)};padding-left:${d * 8}px">${use("i-folder", 13)}</span><span>${esc(f.name)}</span><span class="go">${sp.id !== space().id ? sp.emoji : esc(f.machine)}</span></button>`).join("")).join("");
}
/* no separator first, last, or next to another one, in any menu */
function tidySeps(m) {
  let prev = null;
  [...m.children].forEach((c) => { if (c.matches(".cmsep") && (!prev || prev.matches(".cmsep"))) c.remove(); else prev = c; });
  if (prev?.matches(".cmsep")) prev.remove();
}
function placeMenu(at) {
  const w = menuEl.offsetWidth, h = menuEl.offsetHeight, M = 8;
  let left = at.x, top = at.y;
  if (left + w > innerWidth - M) left = at.kb ? innerWidth - w - M : at.x - w;
  if (top + h > innerHeight - M) top = at.kb ? at.top - h - 2 : at.y - h;
  left = Math.max(M, Math.min(left, innerWidth - w - M)); top = Math.max(M, Math.min(top, innerHeight - h - M));
  menuEl.style.left = left + "px"; menuEl.style.top = top + "px";
}
export const nodeOfEl = (el) => (el.dataset.folder ? (folders[el.dataset.folder] ? nodeF(folders[el.dataset.folder]) : null) : items[el.dataset.id] ? nodeI(items[el.dataset.id]) : null);
export const selOfEl = (el) => (el.dataset.folder ? `[data-folder="${el.dataset.folder}"]` : `${el.matches("[data-pin]") ? "[data-pin]" : "[data-row]"}[data-id="${el.dataset.id}"]`);
function openMenu(el, x, y) {
  const n = nodeOfEl(el); if (!n) return;
  if (menuEl && menuFor?.el === el) return;
  closeMenu(false); hidePop(false); hideHC(); hideSuggest(); cardClose({ restore: false });
  const r = el.getBoundingClientRect(), kbd = x == null;
  const at = kbd ? { x: r.left + 12, y: r.bottom + 2, top: r.top, kb: kbd } : { x, y };
  const m = document.createElement("div");
  m.className = "cmenu"; m.setAttribute("role", "menu"); m.setAttribute("aria-label", `${n.t === "f" ? n.o.name : n.o.title} actions`); m.tabIndex = -1;
  m.innerHTML = menuItems(n); tidySeps(m);
  document.body.appendChild(m);
  menuEl = m; menuFor = { el, n, sel: selOfEl(el), at, sub: null, t0: performance.now() };
  el.classList.add("menu-on");
  placeMenu(at);
  m.addEventListener("keydown", menuKeys);
  m.addEventListener("click", (e) => { const b = e.target.closest(".cmi"); if (b) menuAct(b); });
  m.addEventListener("mouseover", (e) => { const b = e.target.closest(".cmi"); if (b && document.activeElement !== b) b.focus({ preventScroll: true }); });
  m.addEventListener("contextmenu", (e) => e.preventDefault());
  $(".cmi", m)?.focus({ preventScroll: true });
}
export function menuOrigin() { if (!menuFor) return null; return document.contains(menuFor.el) ? menuFor.el : col.querySelector(menuFor.sel); }
export function closeMenu(restore = true) {
  if (!menuEl) return;
  const o = menuOrigin();
  menuEl.remove(); menuFor?.el.classList.remove("menu-on"); o?.classList.remove("menu-on");
  menuEl = null; menuFor = null;
  if (restore && o) { if (o.matches("[data-nav]")) { navItems().forEach((x) => (x.tabIndex = -1)); o.tabIndex = 0; } o.focus({ preventScroll: true }); }
}
function menuSub(which) {
  menuFor.sub = which;
  menuEl.innerHTML = which ? subMenuItems(menuFor.n, which) : menuItems(menuFor.n); tidySeps(menuEl);
  placeMenu(menuFor.at);
  (which ? $('[data-act="to"], [data-act="toproj"]', menuEl) : $(`[data-act="${menuFor.last}"]`, menuEl))?.focus({ preventScroll: true });
}
function menuAct(b) {
  const act = b.dataset.act, n = menuFor.n, it = n.o, id = it.id;
  if (act === "space" || act === "proj") { menuFor.last = act; menuSub(act); return; }
  if (act === "back") { menuSub(null); return; }
  closeMenu(true);
  const acts = {
    pin: () => togglePin(id), unpin: () => togglePin(id), fav: () => toggleFav(id), unfav: () => toggleFav(id),
    askpage: () => askAbout(id), followup: () => followUp(id), backpin: () => backToPinned(id), split: () => splitWith(id),
    newfolder: () => newFolderFrom(id), unnest: () => unnestNode(n), settle: () => closeItem(id, { settle: true }), close: () => closeItem(id),
    copy: () => copyLink(id), to: () => moveToSpace(n, +b.dataset.si), toproj: () => moveToProject(id, b.dataset.fid),
    fchat: () => startThread(id), fsettings: () => { const el = tree.querySelector(`[data-folder="${id}"]`); if (el) showPop("folder", el); },
    frename: () => { S.renaming = id; renderCol(); }, fsub: () => newSubfolder(id), fdelete: () => deleteFolder(id),
    fdef: () => { SPACES[spIdx(it.space)].def = id; renderCol(); toast(`${it.name} is now the default for new chats`, null); },
  };
  acts[act]?.();
  if (document.activeElement === document.body || !document.activeElement) (curNav() || field).focus({ preventScroll: true });
}
function menuKeys(e) {
  const list = $$(".cmi", menuEl), i = list.indexOf(document.activeElement);
  const go = (k) => list[(k + list.length) % list.length]?.focus({ preventScroll: true });
  switch (e.key) {
    case "ArrowDown": go(i + 1); break;
    case "ArrowUp": go(i < 0 ? list.length - 1 : i - 1); break;
    case "Home": go(0); break;
    case "End": go(list.length - 1); break;
    case "ArrowRight": if (document.activeElement?.getAttribute("aria-haspopup")) menuAct(document.activeElement); break;
    case "ArrowLeft": if (menuFor.sub) menuSub(null); break;
    case "Enter": case " ": if (i >= 0) menuAct(list[i]); break;
    case "Escape": if (menuFor.sub) menuSub(null); else closeMenu(true); break;
    case "Tab": closeMenu(true); break;
    default: return;
  }
  e.preventDefault(); e.stopPropagation();
}

export function wire() {
  col.addEventListener("contextmenu", (e) => {
    const el = e.target.closest(HCSEL); if (!el) return;
    e.preventDefault();
    if (menuEl && menuFor?.el === el) return;
    const kbd = !e.clientX && !e.clientY;
    kbd ? openMenu(el) : openMenu(el, e.clientX, e.clientY);
  });
  col.addEventListener("keydown", (e) => {
    if (!(e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey))) return;
    const el = e.target.closest?.(HCSEL); if (!el) return;
    e.preventDefault(); e.stopPropagation(); openMenu(el);
  }, true);
  document.addEventListener("mousedown", (e) => { if (menuEl && !menuEl.contains(e.target)) closeMenu(false); }, true);
  document.addEventListener("focusin", (e) => { if (menuEl && !menuEl.contains(e.target) && e.target !== menuOrigin()) closeMenu(false); });
  addEventListener("resize", () => closeMenu(false));
  addEventListener("blur", () => closeMenu(false));
  rowHosts.forEach((h) => h.addEventListener("scroll", () => { if (menuFor && performance.now() - menuFor.t0 > 200) closeMenu(false); }, { passive: true }));
}
