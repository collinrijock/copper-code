// Copper's sidebar, read from the files it keeps on this Mac: its Spaces, favourites, saved tabs in their folders, and Today. Only read, never written.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const FOLDER = path.join(os.homedir(), "Library", "Application Support", "Copper");
const read = (dir, name) => { try { return JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")); } catch (e) { return null; } };
/* the wash nearest to one of Copper's hues, around the wheel */
const WASH = [["cc", 0.07], ["st", 0.36], ["sk", 0.56], ["hb", 0.68], ["rs", 0.95]];
const wash = (h) => (h == null ? "cc" : WASH.map(([k, x]) => [k, Math.min(Math.abs(x - h), 1 - Math.abs(x - h))]).sort((a, b) => a[1] - b[1])[0][0]);
const color = (h) => (h == null ? "#8a7f78" : `hsl(${Math.round(h * 360)} 48% 48%)`);
const lead = /^\p{Extended_Pictographic}(?:\u200d\p{Extended_Pictographic}|\ufe0f)*/u;

export function readCopper(dir = process.env.COPPER_HOME || FOLDER) {
  const s = read(dir, "session.json"); if (!s || !Array.isArray(s.tabs)) return null;
  const groups = new Map((read(dir, "groups.json")?.groups || []).map((g) => [g.id, g]));
  const page = (e) => { try { const u = new URL(e.url); return /^https?:$/.test(u.protocol) ? { url: e.url.replace(/^https?:\/\//, "").replace(/\/$/, ""), plain: u.protocol === "http:", title: e.title || u.host, seen: e.seen ? e.seen * 1000 : 0 } : null; } catch (x) { return null; } };
  const spaces = (s.spaces?.length ? s.spaces : [{ id: null, name: "Copper" }]).map((x) => {
    const own = x.icon && !x.icon.startsWith("sf:") ? x.icon : "", at = lead.exec(x.name || "")?.[0] || "";
    return { id: x.id, name: (x.name || "").slice(at.length).trim() || "Space", emoji: own || at || "🟠", wash: wash(x.hue), saved: [], today: [] };
  });
  const home = (id) => spaces.find((x) => x.id === id) || spaces[0];
  for (const e of s.tabs) {
    const p = !e.pin && page(e); if (!p) continue;
    const g = groups.get(e.group), to = home(e.space);
    if (e.saved === false) to.today.push(p); else to.saved.push({ ...p, folder: g ? g.name.split(" › ") : [], color: color(g?.hue) });
  }
  const favourites = (s.pins || s.tabs.filter((e) => e.pin)).map(page).filter(Boolean);
  const here = home(s.space); spaces.sort((a, b) => (b === here) - (a === here)); // the Space you are in comes first
  const count = favourites.length + spaces.reduce((n, x) => n + x.saved.length + x.today.length, 0);
  return count ? { favourites, spaces, count } : null;
}
