// Making things: tabs, chats, follow-ups and project folders, and where a typed address or question goes.
import { $, cap, host, slug } from "./util.js";
import { HERE, MACHINES, PICKS } from "./catalog.js";
import { announce, field, main, tree } from "./dom.js";
import { addChat, addFolder, addPage, folders, isChat, isPage, items, KEPT, LIVE, S, space, SPACES } from "./store.js";
import { allKids, indexIn, keyOfItem, moveFolder, moveItem, nodeI, touch } from "./tree.js";
import { syncProjects } from "./projects.js";
import { backable } from "./lifecycle.js";
import { navItems, renderCol, roving } from "./sidebar.js";
import { ensureCol, isNarrow, setCol } from "./layout.js";
import { open, syncField } from "./nav.js";
import { renderMain } from "./main-view.js";
import { refreshChrome } from "./chat-view.js";
import { send } from "./composer.js";
import { hideSuggest } from "./results.js";
import { closePalette } from "./palette.js";
import { hidePop } from "./popovers.js";
import { source } from "./source/index.js";

function mkChat(o) {
  const p = PICKS[S.pick];
  const t = addChat("n" + ++S.seq, Object.assign({ section: "new", title: "New chat", agent: p.agent, model: p.model, effort: p.effort, machine: MACHINES[S.mach], dir: "" }, o));
  source.startChat({ id: t.id, agent: t.agent, model: t.model, effort: t.effort, machine: t.machine, dir: t.dir });
  return t;
}
export function newTab() {
  closePalette(false); hidePop(false); ensureCol();
  const sp = space(), id = "n" + ++S.seq;
  addPage(id, { section: "new", title: "New Tab", url: "", blank: true, opener: S.cur && !items[S.cur]?.blank ? S.cur : items[S.cur]?.opener || null });
  moveItem(id, `t:${sp.id}`, 0);
  open(id);
  field.value = ""; field.focus(); hideSuggest();
}
export function startThread(fid) {
  closePalette(false); hidePop(false);
  const sp = space(), f = folders[fid];
  const t = mkChat({ fresh: true });
  if (f) { moveItem(t.id, `p:${f.space}:${f.id}`, 0); syncProjects(); } else moveItem(t.id, `t:${sp.id}`, 0);
  if (isNarrow() && S.colOpen) setCol(false, { focus: false });
  open(t.id);
  $("[data-composer]", main)?.focus();
  announce(f ? `New chat in ${f.name}, runs on ${f.machine}. Type your first message.` : "New chat in Today. You'll pick its project when you send.");
}
export function askAbout(pid, q = "", quote = "") {
  const pg = items[pid]; if (!LIVE(pg)) return;
  const t = mkChat({ title: q ? cap(q).slice(0, 80) : `About ${pg.title}`, fresh: !q });
  moveItem(t.id, "i:" + pid, Infinity); pg.collapsed = false;
  syncProjects();
  open(t.id);
  if (quote) { S.drafts[t.id] = `> ${quote.replace(/\s*\n\s*/g, "\n> ")}\n\n`; renderMain(); }
  if (q) send(t, q); else $("[data-composer]", main)?.focus();
  announce(`New chat under ${pg.title}`);
}
export function followUp(cid) {
  const c = items[cid]; if (!LIVE(c)) return;
  const t = mkChat({ fresh: true, agent: c.agent, model: c.model, effort: c.effort, proj: c.proj, dir: c.dir, machine: c.machine });
  moveItem(t.id, "i:" + cid, Infinity); c.collapsed = false;
  open(t.id); $("[data-composer]", main)?.focus();
  announce(`Follow-up chat under ${c.title}`);
}
export function beginAddProject() { S.adding = space().id; renderCol(); $("#projname")?.focus(); }
export const COLORS = ["#c26a3a", "#2f7de1", "#3aa76d", "#6a5acd", "#c2506e", "#3a7fb5"];
function endAddProject(name) {
  const sp = space(); S.adding = null; name = (name || "").trim();
  if (!name) { renderCol(); const b = $("[data-addproject]", tree); if (b) { roving(); b.tabIndex = 0; b.focus(); } return; }
  const pj = source.projects?.find((p) => [p.name, p.dir].some((x) => x.toLowerCase() === name.toLowerCase())); // one the engine already has, by name or path
  const f = addFolder("f" + ++S.seq, { space: sp.id, name: pj?.name || name, color: COLORS[Object.keys(folders).length % COLORS.length], repo: pj?.dir || "~/src/" + slug(name), machine: HERE });
  moveFolder(f.id, `p:${sp.id}:`, Infinity);
  if (!sp.def) sp.def = f.id;
  renderCol();
  const el = tree.querySelector(`[data-folder="${f.id}"]`); if (el) { navItems().forEach((x) => (x.tabIndex = -1)); el.tabIndex = 0; el.focus(); }
  announce(`Added project ${name}, bound to ${f.repo} on ${HERE}.`);
}
function endRename(v, focus = true) {
  const f = folders[S.renaming]; S.renaming = null;
  if (f && v != null && v.trim()) f.name = v.trim();
  renderCol(); refreshChrome();
  if (f && focus) { const el = tree.querySelector(`[data-folder="${f.id}"]`); if (el) { navItems().forEach((x) => (x.tabIndex = -1)); el.tabIndex = 0; el.focus(); } }
  if (f) announce(`Folder ${f.name}`);
}
export function navigate(q, mode) {
  const url = /^\w+:\/\//.test(q) ? q : (/^localhost/.test(q) ? "http://" : "https://") + q;
  const h = host(url);
  doNav({ url: url.replace(/^https?:\/\//, ""), title: h, fav: [h.charAt(0).toUpperCase(), "#7a6a5e"], ...source.web.visit(url) }, mode);
}
export function search(q, mode) { doNav(source.web.search(q), mode); }
function doNav(o, mode) {
  const c = items[S.cur];
  if (mode === "field" && isPage(c) && LIVE(c)) {
    const wasKept = KEPT(c.section) && !c.blank;
    Object.assign(c, o, { blank: false }); touch(c);
    if (KEPT(c.section) && !c.pinnedUrl) Object.assign(c, { pinnedUrl: c.url, pinnedTitle: c.title, pinnedSite: c.site, pinnedFav: c.fav });
    renderCol(); renderMain(); syncField();
    if (wasKept && backable(c)) announce(`Navigated away from the pinned page. “Back to pinned page” returns to ${c.pinnedTitle}.`);
    return;
  }
  const id = "n" + ++S.seq;
  addPage(id, Object.assign({ section: "new" }, o));
  if (mode === "field" && isChat(c) && LIVE(c)) moveItem(id, "i:" + c.id, Infinity); else moveItem(id, `t:${space().id}`, 0);
  open(id);
}
export function ask(q, mode) {
  q = q.trim();
  const sp = space(), c = items[S.cur];
  if (mode === "field" && isPage(c) && !c.blank && LIVE(c)) { askAbout(c.id, q); return; }
  const t = mkChat({ title: q ? cap(q).slice(0, 80) : "New chat", fresh: !q });
  if (mode === "field" && c?.blank && LIVE(c)) { adoptKids(c); const k = keyOfItem(c), i = indexIn(nodeI(c)); delete items[c.id]; S.cur = null; moveItem(t.id, k, i); }
  else moveItem(t.id, `t:${sp.id}`, 0);
  open(t.id);
  if (q) send(t, q); else $("[data-composer]", main)?.focus();
}
/* a blank New Tab never keeps children: if any slipped in, they take its place before it goes */
export function adoptKids(b) {
  const kids = allKids(b.id); if (!kids.length) return;
  const key = keyOfItem(b), at = indexIn(nodeI(b));
  kids.forEach((k, i) => { if (LIVE(k)) moveItem(k.id, key, at + 1 + i); else k.parent = null; });
}
export function dropBlank(id) {
  const it = items[id]; if (!it || !it.blank) return;
  adoptKids(it);
  SPACES.forEach((sp) => { if (sp.cur === id) sp.cur = null; });
  if (S.split?.includes(id)) S.split = null;
  delete items[id]; if (S.cur === id) S.cur = null;
}

export function wire() {
  tree.addEventListener("keydown", (e) => {
    if (e.target.id === "projname") {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); endAddProject(e.target.value); }
      if (e.key === "Escape") { e.preventDefault(); endAddProject(""); }
    }
    if (e.target.id === "fren") {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); endRename(e.target.value); }
      if (e.key === "Escape") { e.preventDefault(); endRename(null); }
    }
  }, true);
  tree.addEventListener("focusout", (e) => {
    if (e.target.id === "projname" && !e.target.value.trim()) setTimeout(() => { if (S.adding && document.activeElement?.id !== "projname") endAddProject(""); }, 0);
    if (e.target.id === "fren") { const v = e.target.value; setTimeout(() => { if (S.renaming && document.activeElement?.id !== "fren") endRename(v, false); }, 0); }
  });
}
