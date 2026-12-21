// The test hooks, for demo mode: window.__agent, window.__dictate and window.__clock (the contract's three), and window.__probe.
// The full probes read the screen's internals by name, as the single-file prototype allowed; __probe is where they find them.
import { advanceClock, clockOff, now } from "./clock.js";
import { main } from "./dom.js";
import { asks, AUTO_SEND_DEFAULT, folders, isChat, isPage, items, KEPT, LIVE, needsOK, S, space, SPACES, spIdx } from "./store.js";
import { nodeF, nodeI, rootOf } from "./tree.js";
import { boundFolder, projName } from "./projects.js";
import { backable } from "./lifecycle.js";
import { focusRowById, renderCol } from "./sidebar.js";
import { colShown, setCol } from "./layout.js";
import { open } from "./nav.js";
import { renderMain, threadOfCur } from "./main-view.js";
import { syncBlocks } from "./chat-view.js";
import { chooseProject } from "./composer.js";
import { followUp, newTab } from "./create.js";
import { clearToday, closeItem, markSoon, restoreSettled, sweep } from "./close.js";
import { dropToast, toast } from "./toast.js";
import { deleteFolder, isFavTile, moveToProject, moveToSpace, nestNode, toggleFav, togglePin, unnestNode } from "./moves.js";
import { toggleFolder } from "./sidebar-events.js";
import { switchSpace } from "./spaces.js";
import { splitWith } from "./split.js";
import { closeMenu } from "./menu.js";
import { performDrop } from "./drag.js";
import { A, askOK, askQueue, asksHere } from "./asks.js";
import { askLater, cardClose, cardOpen, hintPaint, noteHome, renderDock, replyEl } from "./ask-card.js";
import { autoFor, CD, D, dictFeed, REC, setDemo } from "./voice.js";
import { SKEY } from "./persist.js";
import { taps } from "./tap.js";

const probe = {
  A, AUTO_SEND_DEFAULT, CD, D, KEPT, LIVE, S, SKEY, SPACES, askLater, askOK, askQueue, asks, asksHere, autoFor, backable, boundFolder, cardClose, cardOpen,
  chooseProject, clearToday, closeItem, closeMenu, colShown, deleteFolder, dropToast, focusRowById, folders, followUp, hintPaint, isChat, isFavTile, isPage,
  items, main, moveToProject, moveToSpace, needsOK, nestNode, newTab, nodeF, nodeI, noteHome, open, performDrop, projName, renderCol, renderDock, renderMain,
  replyEl, restoreSettled, rootOf, setCol, setDemo, spIdx, space, splitWith, switchSpace, syncBlocks, threadOfCur, toast, toggleFav, toggleFolder, togglePin, unnestNode,
};
Object.defineProperties(probe, {
  clockOff: { enumerable: true, get: () => clockOff },
  REC: { enumerable: true, get: () => REC },
});
// resolveAsk, send, dropDrive and submitComposer: the fuzz wraps these to watch every call, so setting one here replaces what the screen calls
for (const name of Object.keys(taps)) Object.defineProperty(probe, name, { enumerable: true, get: () => taps[name], set: (fn) => { taps[name] = fn; } });

export function installHooks(source) {
  window.__agent = source.agent;
  window.__dictate = dictFeed;
  window.__clock = {
    now,
    advance(ms) { advanceClock(Number(ms) || 0); const r = sweep(); markSoon(); renderCol(); return r.map((x) => x.id); },
  };
  window.__probe = probe;
}
