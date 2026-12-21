// Labels and icons: one component for both kinds of item.
import { esc, host, plural, use } from "./util.js";
import { MAC } from "./platform.js";
import { AG } from "./catalog.js";
import { folders, isChat, items, S, stat } from "./store.js";
import { kidsOf, rootOf } from "./tree.js";
import { projName } from "./projects.js";
import { backable, settlesSoon } from "./lifecycle.js";
import { tabHand } from "./sidebar.js";
import { unread } from "./sync.js";
import { inSplit } from "./main-view.js";

export function favInner(it, size = 16) {
  const f = it.fav || ["•", "#8a817a"];
  if (f[0].startsWith("i-")) return use(f[0], size - 2);
  return `<span class="fav" style="background:${esc(f[1])}" aria-hidden="true">${esc(f[0])}${it.site === "ext" && it.url && !/^(localhost|[\d.]+)([:/]|$)/.test(it.url) ? `<img src="${esc(it.icon || `https://${host(it.url)}/favicon.ico`)}" alt="" loading="lazy">` : ""}</span>`;
}
export const favHTML = (it, size = 16) => `<span class="ic"><span class="ii">${favInner(it, size)}</span></span>`;
export function iconHTML(it, nk = 0, size = 16) {
  let inner;
  if (isChat(it)) inner = use(AG[it.agent].icon, size) + (it.status !== "idle" ? `<i class="st ${it.status}"></i>` : "");
  else if (it.blank) inner = `<span style="color:var(--col-mut);display:grid">${use("i-globe", 15)}</span>`;
  else inner = favInner(it, size) + (tabHand(it) ? `<i class="st waiting"></i>` : it.driving && items[it.parent]?.status === "working" ? `<i class="st working"></i>` : "");
  return `<span class="ic${nk ? " par" : ""}"><span class="ii">${inner}</span>${nk ? `<span class="tw" data-twisty aria-hidden="true">${use("i-car", 12)}</span>` : ""}</span>`;
}
export const folderIcon = (f) => `<span class="fic" style="color:${esc(f.color)}" aria-hidden="true">${use("i-folder", 15)}</span>`;
export function kidsWord(it) {
  const k = kidsOf(it.id), c = k.filter(isChat).length, p = k.length - c;
  return c && p ? plural(k.length, "item") : c ? plural(c, "chat") : plural(p, "tab");
}
export function whereOf(it) {
  const r = rootOf(it);
  if (r.section === "fav") return "Favourites";
  if (r.section === "pinned") return r.folder ? folders[r.folder]?.name || "Pinned" : "Pinned";
  return "Today";
}
export function label(it) {
  const par = items[it.parent], nk = kidsOf(it.id).length;
  const k = isChat(it) ? `${AG[it.agent].name} chat, ${stat(it)}, ${projName(it)} on ${it.machine}` : `tab, ${it.blank ? "empty" : host(it.url)}`;
  return `${it.title}, ${k}${unread(it) ? ", finished since you looked" : ""}${par ? `, under ${par.title}` : ""}${nk ? `, ${kidsWord(it)} inside` : ""}${tabHand(it) ? `, ${tabHand(it)}` : ""}${it.driving ? ", agent is driving" : ""}${backable(it) ? `, away from its pinned page, ${MAC ? "Option" : "Alt"}+Left goes back` : ""}${settlesSoon(it) ? ", settles soon" : ""}${S.cur !== it.id && inSplit() && S.split.includes(it.id) ? ", other side of the split view" : ""}`;
}
