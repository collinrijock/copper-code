// The composer, and the project chooser a chat started in Today shows on its first send.
import { $, $$, cap, esc, tilde, use } from "./util.js";
import { AG } from "./catalog.js";
import { announce, main } from "./dom.js";
import { asks, folders, items, S, space } from "./store.js";
import { touch } from "./tree.js";
import { bindChat, foldersInOrder, needsProject } from "./projects.js";
import { renderMain, threadOfCur } from "./main-view.js";
import { appendMsg, refreshStatus } from "./chat-view.js";
import { dropToast, placeToast } from "./toast.js";
import { histDrop } from "./text-undo.js";
import { pendingOf } from "./asks.js";
import { replyInput, replyKey } from "./ask-card.js";
import { CD, dictDiscard } from "./voice.js";
import { placeDock } from "./dock.js";
import { source } from "./source/index.js";
import { tap } from "./tap.js";

function projChoices() {
  const sp = space(), out = foldersInOrder(sp.id).filter(([f]) => f.repo).map(([f]) => ({ id: f.id, name: f.name, sub: `${tilde(f.repo)} · ${f.machine}`, def: sp.def === f.id, color: f.color }));
  for (const p of source.projects || []) if (!Object.values(folders).some((f) => f.repo === p.dir)) out.push({ id: "dir:" + p.dir, name: p.name, sub: tilde(p.dir) }); // the engine's other projects: choosing one gives it a folder
  out.push({ id: "none", name: "No project", sub: "answers here, no files" });
  return out;
}
export function chooserHTML(t) {
  const opts = projChoices(), sel = t.choosing.sel, sn = opts.find((o) => o.id === sel)?.name || "No project";
  return `<div class="chooser" data-chooser role="group" aria-labelledby="chq">
    <div class="chq" id="chq">Which project should this chat run in?<span>${source.lazy ? "It starts there with your first message, and stays there." : "It started in Today, so it has no repo yet. You can change this later by dragging it into a folder."}</span></div>
    <div class="chopts" role="radiogroup" aria-labelledby="chq">${opts.map((o) => `<button class="chp" role="radio" data-chp="${o.id}" aria-checked="${o.id === sel}" tabindex="${o.id === sel ? 0 : -1}">${o.color ? `<span class="fic" style="color:${esc(o.color)}">${use("i-folder", 15)}</span>` : `<span class="fic">${use("i-globe", 15)}</span>`}<span class="cn">${esc(o.name)}</span>${o.def ? `<span class="def">Space default</span>` : ""}<span class="m">${esc(o.sub)}</span></button>`).join("")}</div>
    <div class="chacts"><button class="btn" data-chgo>${sel === "none" ? "Run without a project" : `Run in ${esc(sn)}`}</button><span class="hint">↑↓ choose · ⏎ run</span></div></div>`;
}
export function sizeComposer(ta) { const h = ta.style.height; ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 160) + "px"; if (h !== ta.style.height) { placeDock(); placeToast(); } }
const submitComposer = tap("submitComposer", function () {
  const ta = $("[data-composer]", main), t = threadOfCur();
  if (ta && t && ta.dataset.for !== t.id) { renderMain(); return; }
  if (!ta || !t || !ta.value.trim()) return;
  delete S.drafts[t.id]; histDrop(ta);
  send(t, ta.value.trim()); ta.value = ""; ta.style.height = "auto"; $(".send", main).disabled = true;
  if (!t.choosing) ta.focus();
});
/* a plain message. It answers no ask and ends no drive: a chat with open asks still waits on you */
export const send = tap("send", function (t, text) {
  if (t.fresh) { t.fresh = false; t.title = cap(text).slice(0, 80); }
  t.msgs.push(["you", text]); touch(t);
  if (needsProject(t) && !t.choosing) {
    const sp = space(), def = sp.def && folders[sp.def]?.repo ? sp.def : projChoices()[0].id;
    t.choosing = { sel: def };
    dropToast();
    if (threadOfCur() === t) { renderMain(); $(`[data-chp][aria-checked="true"]`, main)?.focus({ preventScroll: true }); }
    refreshStatus(t);
    announce(`Pick a project for this chat. ${folders[def]?.name || "No project"} is selected. Enter runs it.`);
    return;
  }
  if (t.choosing) { appendMsg(t, t.msgs[t.msgs.length - 1]); return; }
  if (source.lazy) t.fixed = t.loaded = true;
  t.status = pendingOf(t.id).length ? "waiting" : "working";
  appendMsg(t, t.msgs[t.msgs.length - 1]); refreshStatus(t);
  source.send(t.id, text);
});
/* Stop: the agent's turn ends where it is. What it did so far stays, and the next message starts a new turn */
export function stopChat() {
  const t = threadOfCur(); if (!t || t.status !== "working") return;
  source.stop(t.id); announce(`Stopping ${AG[t.agent].short}`);
  $("[data-composer]", main)?.focus({ preventScroll: true });
}
export function setChoice(t, id) {
  t.choosing.sel = id;
  const box = $("[data-chooser]", main); if (!box) return;
  $$(".chp", box).forEach((b) => { const on = b.dataset.chp === id; b.setAttribute("aria-checked", on); b.tabIndex = on ? 0 : -1; if (on) b.focus({ preventScroll: true }); });
  $("[data-chgo]", box).textContent = id === "none" ? "Run without a project" : `Run in ${projChoices().find((o) => o.id === id)?.name}`;
}
export function chooseProject(t, fid, { quiet = false } = {}) {
  if (!t.choosing) return;
  const said = t.msgs.filter((m) => m[0] === "you" && m[2] !== "qa").map((m) => m[1]); // what you wrote while it had nowhere to run reaches the agent now
  t.choosing = null;
  const pj = (source.projects || []).find((x) => "dir:" + x.dir === fid); // one of the engine's projects with no folder here
  if (pj) { t.dir = pj.dir; t.project = pj.name; } else if (fid === "none") { t.proj = "none"; t.dir = ""; } else if (fid !== t.proj || !t.dir) bindChat(t, fid);
  const f = folders[fid] || (pj && { name: pj.name, machine: t.machine });
  if (!source.lazy) t.msgs.push(["meta", f ? `Runs in ${f.name} on ${f.machine}` : "No project · answers here, no files"]);
  if (source.lazy) t.fixed = t.loaded = true;
  t.status = pendingOf(t.id).length ? "waiting" : "working";
  if (threadOfCur() === t && !quiet) { renderMain(); $("[data-composer]", main)?.focus(); }
  else if (threadOfCur() === t) renderMain();
  refreshStatus(t); source.send(t.id, said.join("\n\n"));
  if (!quiet) announce(f ? `Runs in ${f.name} on ${f.machine}` : "No project");
}

export function wire() {
  main.addEventListener("input", (e) => {
    if (e.target.matches("[data-askp] .ak-rp")) { replyInput(e, asks[e.target.dataset.hk]); return; }
    if (!e.target.matches("[data-composer]")) return;
    const ta = e.target, t = items[ta.dataset.for]; sizeComposer(ta);
    if (t) { if (ta.value) S.drafts[t.id] = ta.value; else delete S.drafts[t.id]; }
    $(".send", main).disabled = !ta.value.trim();
  });
  main.addEventListener("keydown", (e) => {
    if (e.target.matches("[data-composer]") && e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.isComposing) { e.preventDefault(); submitComposer(); return; }
    if (e.target.matches("[data-askp] .ak-rp")) { if (replyKey(e, asks[e.target.dataset.hk], e.target)) { e.preventDefault(); e.stopPropagation(); } return; }
    const cdb = e.key === "Escape" && CD.on && e.target.closest?.("[data-askp]"); // Esc on a button of the block that is counting down (its "Cancel (esc)", say) cancels that countdown
    if (cdb && cdb.dataset.askp === CD.ask) { e.preventDefault(); e.stopPropagation(); dictDiscard(); return; }
    const ch = e.target.closest?.("[data-chooser]"); if (!ch) return;
    const t = threadOfCur(); if (!t?.choosing) return;
    const opts = projChoices().map((o) => o.id), i = opts.indexOf(t.choosing.sel);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setChoice(t, opts[(i + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length]); }
    else if ((e.key === "Enter" || e.key === " ") && e.target.matches(".chp, [data-chgo]")) { e.preventDefault(); chooseProject(t, t.choosing.sel); }
  });
  main.addEventListener("submit", (e) => { e.preventDefault(); submitComposer(); });
}
