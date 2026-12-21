// Structural Undo: a snapshot of where things sat, put back on Undo or ⌘Z.
import { pick } from "./util.js";
import { announce } from "./dom.js";
import { folders, items, LIVE, S, SPACES } from "./store.js";
import { followCur, reconcile, touch } from "./tree.js";
import { syncProjects } from "./projects.js";
import { renderCol } from "./sidebar.js";
import { syncField, updateNav } from "./nav.js";
import { fixSplit, renderMain } from "./main-view.js";
import { chooseProject } from "./composer.js";
import { dropToast } from "./toast.js";

/* Structural Undo puts back placement and bookmark metadata only, and only for what the operation touched
   (fixed when its toast appears). Page content (url, title, blank) comes back only for ops that changed it
   (Back to pinned page), and then all of it at once. */
const POS_I = ["parent", "section", "space", "folder", "ord", "proj", "dir", "machine", "collapsed", "settledAt", "settleOp", "unpinTo", "pinTo", "favFrom", "lastActive", "pinnedUrl", "pinnedTitle", "pinnedSite", "pinnedFav"];
const POS_C = ["url", "title", "site", "fav", "q", "blank"];
const POS_F = ["parent", "space", "ord", "open", "name", "repo", "machine"];
export function snapshot({ content = [] } = {}) {
  const val = (o) => pick(o, content.includes(o.id) ? POS_I.concat(POS_C) : POS_I), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const si = Object.values(items).map((o) => [o, val(o)]);
  const sf = Object.values(folders).map((o) => [o, pick(o, POS_F)]);
  const kf = new Set(Object.keys(folders)), defs = SPACES.map((s) => [s, s.def]), cur = S.cur, sp = S.sp;
  let hit = null;
  const seal = () => (hit ||= {
    i: new Set(si.filter(([o, v]) => items[o.id] !== o || !same(val(o), v)).map(([o]) => o.id)),
    there: new Set(Object.keys(items)),
    f: new Set(sf.filter(([o, v]) => folders[o.id] !== o || !same(pick(o, POS_F), v)).map(([o]) => o.id)),
    nf: Object.keys(folders).filter((k) => !kf.has(k)),
    defs: defs.filter(([s, d]) => s.def !== d),
    cur: S.cur, sp: S.sp,
  });
  const undo = () => {
    const h = seal(), back = si.filter(([o]) => h.i.has(o.id) && o.section === "settled").map(([o]) => o);
    si.forEach(([o, v]) => {
      if (!h.i.has(o.id) || (!items[o.id] && h.there.has(o.id))) return;
      for (const k in v) { if (v[k] === undefined) delete o[k]; else o[k] = v[k]; }
      items[o.id] = o;
    });
    sf.forEach(([o, v]) => { if (h.f.has(o.id)) { Object.assign(o, v); folders[o.id] = o; } });
    h.nf.forEach((k) => delete folders[k]);
    h.defs.forEach(([s, d]) => (s.def = d));
    back.forEach((o) => { if (LIVE(o)) touch(o); });
    reconcile();
    syncProjects().forEach((t) => { if (t.choosing) chooseProject(t, t.proj, { quiet: true }); });
    // the window goes back to where the op started only if you haven't moved on since
    if (S.cur === h.cur && S.sp === h.sp) { S.sp = sp; if (LIVE(items[cur])) S.cur = cur; }
    if (!LIVE(items[S.cur])) S.cur = LIVE(items[cur]) ? cur : null;
    followCur(); fixSplit();
    dropToast();
    renderCol(); renderMain(); syncField(); updateNav();
    announce("Undone");
  };
  undo.seal = seal;
  return undo;
}
