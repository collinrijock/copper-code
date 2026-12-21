// What Copper Code keeps on this machine, in ~/.copper-code: your layout, the T3 Code sign-in, and which T3 chat a chat made here became.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const defaultHome = () => process.env.COPPER_CODE_HOME || path.join(os.homedir(), ".copper-code");

export class Home {
  constructor(dir) { this.dir = dir; }
  read(name) {
    const f = path.join(this.dir, name);
    let text; try { text = fs.readFileSync(f, "utf8"); } catch (e) { if (e.code === "ENOENT") return null; throw e; }
    try { return JSON.parse(text); } catch (e) { fs.renameSync(f, `${f}.unreadable-${Date.now()}`); return null; } // never written over: it may still hold your layout
  }
  /* written beside the old file, then swapped in, so a crash leaves one whole file or the other. Only you can read it */
  write(name, data) {
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    const f = path.join(this.dir, name), tmp = `${f}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, typeof data === "string" ? data : JSON.stringify(data), { mode: 0o600 }); fs.renameSync(tmp, f);
  }
  drop(name) { fs.rmSync(path.join(this.dir, name), { force: true }); }
}

/* a T3 Code server running on this machine says where it is in its data folder */
export function findT3() {
  if (process.env.COPPER_CODE_T3) return process.env.COPPER_CODE_T3; // the one you want offered, such as a T3 Code on another machine
  const home = os.homedir(), dirs = [process.env.T3CODE_HOME].filter(Boolean);
  try { dirs.push(...fs.readdirSync(home).filter((n) => /^\.t3(code)?(-[\w-]+)?$/.test(n)).sort().map((n) => path.join(home, n))); } catch (e) {}
  for (const d of dirs) {
    try { const s = JSON.parse(fs.readFileSync(path.join(d, "userdata", "server-runtime.json"), "utf8")); if (s.origin) { if (s.pid) process.kill(s.pid, 0); return new URL(s.origin).origin; } } catch (e) {}
  }
  return "";
}
