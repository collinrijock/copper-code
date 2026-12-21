// The hover card, on mouse hover and keyboard focus.
import { esc, plural, tilde, use } from "./util.js";
import { AG, LOAD } from "./catalog.js";
import { col, field, hc, palwrap, rowHosts } from "./dom.js";
import { folders, isChat, items, S, SPACES, spIdx, stat } from "./store.js";
import { kidsOf } from "./tree.js";
import { boundFolder, folderStats, projName } from "./projects.js";
import { backable, lifeLine } from "./lifecycle.js";
import { favInner } from "./labels.js";
import { popEl } from "./popovers.js";
import { menuEl } from "./menu.js";
import { drag } from "./drag.js";

let hcTimer = 0, hcWarm = false, hcFor = null, suppressHC = null;
/* the row just clicked shows no card until the pointer leaves it */
export const quietHC = (el) => { suppressHC = el; };
function hcHTML(el) {
  if (el.dataset.folder) {
    const f = folders[el.dataset.folder], b = boundFolder(f.id), st = folderStats(f), def = SPACES[spIdx(f.space)]?.def === f.id;
    return `<div class="hc-t">${esc(f.name)}</div>
      <div class="hc-k"><span class="lab">Repo</span>${b ? esc(tilde(b.repo)) : "None yet"}${b && b !== f ? ` <span class="m">· from ${esc(b.name)}</span>` : ""}</div>
      <div class="hc-k"><span class="lab">Machine</span>${b ? `${esc(b.machine)} <span class="m">· ${LOAD[b.machine].load}% load</span>` : "—"}</div>
      <div class="hc-s">${plural(st.chats, "chat")} · ${plural(st.pages, "bookmark")}<span class="m">${def ? "Space default" : "⋯ to change"}</span></div>`;
  }
  const it = items[el.dataset.id], par = items[it.parent], ks = kidsOf(it.id);
  const life = (ks.length ? `<div class="hc-k" style="margin-top:6px"><span class="lab">Inside</span><span class="m">${esc(ks.map((k) => k.title).join(", "))}</span></div>` : "") + `<div class="hc-l">${esc(lifeLine(it))}</div>`;
  if (isChat(it)) {
    const a = AG[it.agent];
    return `<div class="hc-t">${esc(it.title)}</div>
      <div class="hc-k">${use(a.icon, 13)}${esc(a.name)} <span class="m">${a.ver ? `${esc(a.ver)} · ` : ""}${esc(it.model)}</span></div>
      <div class="hc-k"><span class="lab">Project</span>${esc(projName(it))} <span class="m">· ${esc(it.machine)}</span></div>
      ${par ? `<div class="hc-k"><span class="lab">Under</span><span class="m" style="color:var(--ink)">${esc(par.title)}</span></div>` : ""}
      <div class="hc-s"${it.status === "waiting" || it.choosing ? ' style="color:var(--wait-ink);font-weight:600"' : ""}><i class="sdot ${it.status}"></i>${stat(it)}<span class="m" style="font-weight:450">${it.ctx == null ? "" : `${it.ctx}% context`}</span></div>${life}`;
  }
  return `<div class="hc-t">${esc(it.title)}</div>
    <div class="hc-k"><span class="m">${esc(it.blank ? "Empty tab" : it.url)}</span></div>
    ${backable(it) ? `<div class="hc-k"><span class="lab">Pinned</span><span class="m">${esc(it.pinnedUrl)}</span></div>` : ""}
    ${par ? `<div class="hc-s">${isChat(par) ? use(AG[par.agent].icon, 13) : favInner(par, 13)}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Under ${esc(par.title)}</span></div>${it.driving && par.status === "working" ? `<div class="hc-k" style="margin-top:4px"><i class="sdot working"></i>${esc(AG[par.agent].short)} is driving it</div>` : ""}` : ""}${life}`;
}
function showHC(el) {
  if (!document.contains(el) || drag) return;
  if (!el.dataset.folder && !items[el.dataset.id]) return;
  hc.innerHTML = hcHTML(el);
  const r = el.getBoundingClientRect(), c = col.getBoundingClientRect();
  hc.style.left = "0px"; hc.style.top = "0px"; hc.classList.add("on");
  const w = hc.offsetWidth, h = hc.offsetHeight, M = 8;
  let left, top;
  if (c.right + 8 + w <= innerWidth - M) { left = c.right + 8; top = Math.max(M, Math.min(r.top - 4, innerHeight - h - M)); }
  else { left = Math.max(M, Math.min(r.left, innerWidth - w - M)); top = r.bottom + 6 + h <= innerHeight - M ? r.bottom + 6 : r.top - 6 - h >= M ? r.top - 6 - h : Math.max(M, innerHeight - h - M); }
  hc.style.left = left + "px"; hc.style.top = top + "px"; hcFor = el; hcWarm = true;
  el.setAttribute("aria-describedby", "hc");
}
export function hideHC() { clearTimeout(hcTimer); hc.classList.remove("on"); hcFor?.removeAttribute("aria-describedby"); hcFor = null; }
export const HCSEL = "[data-row],[data-pin],[data-folder]";

export function wire() {
  col.addEventListener("mouseover", (e) => {
    const el = e.target.closest(HCSEL);
    if (!el) { if (hcFor && !hcFor.matches(":focus-visible")) hideHC(); return; }
    if (el === hcFor || el === suppressHC) return;
    suppressHC = null; hideHC();
    if (popEl || menuEl || drag || !palwrap.hidden || document.activeElement === field || S.renaming) return;
    hcTimer = setTimeout(() => showHC(el), hcWarm ? 60 : 500);
  });
  col.addEventListener("mouseleave", () => { if (hcFor && hcFor.matches(":focus-visible")) return; hideHC(); suppressHC = null; setTimeout(() => { if (!hcFor) hcWarm = false; }, 300); });
  col.addEventListener("focusin", (e) => {
    const el = e.target.closest(HCSEL);
    if (!el) { hideHC(); return; }
    if (el === hcFor) return;
    hideHC();
    if (!el.matches(":focus-visible") || popEl || menuEl || !palwrap.hidden) return;
    hcTimer = setTimeout(() => { if (document.activeElement === el) showHC(el); }, hcWarm ? 150 : 600);
  });
  col.addEventListener("focusout", (e) => { if (!e.relatedTarget || !col.contains(e.relatedTarget)) { hideHC(); setTimeout(() => { if (!hcFor) hcWarm = false; }, 300); } });
  rowHosts.forEach((h) => h.addEventListener("scroll", hideHC, { passive: true }));
}
