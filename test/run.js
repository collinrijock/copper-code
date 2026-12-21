// npm test: the helper's unit tests, the 59 contract checks and the seam checks. npm run test:full adds the two probes (the asks one in both auto-send modes) and the repros.
// One helper on a free port serves every suite. Exits non-zero if any suite fails.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { start } from "../server/index.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const full = process.argv.includes("--full");
const suites = [
  ["unit", ["--test", "--test-reporter=dot", "server.test.js"]],
  ["contract", ["contract.js"]],
  ["seam", ["seam.js"]],
  ...(full ? [
    ["probe-v2", ["probe-v2.js"]],
    ["probe-asks never", ["probe-asks.js"], { AUTOSEND: "never" }],
    ["probe-asks 3s", ["probe-asks.js"], { AUTOSEND: "3s" }],
    ["repro", ["repro.js"]],
  ] : []),
];

const { server, url } = await start({ port: 0 });
const run = (args, env) => new Promise((resolve) => {
  spawn(process.execPath, args, { cwd: here, stdio: "inherit", env: { ...process.env, ...env, APP_URL: url + "/" } }).on("close", resolve);
});

const failed = [];
for (const [name, args, env] of suites) {
  console.log(`\n── ${name} ──`);
  if (await run(args, env)) failed.push(name);
}
server.close();
console.log(failed.length ? `\nFAILED: ${failed.join(", ")}` : `\nAll ${suites.length} suites passed`);
process.exit(failed.length ? 1 : 0);
