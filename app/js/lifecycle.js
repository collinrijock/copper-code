// Today's lifecycle: what counts as active, what settles soon, and whether a kept page is away from its pinned address.
import { HRS, now } from "./clock.js";
import { folders, isChat, isPage, KEPT, S, settleWord } from "./store.js";
import { descendants, rootOf } from "./tree.js";
import { inSplit } from "./main-view.js";

export function subtreeLive(it) { return [it, ...descendants(it).filter((d) => d.section === it.section)]; }
export function isActive(r) { const sp = inSplit() ? S.split : []; return subtreeLive(r).some((d) => d.id === S.cur || sp.includes(d.id) || d.blank || (isChat(d) && (d.status === "working" || d.status === "waiting" || d.choosing))); }
export function settlesSoon(it) {
  const r = rootOf(it);
  if (S.after === Infinity || r.section !== "today" || isActive(r)) return false;
  const left = S.after - (now() - Math.max(...subtreeLive(r).map((d) => d.lastActive)));
  return left > 0 && left <= HRS;
}
export function lifeLine(it) {
  const r = rootOf(it);
  if (r.section === "fav") return "Favourite · kept in every Space";
  if (r.section === "pinned") { const f = folders[r.folder]; return f ? `Pinned in ${f.name} · kept` : "Pinned · kept"; }
  if (S.after === Infinity) return "Today · never settles";
  return settlesSoon(it) ? "Today · settles soon" : `Today · settles after ${settleWord()} idle`;
}
export const backable = (it) => isPage(it) && KEPT(it.section) && it.pinnedUrl && it.url !== it.pinnedUrl;
