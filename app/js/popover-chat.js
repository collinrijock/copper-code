// What the chat popovers show: details, the model picker, and usage and limits.
import { esc, host, tilde, use } from "./util.js";
import { agoText, now } from "./clock.js";
import { AG, HERE, LOAD, MACHINES, USAGE } from "./catalog.js";
import { isChat, items, LIVE, stat } from "./store.js";
import { kidsOf } from "./tree.js";
import { projName, projOf } from "./projects.js";
import { favHTML, whereOf } from "./labels.js";

export function taskHTML([d, x], i) { return `<div class="task${d ? " d" : ""}" role="checkbox" aria-checked="${!!d}" tabindex="0" data-task="${i}"><span class="bx${d ? " dn" : ""}" aria-hidden="true">${d ? use("i-check", 10) : ""}</span>${esc(x)}</div>`; }
export function detailsHTML(t) {
  const a = AG[t.agent], L = LOAD[t.machine], f = projOf(t);
  const go = '<span class="go" aria-hidden="true">›</span>';
  const tabs = kidsOf(t.id).map((p) => `<button class="tabl" data-opentab="${p.id}">${isChat(p) ? `<span class="ic">${use(AG[p.agent].icon, 14)}</span>` : favHTML(p, 14)}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.title)}</span><span class="m">${isChat(p) ? "follow-up chat" : p.driving && t.status === "working" ? a.short + " is driving" : host(p.url)}</span></button>`).join("");
  return `<div class="hd"><b>${esc(t.title)}</b><span>${esc(whereOf(t))} · started ${esc(t.started || agoText(t.createdAt || now()))} · <span style="display:inline;margin:0;${t.status === "waiting" || t.choosing ? "color:var(--wait-ink);font-weight:600" : "color:inherit"}">${stat(t)}</span></span></div>
  <div class="grp">
    <button class="kv" data-sub="agent" aria-label="Agent: ${esc(a.name)} ${esc(a.ver)}. Change"><span class="k2">Agent</span><span class="v">${use(a.icon, 14)}${esc(a.name)} <span class="m">${esc(a.ver)}</span></span>${go}</button>
    <button class="kv" data-sub="model" aria-label="Model: ${esc(t.model)}${t.effort ? `, ${esc(t.effort)} effort` : ""}. Change"><span class="k2">Model</span><span class="v">${esc(t.model)} ${t.effort ? `<span class="m">· ${esc(t.effort)} effort</span>` : ""}</span>${go}</button>
    <button class="kv" data-sub="project" aria-label="Project: ${esc(projName(t))}${t.dir ? ", " + esc(t.dir) : ""}. Move"><span class="k2">Project</span><span class="v">${f ? `<span class="fic" style="color:${esc(f.color)}">${use("i-folder", 13)}</span>` : ""}${esc(projName(t))} <span class="m">· ${esc(t.dir ? tilde(t.dir) : "picked on first send")}</span></span>${go}</button>
    <button class="kv" data-sub="machine" aria-label="Machine: ${esc(t.machine)}. Change"><span class="k2">Machine</span><span class="v">${esc(t.machine)} <span class="m">· ${L.load}% load</span></span>${go}</button>
    <div class="kv"><span class="k2">Branch</span><span class="v">${esc(t.branch || "—")} ${t.changes ? `<span class="m">· ${esc(t.changes)}</span>` : ""}</span></div>
  </div>
  <div class="grp">
    ${t.ctx == null ? "" : `<div class="kv" id="d-ctx" tabindex="-1" style="outline-offset:2px;border-radius:4px"><span class="k2">Context</span><span class="bar" role="meter" aria-label="Context used" aria-valuenow="${t.ctx}" aria-valuemin="0" aria-valuemax="100"><i style="width:${t.ctx}%"></i></span><span class="pct">${t.ctx}%</span></div>
    <div class="kv"><span class="k2">This chat</span><span class="v">${esc(t.tokens)} tokens <span class="m">· ${t.limit}% of your 5-hour limit</span></span></div>`}
    <div class="kv"><span class="k2">Machine load</span><span class="bar gray"><i style="width:${L.load}%"></i></span><span class="pct">${L.load}%</span></div>
    <div class="sub2">${esc(L.note)}</div>
  </div>
  ${tabs ? `<div class="grp"><div class="kv" style="min-height:22px"><span class="k2">Under it</span></div>${tabs}</div>` : ""}
  ${t.tasks.length ? `<div class="grp" role="group" aria-label="Tasks">${t.tasks.map(taskHTML).join("")}</div>` : ""}`;
}
export function usageHTML() {
  const cnt = (m, s) => Object.values(items).filter((t) => isChat(t) && LIVE(t) && t.machine === m && t.status === s).length;
  const mrow = (m) => { const w = cnt(m, "working"), q = cnt(m, "waiting"); return `<div class="kv"><span class="k2">${esc(m)}</span><span class="bar gray"><i style="width:${LOAD[m].load}%"></i></span><span class="pct">${LOAD[m].load}%</span></div><div class="sub2">${[w ? w + " working" : "", q ? q + " waiting" : "", !w && !q ? "idle" : ""].filter(Boolean).join(" · ")}${m === HERE ? " · this machine" : ""}</div>`; };
  const lim = (lab, p, cls, when) => `<div class="kv lim" title="Resets ${esc(when)}"><span class="k2">${lab}</span><span class="bar thin${cls}" role="meter" aria-label="${lab} used" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></span><span class="pct">${p}%</span></div>`;
  const prov = (l, cls = l.tone ? " " + l.tone : "") => `<div class="prov">${use(l.icon, 12)}${esc(l.name)}<span class="m">resets ${esc(l.resets5)} · week ${esc(l.resetsWeek.slice(0, 3))}</span></div>${lim("5-hour", l.hour5, cls, l.resets5)}${lim("This week", l.week, cls, l.resetsWeek)}`;
  return `<div class="hd"><b>Usage</b><span>Tightest: ${esc(USAGE.tightest.name)}, resets in ${esc(USAGE.tightest.resets)}</span></div>
  <div class="grp">${USAGE.limits.map((l) => prov(l)).join("")}</div>
  <div class="grp">${MACHINES.map(mrow).join("")}</div>`;
}
export function modelHTML(t) {
  const a = AG[t.agent];
  return `<div class="grp" style="border:0;padding:6px">${a.models.map((m) => `<button class="mi" data-model="${esc(m)}" aria-pressed="${m === t.model}">${use(a.icon, 13)}${esc(m)}${m === t.model ? `<span class="chk">${use("i-check", 13)}</span>` : ""}</button>`).join("")}</div>
  <div class="grp" style="padding:8px 10px 10px"><div class="seg" role="group" aria-label="Effort">${(a.efforts?.[t.model] || ["low", "medium", "high"]).slice(0, 5).map((x) => `<button data-effort="${x}" aria-pressed="${x === t.effort}">${x[0].toUpperCase() + x.slice(1)}</button>`).join("")}</div></div>`;
}
