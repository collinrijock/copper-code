// A project folder's settings.
import { esc, plural, use } from "./util.js";
import { MACHINES } from "./catalog.js";
import { SPACES, spIdx } from "./store.js";
import { boundFolder, folderStats } from "./projects.js";
import { folderIcon } from "./labels.js";

export function folderPopHTML(f) {
  const own = !!f.repo, b = boundFolder(f.id), st = folderStats(f), sp = SPACES[spIdx(f.space)], isDef = sp?.def === f.id;
  const mach = b ? b.machine : null;
  return `<div class="hd"><b class="fph">${folderIcon(f)}${esc(f.name)}</b><span>${own ? "Project folder" : b ? `Sub-folder · uses ${esc(b.name)}’s project` : "Folder · no project yet"} · ${plural(st.chats, "chat")} · ${plural(st.pages, "bookmark")}</span></div>
  <div class="ns">
    <div><label for="fp-name">Name</label><input id="fp-name" value="${esc(f.name)}" autocomplete="off" spellcheck="false"></div>
    <div><label for="fp-repo">Repo path</label><input id="fp-repo" value="${esc(f.repo)}" placeholder="${b && !own ? esc(b.repo) + " (from " + esc(b.name) + ")" : "~/src/project"}" spellcheck="false" autocomplete="off"></div>
    <div><label id="fp-ml">Machine</label><div class="seg" role="radiogroup" aria-labelledby="fp-ml">${MACHINES.map((m) => `<button role="radio" data-fp-mach="${esc(m)}" aria-checked="${mach === m}">${esc(m)}</button>`).join("")}</div>
    <div class="sub2" style="margin:6px 0 0">${b ? `Chats in this folder run in ${esc(b.repo)} on ${esc(b.machine)}. Pages are its bookmarks.` : "Set a repo so chats here have somewhere to run."}</div></div>
  </div>
  <div class="grp fpacts">
    ${b ? `<button class="mi" data-fp-def aria-pressed="${isDef}"><span>Default for new chats in ${esc(sp.name)}</span><span class="chk">${isDef ? use("i-check", 13) : ""}</span></button>` : ""}
    <button class="mi" data-fp-chat>${use("i-plus", 13)}<span>New chat in ${esc(f.name)}</span></button>
    <button class="mi" data-fp-sub>${use("i-folder", 13)}<span>New sub-folder</span></button>
  </div>`;
}
