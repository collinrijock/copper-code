// The entry. It wires each part, fills the store from the saved session or else from the source, draws the screen, and then lets the source speak.
import { setCatalog } from "./catalog.js";
import { announce, main } from "./dom.js";
import { $, esc } from "./util.js";
import { asks, items, S } from "./store.js";
import { seed } from "./seed.js";
import { renderCol, renderUsage, wire as wireSidebar } from "./sidebar.js";
import { applyCol, wire as wireLayout } from "./layout.js";
import { syncField, updateNav, wire as wireNav } from "./nav.js";
import { renderMain } from "./main-view.js";
import { chatChanged, wire as wireChatView } from "./chat-view.js";
import { wire as wireComposer } from "./composer.js";
import { wire as wireCreate } from "./create.js";
import { markSoon, wire as wireClose } from "./close.js";
import { toast, wire as wireToast } from "./toast.js";
import { wire as wireTextUndo } from "./text-undo.js";
import { wire as wireResults } from "./results.js";
import { wire as wirePalette } from "./palette.js";
import { wire as wireSidebarEvents } from "./sidebar-events.js";
import { wire as wireMainEvents } from "./main-events.js";
import { wire as wirePopovers } from "./popovers.js";
import { offerT3, wire as wireSettings } from "./settings.js";
import { wire as wireHovercard } from "./hovercard.js";
import { wire as wireMenu } from "./menu.js";
import { wire as wireDrag } from "./drag.js";
import { wire as wireSpaces } from "./spaces.js";
import { wire as wireShortcuts } from "./shortcuts.js";
import { askOK, askRaised, askSettled, sentMsg } from "./asks.js";
import { cardOpen, wire as wireAskCard } from "./ask-card.js";
import { wire as wireVoice } from "./voice.js";
import { hbHeld, wire as wireDrive } from "./drive.js";
import { wire as wireDock } from "./dock.js";
import { loadState, resetState, startSaving, saveSoon, saveState, sentOnLoad } from "./persist.js";
import { wire as wirePages } from "./pages.js";
import { mergeEngine, wire as wireSync } from "./sync.js";
import { source } from "./source/index.js";
import { installHooks } from "./hooks.js";

/* listeners go on in the prototype's order: where two parts listen for the same event, the earlier one hears it first */
wireSidebar();
wireLayout();
wireNav();
wireComposer();
wireCreate();
wireClose();
wireToast();
wireTextUndo();
wireResults();
wirePalette();
wireSidebarEvents();
wireMainEvents();
wirePopovers();
wireSettings();
wireHovercard();
wireMenu();
wireDrag();
wireSpaces();
wireShortcuts();
wireAskCard();
wireVoice();
wireDrive();
wireDock();
wireChatView();
wireSync();
wirePages();

source.on("chat", chatChanged);
source.on("ask", askRaised);
source.on("ask-resolved", askSettled);
if (source.name === "demo") installHooks(source);

async function boot() {
  const start = await source.load();
  setCatalog(start);
  let saved = null;
  try { saved = await loadState(); } catch (e) { if (source.keep) throw e; resetState(); return; }
  if (source.lazy) mergeEngine(source.now()); // a real engine: its chats now, in your layout
  else if (!saved) seed(start, await Promise.all((await source.listChats()).map((c) => source.readChat(c.id))));
  startSaving();
  for (const ev of ["pagehide", "beforeunload"]) addEventListener(ev, () => hbHeld?.()); // the page is going away: a held hand-back note goes to its agent first, then the session is saved
  addEventListener("pagehide", saveState);
  addEventListener("beforeunload", saveState); // before the next page starts loading, so a reload can never read the session ahead of this save
  document.addEventListener("input", saveSoon, true);
  renderUsage(); applyCol(); renderCol(); renderMain(); syncField(); updateNav(); markSoon();
  if (items[S.cur]) document.title = `${items[S.cur].title} · Copper Code`;
  if (saved?.ask && askOK(asks[saved.ask])) cardOpen(saved.ask);
  if (sentOnLoad.length) { const m = sentOnLoad.filter((a) => items[a.chat]).map(sentMsg); if (m.length) { toast(m.length > 1 ? `${m.length} answers went to their agents before the reload` : m[0], null, { ms: 3500 }); announce(m.join(". ")); } }
  source.start();
  offerT3();
}
/* the engine is away: say so, and try again until it is back */
function bootFailed(e) {
  console.warn(e);
  main.innerHTML = `<div class="bootfail" role="alert"><div><b>${esc(source.engine || "The engine")} isn't answering</b><p>${esc(e?.says || "Start it, and Copper Code connects by itself.")}</p><button type="button" class="btn" id="bootretry">Try again</button></div></div>`;
  $("#bootretry").onclick = () => location.reload();
  setInterval(async () => { try { await source.load(); location.reload(); } catch (err) {} }, 5000);
}
boot().catch(bootFailed);
