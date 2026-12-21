// The Library: settled and recently closed items.
import { esc, plural, short, use } from "./util.js";
import { agoText, now } from "./clock.js";
import { isChat, items, LIVE, S, settleWord, SPACES, spIdx } from "./store.js";
import { allKids } from "./tree.js";
import { projName } from "./projects.js";
import { iconHTML } from "./labels.js";
import { settledOp } from "./close.js";

function libRow(i, d) {
  const sp = SPACES[spIdx(i.space)], kids = settledOp(i).length - 1;
  return `<div class="lib-row" data-settled-id="${i.id}" style="--d:${d}">${iconHTML(i)}<span class="lt"><b>${esc(i.title)}</b><span>${sp ? sp.emoji + " " : ""}${isChat(i) ? "Chat" : "Tab"}${isChat(i) ? " · " + esc(projName(i)) : ""} · settled ${agoText(i.settledAt || now())}${!d && LIVE(items[i.parent]) ? ` · from ${esc(short(items[i.parent].title, 22))}` : ""}</span></span><button class="rs" data-restore="${i.id}" aria-label="Restore ${esc(i.title)}${!d && kids ? ` and ${plural(kids, "item")} under it` : ""} ${!d && LIVE(items[i.parent]) ? `under ${esc(items[i.parent].title)}` : "to Today"}">Restore</button></div>`;
}
export function libraryRows(q) {
  const all = Object.values(items).filter((i) => i.section === "settled");
  const by = (a, b) => (b.settledAt || 0) - (a.settledAt || 0) || a.ord - b.ord;
  const ql = q.trim().toLowerCase();
  let rows = "";
  if (ql) all.filter((i) => (i.title + " " + (i.url || "") + " " + (isChat(i) ? projName(i) : "")).toLowerCase().includes(ql)).sort(by).forEach((i) => (rows += libRow(i, 0)));
  else all.filter((i) => !(items[i.parent]?.section === "settled" && items[i.parent].settleOp === i.settleOp)).sort(by).forEach((r) => { rows += libRow(r, 0); const walk = (x, d) => allKids(x.id).filter((k) => k.section === "settled" && k.settleOp === r.settleOp).forEach((k) => { rows += libRow(k, d); walk(k, d + 1); }); walk(r, 1); });
  const closed = S.closed.slice().reverse().filter((r) => items[r.id]?.section === "closed" && (!ql || r.title.toLowerCase().includes(ql)));
  const crow = (r) => { const i = items[r.id]; return `<div class="lib-row" data-closed-id="${i.id}">${iconHTML(i)}<span class="lt"><b>${esc(i.title)}</b><span>${isChat(i) ? "Chat" : "Tab"} · closed</span></span><button class="rs" data-reopen="${i.id}" aria-label="Reopen ${esc(i.title)} where it was">Reopen</button></div>`; };
  return `<div class="libh">Settled</div>${rows || `<div class="lib-empty">${ql ? "No settled items match." : "Nothing settled yet."}</div>`}${closed.length ? `<div class="libh">Recently closed</div>${closed.map(crow).join("")}` : ""}`;
}
export function libraryShellHTML() {
  return `<div class="hd"><b>Library</b><span>${S.after === Infinity ? "Settling is off." : `Today items settle here after ${settleWord()} idle.`} Restore puts one back in Today.</span></div>
  <div class="libs"><span aria-hidden="true">${use("i-search", 14)}</span><input id="libq" type="search" placeholder="Search settled tabs and chats" aria-label="Search the Library" autocomplete="off" spellcheck="false"></div>
  <div class="grp libl" id="libl" style="padding:2px 6px 8px"></div>`;
}
