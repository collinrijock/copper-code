// What the source says exists: the agents and their models, the machines and their load, the usage limits. Filled once, at boot.

/* a chat may name an agent or a machine the source no longer lists: it still has a name */
const known = (make) => new Proxy({}, { get: (o, k) => (k in o || typeof k !== "string" ? o[k] : make(k)) });
export const AG = known((k) => ({ name: k, short: k, ver: "", icon: "i-opencode", models: [] })), PICKS = [], MACHINES = [], LOAD = known(() => ({ load: 0, note: "" }));
export const USAGE = { tightest: null, limits: [] };
export let HERE = "";

export function setCatalog({ agents, picks, machines, here, usage }) {
  Object.assign(AG, agents);
  PICKS.push(...picks);
  for (const m of machines) { MACHINES.push(m.name); LOAD[m.name] = { load: m.load, note: m.note }; }
  HERE = here;
  Object.assign(USAGE, usage);
}
