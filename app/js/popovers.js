// Popovers: showing, placing and closing them, and what a click inside one does.
import { $, esc, slug, use } from "./util.js";
import { AKS, kb, KS } from "./platform.js";
import { AG, LOAD, MACHINES } from "./catalog.js";
import { announce, col, main, tree } from "./dom.js";
import { folders, isChat, items, S, space, SPACES, spIdx } from "./store.js";
import { boundFolder, foldersInOrder, projName } from "./projects.js";
import { snapshot } from "./undo.js";
import { navItems, renderCol } from "./sidebar.js";
import { ensureCol } from "./layout.js";
import { open } from "./nav.js";
import { threadOfCur } from "./main-view.js";
import { refreshChrome, syncBlocks, updateChrome } from "./chat-view.js";
import { startThread } from "./create.js";
import { reopen, restoreSettled } from "./close.js";
import { applyBinding, moveToProject, newSubfolder } from "./moves.js";
import { closePalette } from "./palette.js";
import { createSpace, newSpaceHTML, NS, refreshNS } from "./spaces.js";
import { detailsHTML, modelHTML, taskHTML, usageHTML } from "./popover-chat.js";
import { setSettle, setTheme, settingsHTML } from "./settings.js";
import { libraryRows, libraryShellHTML } from "./library.js";
import { folderPopHTML } from "./popover-folder.js";
import { hideHC } from "./hovercard.js";
import { closeMenu } from "./menu.js";
import { cardClose, hintPaint } from "./ask-card.js";
import { source } from "./source/index.js";
import { cdStop, PTT_DEF, REC, recOff, recSet, setDemo, setPtt } from "./voice.js";

export let popEl = null, popTrigger = null, popName = null, popSub = null;
let popDk = null;
const FOOT_POPS = ["usage", "settings", "library", "newspace"];
/* the chat header was redrawn under an open details popover: the popover follows its new trigger */
export function popFollow() { if (popDk && popTrigger && !document.contains(popTrigger)) { const nb = $(`.hd-sub [data-dk="${popDk}"]`, main); if (nb) { popTrigger = nb; nb.setAttribute("aria-expanded", "true"); } } }
export function togglePop(name, trigger) { if (popName === name && popTrigger === trigger) { hidePop(); return; } showPop(name, trigger); }
export function showPop(name, trigger) {
  cardClose({ restore: false }); hidePop(false); hideHC(); closeMenu(false);
  const d = document.createElement("div");
  d.className = "pop"; d.dataset.popover = name; d.tabIndex = -1; d.setAttribute("role", "dialog");
  const t = threadOfCur();
  if (name === "details") { d.setAttribute("aria-label", "Chat details"); d.style.width = "392px"; d.innerHTML = detailsHTML(t); }
  if (name === "usage") { d.setAttribute("aria-label", "Usage and limits"); d.style.width = "340px"; d.innerHTML = usageHTML(); }
  if (name === "model") { d.setAttribute("aria-label", "Model"); d.style.width = "250px"; d.innerHTML = modelHTML(t); }
  if (name === "settings") { d.setAttribute("aria-label", "Settings"); d.style.width = "300px"; d.innerHTML = settingsHTML(); }
  if (name === "library") { d.setAttribute("aria-label", "Library"); d.style.width = "348px"; d.innerHTML = libraryShellHTML(); }
  if (name === "newspace") { d.setAttribute("aria-label", "New Space"); d.style.width = "272px"; NS.emoji = "📚"; NS.wash = "rs"; d.innerHTML = newSpaceHTML(); }
  if (name === "folder") { const f = folders[trigger.dataset.folder]; d.dataset.fid = f.id; d.setAttribute("aria-label", `${f.name} project settings`); d.style.width = "300px"; d.innerHTML = folderPopHTML(f); }
  document.body.appendChild(d);
  if (name === "library") $("#libl", d).innerHTML = libraryRows("");
  const r = trigger.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight;
  let left, top;
  if (FOOT_POPS.includes(name)) { left = name === "newspace" ? r.right - w + 6 : r.left; top = r.top - h - 8; d.style.setProperty("--o", name === "newspace" ? "bottom right" : "bottom left"); }
  else if (name === "model") { left = r.right - w; top = r.top - h - 8; d.style.setProperty("--o", "bottom right"); }
  else if (name === "folder") { const c = col.getBoundingClientRect(); left = c.right + 8 + w <= innerWidth - 8 ? c.right + 8 : r.left; top = c.right + 8 + w <= innerWidth - 8 ? r.top - 6 : r.bottom + 6; d.style.setProperty("--o", "top left"); }
  else { left = r.left; top = r.bottom + 6; d.style.setProperty("--o", "top left"); }
  left = Math.max(8, Math.min(left, innerWidth - w - 8)); top = Math.max(8, Math.min(top, innerHeight - h - 8));
  const cmp = name !== "model" && name !== "folder" && $(".cmp", main);
  if (cmp) { const c = cmp.getBoundingClientRect(); if (left < c.right && left + w > c.left && top < c.bottom && top + h > c.top - 8) top = Math.max(8, c.top - h - 12); }
  d.style.left = left + "px"; d.style.top = top + "px";
  popEl = d; popTrigger = trigger; popName = name; popSub = null; popDk = trigger.dataset?.dk || null;
  trigger.setAttribute("aria-expanded", name === "folder" ? String(folders[trigger.dataset.folder].open) : "true");
  d.addEventListener("click", popClick);
  d.addEventListener("keydown", popKeys);
  d.addEventListener("input", popInput);
  d.addEventListener("change", popChange);
  if (name === "newspace") $("#nsname", d).focus();
  else if (name === "library") $("#libq", d).focus();
  else if (name === "folder") $("#fp-repo", d).focus();
  else d.focus({ preventScroll: true });
}
export function hidePop(restore = true) {
  if (!popEl) return;
  recOff();
  const wasNS = popName === "newspace", wasF = popName === "folder";
  if (popTrigger && !document.contains(popTrigger) && popName === "details") popTrigger = (popDk && $(`.hd-sub [data-dk="${popDk}"]`, main)) || $("[data-thread-title]", main) || popTrigger;
  if (wasF) { const fid = popEl.dataset.fid; commitFolderRepo(); popTrigger = tree.querySelector(`[data-folder="${fid}"]`) || popTrigger; }
  popEl.remove(); if (!wasF) popTrigger?.setAttribute("aria-expanded", "false");
  if (restore && popTrigger && document.contains(popTrigger)) { if (wasF) { navItems().forEach((x) => (x.tabIndex = -1)); popTrigger.tabIndex = 0; } popTrigger.focus({ preventScroll: true }); }
  popEl = popTrigger = popName = popSub = popDk = null;
  if (wasNS) document.body.dataset.wash = space().wash || space().id;
}
/* an effort the chosen model does not have goes back to one it does */
function fitEffort(t) { const l = AG[t.agent].efforts?.[t.model]; if (AG[t.agent].efforts && !l?.includes(t.effort)) t.effort = l ? (l.includes("medium") ? "medium" : l[0]) : ""; }
export function focusDetail(k) {
  if (!popEl) return;
  const el = k === "context" ? $("#d-ctx", popEl) : $(`[data-sub="${k}"]`, popEl);
  (el || popEl).focus({ preventScroll: true });
}
function subHTML(k, t) {
  const titles = { agent: "Agent", model: "Model", machine: "Machine", project: "Project" };
  const back = `<div class="subhd"><button data-subback aria-label="Back to details">${use("i-back", 13)}Details</button><b>${titles[k]}</b></div>`;
  if (k === "model") return back + modelHTML(t);
  if (k === "project") {
    const rows = SPACES.flatMap((sp) => foldersInOrder(sp.id).filter(([f]) => f.repo).map(([f]) => `<button class="mi" data-setproj="${f.id}" aria-pressed="${t.proj === f.id}"><span class="fic" style="color:${esc(f.color)}">${use("i-folder", 14)}</span><span>${esc(f.name)}</span><span class="m">${sp.id !== space().id ? sp.emoji + " " : ""}${esc(f.machine)}</span>${t.proj === f.id ? `<span class="chk">${use("i-check", 13)}</span>` : ""}</button>`)).join("");
    return back + `<div class="grp" style="border:0;padding:0 6px 8px">${rows}</div><div class="sub2" style="margin:0 16px 12px">${t.fixed ? `Files the chat in that folder. It keeps running in ${esc(projName(t))}.` : "Moves the chat into that project's folder. Its next turn runs there."}</div>`;
  }
  if (k === "machine") return back + `<div class="grp" style="border:0;padding:0 6px 8px">${MACHINES.map((m) => `<button class="mi" data-setmach="${esc(m)}" aria-pressed="${m === t.machine}"><span>${esc(m)}</span><span class="m" style="margin-left:auto">${LOAD[m].load}% load</span><span class="chk" style="margin-left:0;width:13px">${m === t.machine ? use("i-check", 13) : ""}</span></button>`).join("")}</div><div class="sub2" style="margin:0 16px 12px">Just this chat. Change a whole project from its folder's ⋯.</div>`;
  return back + `<div class="grp" style="border:0;padding:0 6px 8px">${Object.entries(AG).map(([key, a]) => `<button class="mi" data-setagent="${key}" aria-pressed="${key === t.agent}">${use(a.icon, 13)}<span>${esc(a.name)}</span><span class="m">${esc(a.ver)}</span>${key === t.agent ? `<span class="chk">${use("i-check", 13)}</span>` : ""}</button>`).join("")}</div><div class="sub2" style="margin:0 16px 12px">Hands the chat to another harness with its history.</div>`;
}
function showSub(k) { const t = threadOfCur(); if (!t || !popEl) return; popSub = k; popEl.innerHTML = subHTML(k, t); ($('[aria-pressed="true"]', popEl) || $("button", popEl)).focus({ preventScroll: true }); }
export function backToDetails(k) { const t = threadOfCur(); if (!t || !popEl) return; popSub = null; popEl.innerHTML = detailsHTML(t); focusDetail(k); }
function toggleTask(el) {
  const t = threadOfCur(); if (!t) return;
  const i = +el.dataset.task, task = t.tasks[i]; task[0] = task[0] ? 0 : 1;
  el.outerHTML = taskHTML(task, i);
  $(`[data-task="${i}"]`, popEl)?.focus({ preventScroll: true });
  announce(`${task[1]}: ${task[0] ? "done" : "not done"}`);
}
function popKeys(e) {
  const tk = e.target.closest?.("[data-task]");
  if (tk && (e.key === " " || e.key === "Enter")) { e.preventDefault(); toggleTask(tk); }
  if (e.target.id === "nsname" && e.key === "Enter") { e.preventDefault(); createSpace(); }
  if ((e.target.id === "fp-repo" || e.target.id === "fp-name") && e.key === "Enter") { e.preventDefault(); commitFolderRepo(); }
}
function popInput(e) {
  if (e.target.id === "libq") $("#libl", popEl).innerHTML = libraryRows(e.target.value);
  if (e.target.id === "fp-name") { const f = folders[popEl.dataset.fid]; if (f && e.target.value.trim()) { f.name = e.target.value.trim(); renderCol(); refreshChrome(); } }
}
function popChange(e) { if (e.target.id === "fp-repo") commitFolderRepo(); }
function commitFolderRepo() {
  if (popName !== "folder" || !popEl) return;
  const f = folders[popEl.dataset.fid], inp = $("#fp-repo", popEl); if (!f || !inp) return;
  const v = inp.value.trim();
  if (v === f.repo) return;
  if (!v && !boundFolder(f.parent)) { inp.value = f.repo; announce("A top-level project folder needs a repo path"); return; }
  const before = snapshot();
  if (!v) { f.repo = ""; for (const t of Object.values(items)) if (isChat(t) && t.proj === f.id) t.proj = null; }
  else { if (!f.repo) { const b = boundFolder(f.id); f.machine = b ? b.machine : f.machine; } f.repo = v; }
  applyBinding(f, before);
  refreshFolderPop();
}
function refreshFolderPop() {
  if (popName !== "folder" || !popEl) return;
  const f = folders[popEl.dataset.fid], a = document.activeElement?.id || document.activeElement?.dataset?.fpMach;
  popEl.innerHTML = folderPopHTML(f);
  const el = a && ($(`#${CSS.escape(a)}`, popEl) || $(`[data-fp-mach="${CSS.escape(a)}"]`, popEl)); (el || popEl).focus({ preventScroll: true });
}
function popClick(e) {
  const t = threadOfCur();
  if (REC && e.target.closest("button, input") && !e.target.closest("[data-ptt-change]")) recOff(); // each Settings control redraws the popover, so "Press keys…" goes with it
  const tab = e.target.closest("[data-opentab]"); if (tab) { hidePop(false); open(tab.dataset.opentab, { focusRow: true }); return; }
  const sub = e.target.closest("[data-sub]"); if (sub) { showSub(sub.dataset.sub); return; }
  const sb = e.target.closest("[data-subback]"); if (sb) { backToDetails(popSub); return; }
  const tk = e.target.closest("[data-task]"); if (tk) { toggleTask(tk); return; }
  const m = e.target.closest("[data-model]");
  if (m && t) { t.model = m.dataset.model; fitEffort(t); source.configure?.(t.id); updateChrome(t); if (popName === "details") backToDetails("model"); else { popEl.innerHTML = modelHTML(t); $(`[data-model="${CSS.escape(t.model)}"]`, popEl)?.focus(); } announce(`Model: ${t.model}`); return; }
  const ef = e.target.closest("[data-effort]");
  if (ef && t) { t.effort = ef.dataset.effort; source.configure?.(t.id); updateChrome(t); popEl.innerHTML = popName === "details" ? subHTML("model", t) : modelHTML(t); $(`[data-effort="${t.effort}"]`, popEl)?.focus(); announce(`${t.effort} effort`); return; }
  const sm = e.target.closest("[data-setmach]"); if (sm && t) { t.machine = sm.dataset.setmach; updateChrome(t); renderCol(); backToDetails("machine"); announce(`Machine: ${t.machine}`); return; }
  const sp = e.target.closest("[data-setproj]"); if (sp && t) { hidePop(false); moveToProject(t.id, sp.dataset.setproj); return; }
  const sa = e.target.closest("[data-setagent]");
  if (sa && t) { if (t.agent !== sa.dataset.setagent) { t.agent = sa.dataset.setagent; t.model = AG[t.agent].models[0]; fitEffort(t); source.configure?.(t.id); } updateChrome(t); renderCol(); backToDetails("agent"); announce(`Agent: ${AG[t.agent].name}`); return; }
  const th = e.target.closest("[data-theme-set]"); if (th) { setTheme(th.dataset.themeSet); popEl.innerHTML = settingsHTML(); $(`[data-theme-set="${th.dataset.themeSet}"]`, popEl).focus(); return; }
  const au = e.target.closest("[data-autosend]"); if (au) { S.autoSend = +au.dataset.autosend; try { localStorage.setItem("cc-autosend", S.autoSend); } catch (e) {} if (!S.autoSend) cdStop(); popEl.innerHTML = settingsHTML(); $(`[data-autosend="${S.autoSend}"]`, popEl).focus(); hintPaint(); if (t) syncBlocks(t); announce(S.autoSend ? "Dictated replies send after 3 seconds" : "Dictated replies wait for Enter"); return; }
  if (e.target.closest("[data-ptt-change]")) { recSet(!REC); return; }
  if (e.target.closest("[data-ptt-reset]")) { setPtt({ ...PTT_DEF }); return; }
  const dv = e.target.closest("[data-demovoice]"); if (dv) { setDemo(!S.demoVoice); popEl.innerHTML = settingsHTML(); $("[data-demovoice]", popEl).focus(); return; }
  const se = e.target.closest("[data-settle]"); if (se) { setSettle(se.dataset.settle); popEl.innerHTML = settingsHTML(); $(`[data-settle="${se.dataset.settle}"]`, popEl).focus(); return; }
  const rs = e.target.closest("[data-restore]"); if (rs) { restoreSettled(rs.dataset.restore); $("#libl", popEl).innerHTML = libraryRows($("#libq", popEl).value); ($("[data-restore]", popEl) || $("#libq", popEl)).focus(); return; }
  const ro = e.target.closest("[data-reopen]"); if (ro) { const rec = S.closed.find((r) => r.id === ro.dataset.reopen); hidePop(false); reopen(rec); return; }
  const fm = e.target.closest("[data-fp-mach]");
  if (fm) { const f = folders[popEl.dataset.fid], b = boundFolder(f.id), before = snapshot(); if (!f.repo) f.repo = b ? b.repo : "~/src/" + slug(f.name); f.machine = fm.dataset.fpMach; applyBinding(f, before); refreshFolderPop(); return; }
  if (e.target.closest("[data-fp-def]")) { const f = folders[popEl.dataset.fid], s = SPACES[spIdx(f.space)]; s.def = s.def === f.id ? null : f.id; refreshFolderPop(); renderCol(); announce(s.def ? `${f.name} is the default for new chats in ${s.name}` : "No default project"); return; }
  if (e.target.closest("[data-fp-sub]")) { newSubfolder(popEl.dataset.fid); return; }
  if (e.target.closest("[data-fp-chat]")) { const fid = popEl.dataset.fid; hidePop(false); startThread(fid); return; }
  const ne = e.target.closest("[data-ns-emoji]"); if (ne) { NS.emoji = ne.dataset.nsEmoji; refreshNS("emoji"); return; }
  const nw = e.target.closest("[data-ns-wash]"); if (nw) { NS.wash = nw.dataset.nsWash; refreshNS("wash"); return; }
  if (e.target.closest("[data-ns-cancel]")) { hidePop(); return; }
  if (e.target.closest("[data-ns-create]")) createSpace();
}
export function openFootPop(name) {
  closePalette(false); hidePop(false); ensureCol();
  const b = { library: "#libbtn", settings: "#setbtn" }[name];
  showPop(name, $(b));
}

export function wire() {
  document.addEventListener("mousedown", (e) => { if (popEl && !popEl.contains(e.target) && !popTrigger?.contains(e.target)) hidePop(false); });
  $("#usage").addEventListener("click", (e) => togglePop("usage", e.currentTarget));
  $("#setbtn").addEventListener("click", (e) => togglePop("settings", e.currentTarget));
  $("#libbtn").addEventListener("click", (e) => togglePop("library", e.currentTarget));
  $("#libbtn").setAttribute("aria-keyshortcuts", `${AKS}+Shift+L`);
  $("#libbtn").title = `Library · ${kb(KS + "L")}`;
  $("#newspace").addEventListener("click", (e) => togglePop("newspace", e.currentTarget));
}
