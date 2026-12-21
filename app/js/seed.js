// First load, with no saved session: the store starts from what the source has.
import { addChat, addFolder, addPage, asks, isPage, items, KEPT, mkAsk, S, space, SPACES } from "./store.js";

/* `layout` is the source's Spaces, folders and items; `chats` is what it knows of each chat, asks included */
export function seed(layout, chats) {
  const known = Object.fromEntries(chats.filter(Boolean).map((c) => [c.id, c]));
  SPACES.push(...layout.spaces);
  for (const f of layout.folders) addFolder(f.id, f);
  for (const it of layout.items) {
    if (it.kind === "page") { addPage(it.id, it); continue; }
    const { asks: open = [], ...chat } = known[it.id] || {};
    addChat(it.id, { ...it, ...chat });
    for (const a of open) mkAsk({ ...a, chat: it.id });
  }
  for (const a of Object.values(asks)) items[a.chat].status = "waiting";
  /* a kept page remembers the address it was pinned at, and what settled together comes back together */
  for (const it of Object.values(items)) if (isPage(it) && KEPT(it.section) && !it.pinnedUrl) Object.assign(it, { pinnedUrl: it.url, pinnedTitle: it.title, pinnedSite: it.site, pinnedFav: it.fav });
  for (const it of Object.values(items)) if (it.section === "settled" && it.settleOp == null) { let r = it; while (items[r.parent]?.section === "settled") r = items[r.parent]; it.settleOp = "seed-" + r.id; }
  S.cur = space().cur;
}
