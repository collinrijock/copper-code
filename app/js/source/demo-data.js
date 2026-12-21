// All the sample data: what the pretend engine knows (agents, machines, usage) and what the sidebar starts with (Spaces, folders, tabs, chats).
import { ago, DAYS, HRS, MINS } from "../clock.js";

export const agents = {
  claude: { name: "Claude Code", short: "Claude", ver: "2.1.348", icon: "i-claude", models: ["Opus 5.5", "Sonnet 5", "Haiku 5"] },
  codex: { name: "Codex", short: "Codex", ver: "0.98.2", icon: "i-codex", models: ["GPT-6.3 Astra", "GPT-6.3 mini"] },
  opencode: { name: "OpenCode", short: "OpenCode", ver: "1.4.12", icon: "i-opencode", models: ["Gemini 4 Neon", "Kimi K3"] },
};
export const picks = [
  { agent: "claude", model: "Opus 5.5", effort: "high" },
  { agent: "codex", model: "GPT-6.3 Astra", effort: "high" },
  { agent: "opencode", model: "Gemini 4 Neon", effort: "medium" },
];
export const here = "Personal VM";
export const machines = [
  { name: "Personal VM", load: 54, note: "CPU 54% · memory 9.1 of 16 GB · disk 71%" },
  { name: "mini", load: 12, note: "CPU 12% · memory 6.2 of 24 GB · disk 38%" },
  { name: "mbx2", load: 8, note: "CPU 8% · memory 11 of 36 GB · disk 52%" },
];
export const usage = {
  tightest: { pct: 62, name: "Claude 5-hour", resets: "1h 48m" },
  limits: [
    { icon: "i-claude", name: "Claude Max", tone: "", hour5: 62, week: 41, resets5: "3:10 AM", resetsWeek: "Monday" },
    { icon: "i-codex", name: "ChatGPT Pro", tone: "blue", hour5: 18, week: 55, resets5: "4:40 AM", resetsWeek: "Thursday" },
    { icon: "i-opencode", name: "Gemini Ultra", tone: "green", hour5: 7, week: 22, resets5: "5:05 AM", resetsWeek: "Saturday" },
  ],
};
/* where a browser ask says the agent is, when it names no tab the sidebar has */
export const pausedPage = { title: "Paused page", url: "paused.example/sign-in", site: "gen", fav: ["P", "#7a6a5e"] };

/* where an item sits is the sidebar's business; the rest of a chat is the engine's */
const PLACE = ["section", "space", "folder", "parent", "proj", "lastActive", "settledAt"];

export function sample() {
  const spaces = [
    { id: "cc", name: "Copper Code", emoji: "🟠", def: "f-cc", cur: "t1" },
    { id: "hb", name: "Hullabaloo", emoji: "🎲", def: "f-hb", cur: "h2" },
    { id: "st", name: "Site", emoji: "🌿", def: null, cur: null },
  ];
  const folders = [], items = [], chats = [];
  let ord = 0, asked = 0;
  const F = (id, o) => folders.push({ id, parent: null, open: true, repo: "", machine: here, ord: ord++, ...o });
  const P = (id, o) => items.push({ id, kind: "page", ord: ord++, ...o });
  const C = (id, o) => {
    const f = folders.find((x) => x.id === o.proj);
    const item = { id, kind: "chat", ord: ord++ };
    const chat = { id, msgs: [], tasks: [], status: "idle", machine: f ? f.machine : here, effort: "high", ctx: 12, tokens: "84K", limit: 1, started: "2h ago", branch: "main", changes: "clean", dir: f ? f.repo : "", asks: [] };
    for (const [k, v] of Object.entries(o)) (PLACE.includes(k) ? item : chat)[k] = v;
    items.push(item); chats.push(chat);
  };
  const ask = ({ chat, ...o }) => chats.find((c) => c.id === chat).asks.push({ id: "a" + ++asked, ...o });

  // Favourites: shared by every Space
  P("pgh", { section: "fav", title: "GitHub", url: "github.com/notifications", site: "ghn", fav: ["i-gh"] });
  P("px", { section: "fav", title: "X", url: "x.com/home", site: "x", fav: ["i-x"] });
  C("tm", { section: "fav", title: "Morning report", agent: "claude", model: "Opus 5.5", status: "waiting", dir: "~/agent-memory", ctx: 31, tokens: "520K", limit: 4, started: "7:02 AM",
    msgs: [["steps", 2, ["Read ~/agent-memory/MEMORY.md", "Checked 9 chats on 3 machines", "Read the results of 2 finished chats", "Read the usage limits · Claude 5-hour at 62%"]], ["agent", "Good morning. Two chats finished overnight and one is waiting on you: the WebKit restore patch on mbx2."]] });
  ask({ chat: "tm", text: "Want me to queue the README screenshot for after the dev build passes?", options: ["Yes, queue it", "No, I'll do it myself"] });
  C("te", { section: "fav", title: "Nightly evals", agent: "codex", model: "GPT-6.3 Astra", status: "working", machine: "mini", dir: "~/src/evals", branch: "nightly", ctx: 52, tokens: "3.4M", limit: 9, started: "1:00 AM",
    tasks: [[1, "Sidebar suite"], [0, "Palette suite"], [0, "Restore suite"]],
    msgs: [["steps", 38, ["Ran git pull origin main · 14 commits", "Ran pnpm install · up to date", "Ran pnpm eval sidebar · 88 of 88 passed", "Read evals/palette/cases.json", "Ran pnpm eval palette · running"]], ["agent", "Running the nightly suites against main. Sidebar passed 88 of 88; the palette suite is running."]] });
  // Copper Code Space: Pinned project folders
  const cc = { section: "pinned", space: "cc" };
  F("f-cc", { space: "cc", name: "copper-code", color: "#c26a3a", repo: "~/src/copper-code", machine: here });
  C("t1", { ...cc, folder: "f-cc", proj: "f-cc", title: "Tabs under their chats", agent: "claude", model: "Opus 5.5", status: "working", changes: "2 files changed", ctx: 38, tokens: "1.2M", limit: 8, started: "41m ago", lastActive: ago(2 * MINS),
    tasks: [[1, "Items under each chat row"], [1, "Browser test for SidebarItemTree"], [0, "Screenshot for the README"]],
    msgs: [["you", "Show each chat's browser tabs right under it in the sidebar, like Copper."],
      ["steps", 6, ["Read apps/desktop/src/sidebar/SidebarTree.tsx", "Read apps/desktop/src/sidebar/SidebarItem.tsx", "Searched “threadTabs” · 6 matches in 3 files", "Read packages/t3/src/thread.ts", "Edited SidebarTree.tsx · +48 −12", "Edited SidebarItem.tsx · +21 −3", "Ran pnpm test sidebar · 1 failed, 13 passed", "Read SidebarItemTree.test.tsx", "Edited SidebarTree.tsx · +4 −1", "Ran pnpm test sidebar · 14 passed", "Ran pnpm lint · clean", "Opened github.com/collinrijock/copper-code", "Ran pnpm dev · ready on port 5733", "Opened localhost:5733"]],
      ["agent", "Each chat now lists the tabs it opened under its row. Clicking one opens the chat with that tab beside it, and closing the chat closes what's under it."], ["meta", "Edited 2 files · 1 test passed"], ["agent", "I'm checking it in the dev build on <code>localhost:5733</code> now, then I'll take the README screenshot."]] });
  P("p1", { ...cc, parent: "t1", title: "collinrijock/copper-code", url: "github.com/collinrijock/copper-code", site: "gh", fav: ["i-gh"] });
  P("p2", { ...cc, parent: "t1", title: "localhost:5733", url: "localhost:5733", site: "dev", fav: ["C", "#b0582a"], driving: true });
  C("t2", { ...cc, folder: "f-cc", proj: "f-cc", title: "⌘K searches open tabs", agent: "claude", model: "Opus 5.5", branch: "cmdk-tabs", changes: "merged", ctx: 21, tokens: "410K", limit: 3, started: "yesterday",
    tasks: [[1, "Index chat and tab titles"], [1, "Rank waiting chats first"]],
    msgs: [["you", "Make ⌘K find open tabs and chats, not just history."], ["steps", 9, ["Read apps/web/src/palette/search.ts", "Searched “history.search” · 4 matches", "Edited palette/search.ts · +62 −18", "Edited palette/rank.ts · +14 −2", "Ran pnpm test palette · 22 passed", "Opened pull request #212", "Ran gh pr merge 212 --squash"]], ["agent", "Done. ⌘K now searches chat titles, tab titles and URLs across every Space."], ["meta", "Merged #212 · 4 files"]] });
  C("t2b", { ...cc, parent: "t2", proj: "f-cc", title: "Rank chats that need you first", agent: "claude", model: "Haiku 5", effort: "low", branch: "cmdk-tabs", ctx: 6, tokens: "38K", started: "yesterday",
    msgs: [["you", "Follow-up: rank chats that need you above everything else in ⌘K."], ["steps", 2, ["Read palette/rank.ts", "Edited palette/rank.ts · +6 −1", "Ran pnpm test palette · 6 passed"]], ["agent", "Done on the same branch. Waiting chats get a small score bump, so they always sort first."], ["meta", "Edited 1 file · 6 tests passed"]] });
  F("f-t3", { space: "cc", parent: "f-cc", name: "t3code fork", color: "#9a7456", repo: "~/src/t3code", machine: "mini" });
  C("t3", { ...cc, folder: "f-t3", proj: "f-t3", title: "Rebase on T3 v0.1.17", agent: "codex", model: "GPT-6.3 Astra", branch: "rebase-0.1.17", changes: "38 files changed", ctx: 64, tokens: "2.9M", limit: 11, started: "3h ago",
    tasks: [[1, "Rebase onto upstream"], [1, "Fix 3 conflicts in the sidebar"], [1, "Run the test suite"]],
    msgs: [["you", "Rebase our fork on T3 v0.1.17 and keep the sidebar changes."], ["steps", 23, ["Ran git fetch upstream --tags", "Ran git rebase v0.1.17 · 3 conflicts", "Read apps/web/src/components/Sidebar.tsx", "Edited Sidebar.tsx · kept ours in 3 hunks", "Ran git rebase --continue", "Ran pnpm install · 12 packages changed", "Ran pnpm typecheck · clean", "Ran pnpm test · 412 passed", "Ran git push --force-with-lease origin rebase-0.1.17"]], ["agent", "Rebased. Three conflicts in <code>Sidebar.tsx</code>, all kept on our side. The suite passes, 412 of 412."], ["meta", "Pushed rebase-0.1.17"]] });
  P("pt3r", { ...cc, folder: "f-cc", title: "Release v0.1.17 · pingdotgg/t3code", url: "github.com/pingdotgg/t3code/releases/tag/v0.1.17", site: "ghr", fav: ["i-gh"],
    pinnedUrl: "github.com/pingdotgg/t3code/releases", pinnedTitle: "Releases · pingdotgg/t3code", pinnedSite: "ghr", pinnedFav: ["i-gh"] });
  F("f-cu", { space: "cc", name: "Copper", color: "#2f7de1", repo: "~/src/copper", machine: "mbx2" });
  C("t4", { ...cc, folder: "f-cu", proj: "f-cu", title: "WebKit tab restore is slow", agent: "codex", model: "GPT-6.3 Astra", status: "waiting", branch: "fast-restore", changes: "1 file changed", ctx: 47, tokens: "960K", limit: 6, started: "1h ago",
    tasks: [[1, "Profile cold launch"], [1, "Find the slow restore path"], [0, "Apply the lazy-restore patch"]],
    msgs: [["you", "Restoring 40 tabs takes 6 seconds. Find out why."], ["steps", 11, ["Ran xctrace record --template “Time Profiler” · cold launch 6.1 s", "Read Sources/Copper/Session/SessionRestore.swift", "Searched “WKWebView(” · 9 matches", "Read Sources/Copper/Tabs/TabStore.swift", "Opened webkit.org/blog/16502/faster-session-restore", "Edited SessionRestore.swift · +37 −9", "Ran swift test --filter SessionRestore · 18 passed", "Ran xctrace record · cold launch 0.7 s"]], ["agent", "Every tab builds a full WKWebView at launch. Building only the visible tab and restoring the rest on first focus brings it to 0.7 seconds."]] });
  ask({ chat: "t4", text: "The patch is ready and the tests pass. Apply it to `fast-restore`, or show you the diff first?", options: ["Yes, go ahead", "Show me the diff first", "Not now"] });
  P("p3", { ...cc, parent: "t4", title: "Blog | WebKit", url: "webkit.org/blog/16502/faster-session-restore", site: "wk", fav: ["W", "#2a6dcc"] });
  C("t5", { ...cc, folder: "f-cu", proj: "f-cu", title: "Make the sidebar remember which folders were collapsed between launches", agent: "opencode", model: "Gemini 4 Neon", effort: "medium", branch: "folder-state", changes: "3 files changed", ctx: 18, tokens: "220K", limit: 2, started: "5h ago",
    tasks: [[1, "Persist collapsed folders per Space"], [0, "Migrate old session files"]],
    msgs: [["you", "Folders keep popping open after a relaunch. Save which ones were collapsed."], ["steps", 5, ["Read Sources/Copper/Sidebar/FolderState.swift", "Read Sources/Copper/Session/SessionFile.swift", "Edited SessionFile.swift · +19 −2", "Edited FolderState.swift · +11 −4", "Edited SidebarView.swift · +3 −1", "Ran swift build · ok"]], ["agent", "Collapsed folders are now saved per Space in the session file and restored before the first paint, so nothing jumps."], ["meta", "Edited 3 files"]] });
  P("pci", { ...cc, folder: "f-cu", title: "Issues · collinrijock/copper", url: "github.com/collinrijock/copper/issues", site: "ghi", fav: ["i-gh"] });
  F("f-site", { space: "cc", name: "collinrijock.com", color: "#3aa76d", repo: "~/src/collinrijock.com", machine: "mini", open: false });
  C("t6", { ...cc, folder: "f-site", proj: "f-site", title: "Dark mode for the about page", agent: "claude", model: "Sonnet 5", effort: "medium", ctx: 9, tokens: "96K", started: "2d ago",
    msgs: [["you", "Add dark mode to the about page."], ["steps", 3, ["Read src/pages/about.astro", "Edited src/styles/about.css · +28 −0", "Opened collinrijock.com/about", "Ran pnpm check:contrast · 7.0 body, 4.8 muted"]], ["agent", "Added a <code>prefers-color-scheme</code> palette. Contrast is 7:1 for body text in both modes."]] });
  P("p6", { ...cc, parent: "t6", title: "About · Collin Rijock", url: "collinrijock.com/about", site: "pe", fav: ["C", "#2f7d52"] });
  C("t7", { ...cc, folder: "f-site", proj: "f-site", title: "Move deploys to Cloudflare Pages", agent: "opencode", model: "Kimi K3", effort: "medium", branch: "cf-pages", ctx: 26, tokens: "300K", started: "3d ago",
    msgs: [["you", "Move the site off GitHub Pages to Cloudflare Pages."], ["steps", 14, ["Read .github/workflows/deploy.yml", "Edited .github/workflows/deploy.yml · +22 −31", "Ran wrangler pages project create collinrijock-com", "Ran wrangler pages deploy dist · live", "Ran dig collinrijock.com · CNAME updated", "Ran curl -I collinrijock.github.io · 301"]], ["agent", "The build now deploys to Cloudflare Pages on every push to main. DNS is switched and the old Pages site redirects."]] });

  // Copper Code Space: Today
  const tc = { section: "today", space: "cc" };
  P("phn", { ...tc, title: "Hacker News", url: "news.ycombinator.com", site: "hn", fav: ["Y", "#b84a00"], lastActive: ago(10 * MINS) });
  C("t8", { ...tc, proj: "f-cu", title: "Why does Arc import miss folders?", agent: "claude", model: "Opus 5.5", ctx: 14, tokens: "150K", started: "25m ago", lastActive: ago(25 * MINS),
    msgs: [["you", "Arc import drops my folders. Why?"], ["steps", 2, ["Read Sources/Copper/Import/ArcImporter.swift", "Read ~/Library/Application Support/Arc/StorableSidebar.json", "Searched “parentID” · 0 matches in the importer"]], ["agent", "Arc stores folders as nested <code>items</code> with a <code>parentID</code>, and the importer only reads the top level. Reading the tree fixes it; I can open a patch if you want it."]] });
  P("pa", { ...tc, title: "Archived tabs · Arc Help", url: "resources.arc.net/hc/en-us/articles/19231060187031-Archived-Tabs", site: "arc", fav: ["A", "#3b3bd6"], lastActive: ago(23.3 * HRS) });
  C("pac", { ...tc, parent: "pa", proj: "none", title: "What happens to nested tabs when Arc archives?", agent: "claude", model: "Sonnet 5", effort: "medium", ctx: 4, tokens: "22K", started: "yesterday", lastActive: ago(23.4 * HRS),
    msgs: [["you", "What happens to nested tabs when Arc archives the parent?"], ["steps", 1, ["Read resources.arc.net · Archived Tabs", "Searched the web · “arc archive nested tabs”"]], ["agent", "They go with it. Arc archives a tab's whole subtree once it's been idle long enough, and restoring the parent brings the children back nested under it."]] });
  P("par", { ...tc, title: "Are.na · Browsers", url: "are.na/collin/browsers", site: "ar", fav: ["A", "#111"], lastActive: ago(23.5 * HRS) });

  // Hullabaloo Space
  const hb = { section: "pinned", space: "hb" };
  F("f-hb", { space: "hb", name: "hullabaloo", color: "#6a5acd", repo: "~/src/hullabaloo", machine: "mini" });
  C("h1", { ...hb, folder: "f-hb", proj: "f-hb", machine: "mbx2", title: "Dodo ragdoll jitters on slopes", agent: "codex", model: "GPT-6.3 Astra", status: "waiting", branch: "ragdoll-slopes", changes: "2 files changed", ctx: 33, tokens: "640K", limit: 4, started: "50m ago",
    msgs: [["you", "The dodo jitters when it lands on a slope."], ["steps", 8, ["Read characters/dodo/ragdoll.tscn", "Read characters/dodo/ragdoll.gd", "Ran godot --headless -s tests/slope_landing.gd · jitter on 4 of 5 slopes", "Edited project.godot · solver iterations 8 → 12", "Ran godot --headless -s tests/slope_landing.gd · stable", "Ran tools/profile_switch.sh · +0.4 ms a frame"]], ["agent", "The ragdoll's foot colliders fight the slope normal. Raising the solver iterations to 12 fixes it but costs 0.4 ms a frame on the Switch build."]] });
  ask({ chat: "h1", text: "Take the 0.4 ms, or try a softer foot joint first?", options: ["Take the 0.4 ms", "Try the softer joint first"] });
  C("h2", { ...hb, folder: "f-hb", proj: "f-hb", title: "Port lobby UI to Godot 4.6", agent: "opencode", model: "Gemini 4 Neon", effort: "medium", status: "working", branch: "godot-4.6", changes: "14 files changed", ctx: 58, tokens: "1.8M", limit: 7, started: "2h ago",
    tasks: [[1, "Upgrade project to 4.6"], [0, "Rebuild lobby with Control nodes"]],
    msgs: [["you", "Port the lobby screen to Godot 4.6's new Control layout."], ["steps", 17, ["Ran godot --headless --convert-3to4 · project upgraded", "Read ui/lobby/lobby.tscn", "Opened docs.godotengine.org · Control", "Edited ui/lobby/lobby.tscn · 14 nodes to containers", "Edited ui/lobby/lobby.gd · +31 −44", "Ran godot --headless -s tests/ui_smoke.gd · 2 failed"]], ["agent", "The project opens in 4.6. I'm rebuilding the lobby with containers, reading the Control docs as I go."]] });
  P("h2p", { ...hb, parent: "h2", title: "Control — Godot Docs", url: "docs.godotengine.org/en/4.6/classes/class_control.html", site: "gd", fav: ["G", "#33709f"], driving: true });
  C("h3", { ...hb, folder: "f-hb", proj: "f-hb", title: "Release notes for v0.7", agent: "claude", model: "Sonnet 5", effort: "medium", ctx: 11, tokens: "120K", started: "yesterday",
    msgs: [["you", "Write the v0.7 release notes from the merged PRs."], ["steps", 4, ["Ran gh pr list --state merged --search “milestone:v0.7” · 19 PRs", "Read CHANGELOG.md", "Edited CHANGELOG.md · +24 −0"]], ["agent", "Drafted: new dodo skins, the slope fix, and faster lobby loads. It's in <code>CHANGELOG.md</code>."]] });
  ask({ chat: "h3", confirm: true, text: "The v0.7 notes are ready. Deploy them to the production site now?", options: ["Deploy now", "Not yet"] });
  C("h5", { ...hb, folder: "f-hb", proj: "f-hb", title: "Upload the v0.7 builds to itch.io", agent: "claude", model: "Sonnet 5", effort: "medium", branch: "release-0.7", ctx: 16, tokens: "210K", limit: 2, started: "20m ago",
    tasks: [[1, "Export desktop and Switch builds"], [0, "Upload both to itch.io"], [0, "Publish the devlog"]],
    msgs: [["you", "Upload the v0.7 desktop and Switch builds to itch.io, then publish the devlog."], ["steps", 7, ["Ran godot --headless --export-release “Desktop” · 212 MB", "Ran godot --headless --export-release “Switch” · 148 MB", "Ran butler validate build/desktop.zip · ok", "Edited devlog/v0.7.md · +38 −0", "Opened itch.io/dashboard", "Opened itch.io/login"]], ["agent", "Both builds are exported and validated, and the devlog draft is in <code>devlog/v0.7.md</code>. The upload is the only thing left."]] });
  P("h5p", { ...hb, parent: "h5", title: "Log in · itch.io", url: "itch.io/login", site: "itl", fav: ["i", "#c62828"] });
  ask({ chat: "h5", kind: "browser", tab: "h5p", text: "itch.io signed me out before the upload. I can't type your password, so I've paused on the log-in page." });
  P("hit", { section: "today", space: "hb", title: "itch.io dashboard", url: "itch.io/dashboard", site: "it", fav: ["i", "#c62828"], lastActive: ago(3 * HRS) });
  C("h4", { section: "today", space: "hb", proj: "f-hb", title: "Export presets for the Switch build", agent: "claude", model: "Sonnet 5", effort: "medium", ctx: 8, tokens: "60K", started: "5h ago", lastActive: ago(5 * HRS),
    msgs: [["you", "Which export preset settings matter for the Switch build?"], ["steps", 1, ["Read export_presets.cfg", "Opened docs.godotengine.org · Exporting for Switch"]], ["agent", "Texture compression, the rendering method, and stripping debug symbols. The rest can stay at their defaults."]] });

  // Library › Settled
  C("s1", { section: "settled", space: "cc", proj: "f-cu", settledAt: ago(4 * DAYS), title: "Copper 0.2 release notes", agent: "claude", model: "Sonnet 5", effort: "medium", started: "5d ago",
    msgs: [["you", "Write the 0.2 release notes."], ["steps", 3, ["Ran gh pr list --state merged · 31 PRs", "Edited CHANGELOG.md · +41 −0", "Opened pull request #180"]], ["agent", "Done. They're in <code>CHANGELOG.md</code>, grouped by Spaces, tabs and the field."], ["meta", "Merged #180"]] });
  P("s3", { section: "settled", space: "cc", settledAt: ago(2 * DAYS), title: "StorableSidebar.json, annotated", url: "gist.github.com/collinrijock/arc-sidebar-format", site: "gen", fav: ["i-gh"] });
  C("s3c", { section: "settled", space: "cc", parent: "s3", proj: "f-cu", settledAt: ago(2 * DAYS), title: "Map Arc sidebar items to Copper rows", agent: "claude", model: "Opus 5.5", started: "3d ago",
    msgs: [["you", "Map each Arc sidebar item type to a Copper row."], ["steps", 4, ["Read gist.github.com · StorableSidebar.json, annotated", "Read Sources/Copper/Sidebar/Row.swift", "Searched “splitView” · 0 matches"]], ["agent", "Tabs and folders map one to one. Arc's split views have no Copper equivalent yet, so they import as nested tabs."]] });
  C("s2", { section: "settled", space: "cc", proj: "f-cu", machine: "mini", settledAt: ago(6 * DAYS), title: "Fix favicon flicker on reload", agent: "codex", model: "GPT-6.3 Astra", started: "last week",
    msgs: [["you", "Favicons flash blank on every reload."], ["steps", 7, ["Read Sources/Copper/Favicons/FaviconCache.swift", "Searched “cacheKey” · 3 matches", "Edited FaviconCache.swift · +9 −6", "Edited FaviconCacheTests.swift · +22 −0", "Ran swift test --filter Favicon · 11 passed", "Opened pull request #171"]], ["agent", "The favicon cache was keyed by the full URL, fragment included. Keying by origin and path stops the flash."], ["meta", "Merged #171 · 2 files"]] });

  return { spaces, folders, items, chats, asked };
}
