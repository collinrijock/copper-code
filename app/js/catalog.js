// What the source says exists: the agents and their models, the machines and their load, the usage limits. Filled once, at boot.

export const AG = {}, PICKS = [], MACHINES = [], LOAD = {};
export const USAGE = { tightest: null, limits: [] };
export let HERE = "";

export function setCatalog({ agents, picks, machines, here, usage }) {
  Object.assign(AG, agents);
  PICKS.push(...picks);
  for (const m of machines) { MACHINES.push(m.name); LOAD[m.name] = { load: m.load, note: m.note }; }
  HERE = here;
  Object.assign(USAGE, usage);
}
