// T3 Code as the engine: its chats in the shapes the screen uses (app/js/source/README.md), what changed since last time, and your messages, answers and stops going back.
import crypto from "node:crypto";
import { Mcp, Says } from "./mcp.js";

const BUSY = ["running", "preparing", "queued", "starting", "waiting"], DONE = ["completed", "failed", "cancelled", "interrupted", "rolled_back", "skipped"];
const ICON = { claudeAgent: "i-claude", codex: "i-codex" };
const one = (s, n = 140) => { s = String(s || "").trim().split("\n")[0]; return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const base = (p) => String(p || "").split("/").filter(Boolean).pop() || "";
const effortOf = (options = []) => options.find((o) => /effort/i.test(o.id));

/* one line for a step the agent took, starting with its verb */
function stepLine(i, root) {
  const cut = (s) => (root ? String(s || "").replaceAll(root + "/", "").replaceAll(root, ".") : String(s || "")), text = cut(i.text);
  if (i.type === "command_execution") return "Ran " + one(text.replace(/^\$ /, ""));
  if (i.type === "file_change") { const files = [...new Set([...text.matchAll(/^(?:\+\+\+|---) (?:[ab]\/)?(\S+)/gm)].map((m) => m[1]).filter((f) => f !== "/dev/null"))]; const names = [...new Set((files.length ? files : [one(text)]).map(base))].filter(Boolean); return `Edited ${names.slice(0, 3).join(", ") || "files"}${names.length > 3 ? ` and ${names.length - 3} more` : ""}`; }
  return one(cut(i.title) || i.type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));
}
const parse = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const said = (v) => (Array.isArray(v) ? v.join(", ") : String(v ?? ""));

/* a chat started about a page tells the agent which one, in a last line the screen leaves out: the page is right there above it */
const ABOUT = /\n\n\(About this page: \S+\)$/;
/* a T3 timeline as the screen's messages. Each turn reads in three parts: what you said, one line that holds all the work, and the answer. What the agent said along the way is part of the work */
export function toMessages(items, { more = false, root = "" } = {}) {
  const out = more ? [["meta", "Earlier messages are in T3 Code"]] : [];
  let steps = [], note = "", noteAt = 0, from = 0, to = 0, last = 0, tasks = [], echo = null;
  const flush = () => { if (steps.length) out.push(["steps", Math.max(1, Math.round((to - from) / 60000)), steps]); steps = []; };
  const answer = () => { flush(); if (note) out.push(["agent", note]); note = ""; };
  for (const i of items) {
    const at = Date.parse(i.updatedAt) || last;
    if (i.type === "user_message") { answer(); const said = (i.text || "").trim().replace(ABOUT, ""); if (said && said !== echo) out.push(["you", said]); echo = null; }
    else if (i.type === "assistant_message") { if (i.text?.trim()) { if (note) { if (!steps.length) from = last || at; steps.splice(noteAt, 0, "Said " + one(note, 280)); } note = i.text.trim(); noteAt = steps.length; to = at; } }
    else if (i.type === "user_input_request") {
      const d = parse(i.text); answer();
      if (i.status === "completed" && d?.answers) for (const q of d.questions || []) { const a = said(d.answers[q.id]); if (a) { out.push(["you", a, "qa", "", q.question]); echo = `${q.question}\n${a}`; } }
    }
    else if (i.type === "todo_list") tasks = String(i.text || "").split("\n").map((l) => /^\[(\w+)\]\s*(.*)$/.exec(l)).filter(Boolean).map((m) => [m[1] === "completed" ? 1 : 0, m[2]]);
    else if (i.type === "run_interrupt_result") { answer(); out.push(["meta", "Stopped"]); }
    else if (["reasoning", "checkpoint", "run_interrupt_request", "approval_request", "context_window", "usage"].includes(i.type)) { /* not something to read */ }
    else if (i.type === "command_execution" && i.title === "Workspace ready") { /* T3's own set-up */ }
    else if (/error|failure/.test(i.type)) { answer(); out.push(["agent", `**${one(i.title || "Something went wrong")}**\n\n${one(i.text, 600)}`]); }
    else { if (!steps.length) from = last || at; to = at; steps.push(stepLine(i, root)); }
    last = at;
  }
  answer();
  return { msgs: out, tasks };
}

/* the pages an agent put in a browser tab, newest last. Pages it only fetched to read are not tabs */
export function openedPages(items) {
  const out = new Map();
  for (const i of items) {
    const x = i.text || "", u = i.type === "dynamic_tool" && /"toolName":"[^"]*(preview_open|preview_navigate|browser_navigate|browser_tabs|open_url)"/.test(x) ? /"url":"(https?:\/\/[^"\\\s]+)"/.exec(x)?.[1]
      : i.type === "command_execution" ? /(?:^|[\s;&|])copper (?:open|go) (?:--focus )?["']?(https?:\/\/[^\s"']+)/.exec(x)?.[1] : null;
    if (!u) continue;
    const url = u.replace(/^https?:\/\//, "").replace(/\/$/, ""); out.delete(url); out.set(url, { url, plain: u.startsWith("http:") });
  }
  return [...out.values()].slice(-6);
}

export class Engine {
  constructor({ conn, links = {}, saveLinks = () => {}, emit }) {
    this.mcp = new Mcp(conn); this.url = conn.url; this.links = links; this.saveLinks = saveLinks; this.emit = emit;
    this.threads = new Map(); this.reads = new Map(); this.asks = new Map(); this.projects = []; this.models = {}; this.label = "";
    this.timer = 0; this.running = false; this.tick = 0; this.away = null; this.tries = 0;
  }
  screenId(tid) { return this.back?.[tid] || tid; }
  threadId(id) { return this.links[id] || id; }
  link(id, tid) { this.links[id] = tid; this.index(); this.saveLinks(this.links); }
  index() { this.back = Object.fromEntries(Object.entries(this.links).map(([a, b]) => [b, a])); }

  summary(t) {
    const pj = this.projects.find((p) => p.id === t.projectId), m = this.models[t.providerInstanceId]?.find((x) => x.id === t.model);
    const asking = [...this.asks.values()].some((a) => a.thread === t.threadId);
    return {
      id: this.screenId(t.threadId), title: t.title, agent: t.providerInstanceId, model: m?.label || t.model, effort: "", machine: this.label, dir: pj?.workspaceRoot || "", project: pj?.title || "",
      status: t.waitingForInput && !asking ? "waiting" : t.status === "failed" ? "failed" : BUSY.includes(t.status) ? "working" : "idle",
      active: Date.parse(t.updatedAt) || 0, created: Date.parse(t.createdAt) || 0, pinned: !!t.pinned, link: t.link || "",
      ...(t.relationshipToParent === "fork" && t.parentThreadId ? { parentChat: this.screenId(t.parentThreadId) } : {}),
      pages: [...(t.pullRequests || []).map((p) => p.url), t.linkedPullRequest?.url].filter((u, i, l) => /^https:\/\//.test(u || "") && l.indexOf(u) === i).map((u) => ({ url: u.replace(/^https:\/\//, "") })),
      ...(t.branch !== undefined ? { branch: t.branch || "" } : {}),
    };
  }
  async list() {
    const out = []; let cursor = 0;
    for (let page = 0; cursor !== null && page < 10; page++) { const r = await this.mcp.call("t3_thread_list", { allProjects: true, settled: false, limit: 100, cursor }); out.push(...r.threads); cursor = r.nextCursor; }
    return out.filter((t) => t.relationshipToParent !== "subagent" && !t.delegatedFrom && !t.snoozed);
  }
  /* everything the screen needs before it draws */
  async start() {
    this.index();
    const all = async () => { const out = []; let cursor = 0; while (cursor !== null) { const r = await this.mcp.call("t3_project_list", { cursor, limit: 100 }); out.push(...r.projects); cursor = r.nextCursor; } return out; };
    const [caps, projects, env, threads] = await Promise.all([this.mcp.call("orchestrator_capabilities"), all(), this.mcp.call("t3_environment_read").catch(() => ({})), this.list()]);
    this.projects = projects.filter((p) => !p.archivedAt && !p.deletedAt); this.label = env.label || new URL(this.url).host;
    this.models = Object.fromEntries(caps.providers.map((p) => [p.providerInstanceId, p.models.map((m) => ({ id: m.id, label: (m.label || m.id).replace(/^Claude (?=\w+ \d)/, ""), effort: effortOf(m.options) }))]));
    for (const t of threads) this.threads.set(t.threadId, t);
    await this.questions(threads);
    const ready = caps.providers.filter((p) => p.models.length && !p.constraints?.length), pc = env.machine || {}, mem = pc.memoryTotalGb ? pc.memoryTotalGb - pc.memoryAvailableGb : 0;
    return {
      agents: Object.fromEntries(caps.providers.map((p) => [p.providerInstanceId, { name: p.displayName, short: p.displayName.replace(/ Code$/, ""), ver: "", icon: ICON[p.driverKind] || "i-opencode", models: this.models[p.providerInstanceId].map((m) => m.label), efforts: Object.fromEntries(this.models[p.providerInstanceId].filter((m) => m.effort).map((m) => [m.label, m.effort.values.filter((v) => typeof v === "string")])) }])),
      picks: ready.slice(0, 4).map((p) => { const m = this.models[p.providerInstanceId][0]; return { agent: p.providerInstanceId, model: m.label, effort: m.effort?.default || "" }; }),
      machines: [{ name: this.label, load: Math.round(pc.cpuUsedPercent || 0), note: pc.memoryTotalGb ? `CPU ${Math.round(pc.cpuUsedPercent)}% · memory ${mem.toFixed(1)} of ${Math.round(pc.memoryTotalGb)} GB · ${Math.round(pc.diskFreeGb)} GB free` : "" }],
      here: this.label, usage: { tightest: null, limits: [] },
      projects: this.projects.filter((p) => p.title !== "No project").map((p) => ({ dir: p.workspaceRoot, name: p.title, at: threads.find((t) => t.projectId === p.id)?.updatedAt || p.updatedAt })).sort((a, b) => (a.at < b.at ? 1 : -1)), url: this.url,
      chats: threads.map((t) => this.summary(t)), asks: [...this.asks.values()].map((a) => a.ask),
    };
  }

  /* a chat's timeline is read once in full, then only from its first unfinished item on */
  async pull(tid) {
    const c = this.reads.get(tid) || { items: new Map(), more: false };
    const open = [...c.items.values()].filter((i) => !DONE.includes(i.status)).map((i) => i.position), top = c.items.size ? Math.max(...c.items.keys()) : -1;
    let after = c.items.size ? (open.length ? Math.min(...open) - 1 : top) : null, thread = null;
    for (;;) {
      const r = await this.mcp.call("t3_thread_read", { threadId: tid, view: "activity", limit: 100, maxCharsPerItem: 4000, runLimit: 1, ...(after === null ? {} : { afterPosition: after }) });
      thread = r.thread; if (after === null) c.more = r.earlierPosition != null;
      for (const i of r.items) {
        /* what was said is shown whole; the steps are one line each */
        let next = i.nextTextOffset;
        if (/_message$|input_request$/.test(i.type)) while (next != null) { const x = (await this.mcp.call("t3_thread_read", { threadId: tid, itemId: i.itemId, textOffset: next, maxCharsPerItem: 20000 })).items[0]; if (!x?.text) break; i.text += x.text; next = x.nextTextOffset; }
        c.items.set(i.position, i);
      }
      if (after === null || !r.hasMore || r.nextPosition == null || r.nextPosition <= after) break;
      after = r.nextPosition;
    }
    this.reads.set(tid, c);
    const known = this.threads.get(tid), t = { ...known, ...thread, waitingForInput: known?.waitingForInput ?? thread.pendingRequestCount > 0 };
    const { msgs, tasks } = toMessages([...c.items.values()].sort((a, b) => a.position - b.position), { more: c.more, root: thread.worktreePath || this.projects.find((p) => p.id === t.projectId)?.workspaceRoot }), s = this.summary(t);
    if (s.status === "waiting") msgs.push(["agent", `**${t.providerInstanceId ? "This chat" : "It"} is waiting for a permission.** ${t.link ? `[Answer it in T3 Code](${t.link})` : "Answer it in T3 Code."}`]);
    return { ...s, pages: [...s.pages, ...openedPages([...c.items.values()].sort((a, b) => a.position - b.position))], msgs, tasks };
  }
  async read(id) {
    const tid = this.threadId(id), c = await this.pull(tid); this.reads.get(tid).sent = JSON.stringify(c);
    return c;
  }
  /* finds what is newly asked and what no longer is; returns how to say so, for after the screen has the chats they belong to */
  async questions(threads) {
    const live = new Set(), say = [];
    await Promise.all(threads.filter((t) => t.waitingForInput).map(async (t) => {
      const { requestIds = [] } = await this.mcp.call("t3_pending_request", { action: "list", threadId: t.threadId });
      for (const r of requestIds) {
        live.add(r); if ([...this.asks.values()].some((a) => a.request === r) || this.answering?.has(r)) continue;
        const q = await this.mcp.call("t3_pending_request", { action: "read", threadId: t.threadId, requestId: r }).catch(() => null); if (!q?.questions?.length) continue;
        const group = { answers: {}, need: q.questions.map((x) => x.id) };
        q.questions.forEach((x, n) => {
          const id = "q" + crypto.createHash("sha256").update(`${r}\n${x.id}\n${this.tries}`).digest("hex").slice(0, 14);
          const ask = { id, chat: this.screenId(t.threadId), kind: "question", text: x.question + (x.multiSelect ? " You can pick more than one: type them with commas." : ""), options: (x.options || []).map((o) => o.label), notes: (x.options || []).map((o) => (o.description === o.label ? "" : o.description || "")), confirm: false };
          this.asks.set(id, { ask, thread: t.threadId, request: r, q: x, group });
          say.push(["ask", ask]);
        });
      }
    }));
    for (const [id, a] of this.asks) if (!live.has(a.request) && !this.answering?.has(a.request)) { this.asks.delete(id); say.push(["ask-resolved", { chat: this.screenId(a.thread), ask: id, how: "answered" }]); }
    return say;
  }

  /* one look at T3: the list, open questions, and the chats the screen has read */
  async look() {
    const threads = await this.list(), was = this.threads, now = new Map(threads.map((t) => [t.threadId, t]));
    const say = await this.questions(threads);
    this.threads = now;
    for (const t of threads) {
      const old = was.get(t.threadId), s = this.summary(t), sig = JSON.stringify(s);
      if (!old) this.emit("chat", { chat: s.id, fresh: true, ...s });
      else if (sig !== this.sigs.get(t.threadId)) this.emit("chat", { chat: s.id, ...s });
      this.sigs.set(t.threadId, sig);
    }
    for (const [type, d] of say) this.emit(type, d);
    /* a chat that left the list was settled or archived in T3: it is idle here, and goes to the Library */
    for (const [tid, t] of was) if (!now.has(tid)) { this.emit("chat", { chat: this.screenId(tid), status: "idle" }); this.emit("left", { chat: this.screenId(tid) }); }
    await Promise.all([...this.reads].map(async ([tid, c]) => {
      const t = now.get(tid); if (!t) return;
      const mark = `${t.updatedAt} ${t.status} ${t.itemCount} ${t.waitingForInput}`; if (mark === c.mark && !BUSY.includes(t.status)) return;
      const chat = await this.pull(tid), sent = JSON.stringify(chat); c.mark = mark;
      if (sent !== c.sent) { c.sent = sent; this.emit("chat", { chat: chat.id, ...chat }); }
    }));
  }
  sigs = new Map();
  #loop = async () => {
    if (!this.running) return;
    try { await this.look(); if (this.away) { this.away = null; this.emit("engine", { ok: true }); } }
    catch (e) { const says = e.says || "T3 Code stopped answering."; if (this.away !== says) { this.away = says; this.emit("engine", { ok: false, says, signedOut: !!e.signedOut }); } if (!e.says) console.error(e); }
    const busy = [...this.reads.keys()].some((t) => BUSY.includes(this.threads.get(t)?.status));
    if (this.running) this.timer = setTimeout(this.#loop, this.away ? 4000 : busy ? 900 : 2500);
  };
  run() { if (this.running) return; this.running = true; this.#loop(); }
  rest() { this.running = false; clearTimeout(this.timer); }
  soon() { if (this.running) { clearTimeout(this.timer); this.timer = setTimeout(this.#loop, 150); } }

  /* the screen makes a chat first; T3 has it from its first message on */
  pick({ agent, model, effort }) {
    const list = this.models[agent] || [], m = list.find((x) => x.label === model || x.id === model); if (!agent || !m) return {};
    return { modelSelection: { instanceId: agent, model: m.id, ...(effort && m.effort?.values.includes(effort) ? { options: [{ id: m.effort.id, value: effort }] } : {}) } };
  }
  async send(id, { text, about, title, agent, model, effort, dir }) {
    const tid = this.links[id] || (/^n\d+$/.test(id) ? null : id); // "n12" is a chat the screen made, which T3 has not heard of yet
    if (tid) { await this.mcp.call("t3_thread_send", { threadId: tid, message: text }); this.soon(); return { id }; }
    const p = this.projects.find((x) => x.workspaceRoot === dir); if (dir && !p) throw new Says(`T3 Code has no project at ${dir}. Add it there first.`);
    const r = await this.mcp.call("t3_thread_launch", { ...(p ? { projectId: p.id } : { scratch: true }), title: title.slice(0, 80), generateTitle: true, message: text + (about ? `\n\n(About this page: ${about})` : ""), ...this.pick({ agent, model, effort }) });
    this.link(id, r.threadId); this.reads.set(r.threadId, { items: new Map(), more: false }); this.soon();
    return { id };
  }
  async configure(id, want) {
    const tid = this.links[id] || (/^n\d+$/.test(id) ? null : id), p = this.pick(want); if (!tid || !p.modelSelection) return;
    await this.mcp.call("t3_thread_configure", { threadId: tid, ...p }); this.soon();
  }
  async stop(id) { await this.mcp.call("t3_thread_interrupt", { threadId: this.threadId(id) }); this.soon(); }
  /* your words as the answer: one of the choices when they match it, else as you typed them. A request with several questions goes back once all are answered */
  async answer(askId, text) {
    const a = this.asks.get(askId); if (!a) throw new Says("That question was already answered.");
    const opt = (w) => { const o = (a.q.options || []).find((x) => x.label.toLowerCase() === w.trim().toLowerCase()); return o ? o.value ?? o.label : null; };
    const many = a.q.multiSelect ? text.split(",").map((w) => opt(w) ?? w.trim()).filter(Boolean) : null;
    a.group.answers[a.q.id] = many || opt(text) || text;
    this.asks.delete(askId);
    if (a.group.need.some((q) => !(q in a.group.answers))) return;
    (this.answering ||= new Set()).add(a.request);
    try { await this.mcp.call("t3_pending_request", { action: "respond", threadId: a.thread, requestId: a.request, answers: a.group.answers }); setTimeout(() => this.answering.delete(a.request), 15000).unref?.(); }
    catch (e) { this.answering.delete(a.request); this.tries++; throw e; } // it is asked again, as a new ask, at the next look
    finally { this.soon(); }
  }
}
