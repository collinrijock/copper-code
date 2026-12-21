// The T3 Code source: real chats, through the helper. README.md here is the interface; server/engine.js is the other half.
import { esc, host, use } from "../util.js";

const WINDOW = crypto.randomUUID();
async function api(method, path, data, more = {}) {
  let r;
  try { r = await fetch("/api/" + path, { method, ...(data === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }), ...more }); }
  catch (e) { throw Object.assign(new Error("helper away"), { says: "Copper Code's helper isn't running. Start it again with npm start." }); }
  const d = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(`${method} ${path}: ${r.status}`), { says: d?.says ?? "Something went wrong.", signedOut: !!d?.signedOut, status: r.status });
  return d;
}
const chat = (id, act = "") => `chats/${encodeURIComponent(id)}${act ? "/" + act : ""}`;
/* the engine's facts in the store's words */
const facts = ({ active, created, ...c }) => ({ ...c, ...(active ? { lastActive: active } : {}), ...(created ? { createdAt: created } : {}), fixed: true });

/* web pages, until the app window has real tabs: a page is its address and a way to open it */
export const fullUrl = (u, plain) => (plain ||/^(localhost|127\.0\.0\.1)([:/]|$)/.test(u) ? "http://" : "https://") + u;
const web = {
  visit: () => ({ site: "ext" }),
  search: (q) => ({ url: "www.google.com/search?q=" + encodeURIComponent(q), title: `${q} · Google`, fav: ["G", "#4285f4"], site: "ext", q }),
  html: (p) => `<div class="extpage"><div><b>${esc(p.title)}</b><p>${esc(host(p.url))}</p><a class="btn" href="${esc(fullUrl(p.url, p.plain))}" target="_blank" rel="noopener noreferrer">${use("i-globe", 14)}Open in your browser</a></div></div>`,
};

export function createT3Source({ look }) {
  const on = { chat: [], ask: [], "ask-resolved": [], unsent: [], engine: [], elsewhere: [], arrived: [], left: [] };
  const emit = (type, d) => on[type].forEach((fn) => fn(d));
  const held = []; let started = false, first = null, owned = true;
  const later = (type, d) => (started ? emit(type, d) : held.push([type, d]));
  const oops = (e, more) => { console.warn(e); later("engine", { trouble: e.says || "Something went wrong.", ...more }); };

  const self = {
    name: "t3", engine: "T3 Code", lazy: true, projects: [], url: "",
    async load() {
      first = await api("GET", "start");
      self.projects = first.projects; self.url = first.url;
      return first;
    },
    /* the chats T3 has now, and the questions waiting on you: put into the layout before the first draw */
    now: () => ({ chats: first.chats.map(facts), asks: first.asks }),
    readChat: async (id) => facts(await api("GET", chat(id))),

    startChat() {}, // T3 has the chat from its first message on
    send(id, text) {
      const c = look(id) || {};
      api("POST", chat(id, "send"), { text, about: c.about ? fullUrl(c.about) : "", title: c.title, agent: c.agent, model: c.model, effort: c.effort, dir: c.dir }).catch((e) => { console.warn(e); later("unsent", { chat: id, text, says: e.says }); });
    },
    configure(id) { const c = look(id); if (c?.fixed) api("POST", chat(id, "configure"), { agent: c.agent, model: c.model, effort: c.effort }).catch((e) => oops(e)); },
    stop(id) { api("POST", chat(id, "stop"), {}).catch((e) => oops(e)); },
    answerAsk(id, ask, text) { api("POST", `asks/${encodeURIComponent(ask)}/answer`, { text }, { keepalive: true }).catch((e) => oops(e, { ask })); },
    skipAsk() {}, takeOver() {}, handBack() {}, // browser asks come with the tools for agents, in stage 4

    on(type, fn) { on[type].push(fn); },
    start() {
      started = true; held.splice(0).forEach(([t, d]) => emit(t, d));
      const es = new EventSource("/api/events?window=" + WINDOW);
      const hear = (type, fn) => es.addEventListener(type, (e) => fn(JSON.parse(e.data)));
      hear("chat", ({ fresh, chat: id, ...c }) => { const f = facts(c); if (fresh || !look(id)) emit("arrived", { ...f, id }); emit("chat", { chat: id, ...f }); });
      hear("left", (d) => emit("left", d));
      hear("ask", (d) => emit("ask", d));
      hear("ask-resolved", (d) => emit("ask-resolved", d));
      hear("engine", (d) => emit("engine", d));
      hear("elsewhere", () => { owned = false; es.close(); emit("elsewhere", {}); });
      es.onopen = () => emit("engine", { ok: true });
      es.onerror = () => { if (owned) emit("engine", { ok: false, says: "Copper Code's helper stopped. Start it again with npm start." }); };
      addEventListener("pagehide", () => es.close());
    },
    web,
    /* the helper keeps the layout. Messages and the rest of a chat are T3's: only where it sits is yours */
    keep: {
      load: () => api("GET", "state"),
      save: async (d) => { if (owned) await api("PUT", "state?window=" + WINDOW, d).catch((e) => { if (e.status !== 409) throw e; }); },
      clear: () => api("DELETE", "state"),
    },
    trim: (items) => Object.fromEntries(Object.entries(items).map(([id, { msgs, tasks, loaded, synced, ...it }]) => [id, it])),
  };
  return self;
}
export const connect = (url) => api("POST", "connect", { url });
export const disconnect = () => api("POST", "disconnect", {});
export const copperTabs = (take) => api(take ? "POST" : "GET", "copper", take ? {} : undefined);
export const whereT3 = () => api("GET", "connect");
