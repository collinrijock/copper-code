// The one place that picks the source: T3 Code once you have connected it, else the demo. The helper writes which on the page; README.md here is the shape every source has.
import { isChat, isPage, items, LIVE } from "../store.js";
import { createDemoSource } from "./demo.js";
import { createT3Source } from "./t3.js";

/* what a source can see of a chat on the screen. `about` is the page the chat hangs under, read when asked for */
function look(id) {
  const t = items[id]; if (!isChat(t)) return null;
  const p = items[t.parent];
  return { open: LIVE(t), dir: t.dir, machine: t.machine, ctx: t.ctx, title: t.title, agent: t.agent, model: t.model, effort: t.effort, fixed: !!t.fixed, get about() { return isPage(p) ? p.url : null; } };
}

export const source = document.documentElement.dataset.source === "t3" ? createT3Source({ look }) : createDemoSource({ look });
