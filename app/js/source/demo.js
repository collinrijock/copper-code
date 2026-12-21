// The demo source: built-in sample data and pretend agents. It needs no engine, and every screen check runs against it.
// README.md beside this file is the interface. Nothing here reaches into the screen: `look` is the one thing it is given.
import { host } from "../util.js";
import { agents, here, machines, pausedPage, picks, sample, usage } from "./demo-data.js";
import { web } from "./demo-web.js";

const KEY = "copper-code:demo:" + location.pathname;

/* look(chat) is what a pretend agent can see of the chat it works in: { open, dir, machine, ctx, about }, or null if there is no such chat.
   It only works while the chat is open in the sidebar, as in the prototype. */
export function createDemoSource({ look }) {
  const listeners = { chat: [], ask: [], "ask-resolved": [] };
  const held = [];
  let started = false, gone = false, seed = null, turnSeq = 0;
  const data = () => (seed ||= sample());
  const emit = (type, ev) => { if (started) listeners[type].forEach((fn) => fn(ev)); else held.push([type, ev]); };

  /* what outlives a reload, in this window only: how many asks were raised, and the turns under way */
  let mem = null;
  try { mem = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) {}
  if (!mem) mem = { asks: data().asked, turns: {} };
  const save = () => { if (gone) return; try { sessionStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} };

  const replyTo = (why, c) => (why === "skip" ? "OK. I'll leave that step and carry on with the rest."
    : why === "handback" ? "Thanks, I have the tab again. Carrying on from where you left it."
    : why === "answer" ? "Got it. Carrying on."
    : c.dir ? `On it. I'm working in \`${c.dir}\` on ${c.machine} and will report back here.`
    : c.about ? `Reading \`${host(c.about)}\` now. I'll answer here.`
    : "On it. No repo for this one, so I'll answer here.");

  /* one turn: a reply after 0.9 s, then its steps and result 2.6 s later. A newer turn in the same chat takes over from it */
  function run(chat) {
    const my = (mem.turns[chat].n = ++turnSeq);
    const mine = () => !gone && mem.turns[chat]?.n === my && look(chat)?.open;
    setTimeout(() => {
      if (!mine()) return;
      const turn = mem.turns[chat], c = look(chat);
      if (!turn.said) { emit("chat", { chat, add: [["agent", replyTo(turn.why, c)]] }); turn.said = true; save(); }
      setTimeout(() => {
        if (!mine()) return;
        delete mem.turns[chat]; save();
        const now = look(chat), steps = now.dir ? [`Read 6 files in ${now.dir}`, "Edited 1 file · +12 −3", "Ran the tests · 1 passed"] : c.about ? [`Read ${host(c.about)}`] : ["Searched the web · 3 results"];
        emit("chat", { chat, add: [["steps", 1, steps], ["meta", now.dir ? "Edited 1 file · 1 test passed" : "Answered"]], status: "idle", ctx: Math.min(95, now.ctx + 3) });
      }, 2600);
    }, 900);
  }
  function begin(chat, why) {
    if (!started && mem.turns[chat]) return; // the page is coming back: the turn that was under way carries on as it was
    mem.turns[chat] = { why, said: false }; save();
    if (started) run(chat);
  }
  /* an ask is settled: the agent takes a turn, unless its chat is closed */
  function heard(chat, why) {
    const c = look(chat); if (!c) return;
    if (c.open) begin(chat, why); else emit("chat", { chat, status: "idle" });
  }
  function settle(chat, ask, how, why) { emit("ask-resolved", { chat, ask, how }); heard(chat, why); }

  return {
    name: "demo",

    load: async () => ({ agents, picks, machines, here, usage, spaces: data().spaces, folders: data().folders, items: data().items }),
    listChats: async () => data().chats.map(({ msgs, tasks, asks, ...summary }) => structuredClone(summary)),
    readChat: async (id) => structuredClone(data().chats.find((c) => c.id === id) || null),

    startChat({ id }) { emit("chat", { chat: id, started: "just now", ctx: 0, tokens: "0", limit: 0, branch: "main", changes: "clean" }); },
    send(chat) { if (look(chat)) begin(chat, ""); },
    stop(chat) {
      const turn = mem.turns[chat]; delete mem.turns[chat]; save();
      if (look(chat)) emit("chat", { chat, add: turn?.said === false ? [["meta", "Stopped before it replied"]] : [["meta", "Stopped"]], status: "idle" });
    },
    answerAsk(chat, ask) { settle(chat, ask, "answered", "answer"); },
    skipAsk(chat, ask) { settle(chat, ask, "skipped", "skip"); },
    takeOver() {},
    handBack({ chat, ask }) { if (ask) settle(chat, ask, "handed", "handback"); },

    on(type, fn) { listeners[type].push(fn); },
    start() {
      started = true;
      for (const [type, ev] of held.splice(0)) emit(type, ev);
      Object.keys(mem.turns).forEach(run);
    },

    web,
    reset() { gone = true; try { sessionStorage.removeItem(KEY); } catch (e) {} },

    /* the pretend agents, for window.__agent: raise an ask, or settle one without you */
    agent: {
      ask(o) {
        if (!look(o?.chat)) return null;
        const id = "a" + ++mem.asks; save();
        emit("ask", { ...o, id, page: o.kind === "browser" ? pausedPage : null });
        return id;
      },
      settle(ask, how = "answered") { emit("ask-resolved", { ask, how }); },
    },
  };
}
