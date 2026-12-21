// The one place that picks the source. Stage 1 has only the demo; README.md here is the shape every source has.
import { isChat, isPage, items, LIVE } from "../store.js";
import { createDemoSource } from "./demo.js";

/* what a pretend agent can see of the chat it works in. `about` is the page the chat hangs under, read when asked for */
function look(id) {
  const t = items[id]; if (!isChat(t)) return null;
  const p = items[t.parent];
  return { open: LIVE(t), dir: t.dir, machine: t.machine, ctx: t.ctx, get about() { return isPage(p) ? p.url : null; } };
}

export const source = createDemoSource({ look });
