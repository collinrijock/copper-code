// npm run app:build: the app for this computer, in dist/. Nothing from node_modules goes in: the app needs only Electron. On a Mac, SIGN names a signing identity; without one it is signed for this Mac only.
import { packager } from "@electron/packager";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), MAC = process.platform === "darwin", at = (...p) => path.join(root, ...p);
const run = (c, ...a) => execFileSync(c, a, { stdio: ["ignore", "ignore", "inherit"] });
/* an app that can't start is never built: every file must parse, and the helper must answer */
for (const d of ["server", "shell", "app/js", "app/js/source"]) for (const f of fs.readdirSync(at(d))) if (/\.(js|cjs)$/.test(f)) run(process.execPath, "--check", at(d, f));
{ const { server, url } = await (await import("../server/index.js")).start({ port: 0, home: fs.mkdtempSync(path.join(os.tmpdir(), "cc-try-")) }); const r = await fetch(url + "/api/health"); if (!r.ok) throw new Error("The helper doesn't answer."); server.close(); server.closeAllConnections(); }
let icon;
if (MAC) {
  const set = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cc-")), "icon.iconset"); fs.mkdirSync(set); icon = path.join(path.dirname(set), "icon.icns");
  for (const s of [16, 32, 128, 256, 512]) { run("sips", "-z", s, s, at("shell/icon.png"), "--out", path.join(set, `icon_${s}x${s}.png`)); run("sips", "-z", s * 2, s * 2, at("shell/icon.png"), "--out", path.join(set, `icon_${s}x${s}@2x.png`)); }
  run("iconutil", "-c", "icns", set, "-o", icon);
}
const why = "A web page you opened, or dictating a reply, can ask to use it.";
const [out] = await packager({
  dir: root, out: at("dist"), overwrite: true, name: "Copper Code", appBundleId: "com.collinrijock.copper-code", appCategoryType: "public.app-category.developer-tools", icon, asar: true, prune: false,
  ignore: [/^\/(node_modules|test|design|docs|dist|\.git)(\/|$)/, /^\/shell\/(build\.js|icon\.svg)$/, /\.log$/],
  extendInfo: { NSMicrophoneUsageDescription: why, NSCameraUsageDescription: why, NSLocationUsageDescription: why }, darwinDarkModeSupport: true,
});
if (MAC) { const app = path.join(out, "Copper Code.app"); run("codesign", "--force", "--deep", "-s", process.env.SIGN || "-", app); run("codesign", "--verify", "--deep", app); console.log(app); } else console.log(out);
