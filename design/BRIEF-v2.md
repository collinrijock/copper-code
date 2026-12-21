# Hegemon v2: one item model and Arc's hierarchy

This is a new experiment. It supersedes BRIEF.md's model, but BRIEF.md's CONTRACT still holds unless something below changes it.

## Goal (Collin, 2026-12-20)
"A tab and a chat should be interchangeable in the sidebar at the data level. Use Arc's tab hierarchies too. Tabs and chats can be pinned or bookmarked, or move to Settled after 24 hours, like scratch tabs."

Pass condition: the council gives ≥9 to every rubric category, including the new category 7.

## The model (what workers must implement)
**One item type.** `{ id, kind: "page" | "chat", title, parent, section, space, lastActive, … }`.
- Anything a tab can do, a chat can do. That covers favourite, pin, folder, nest, close, settle, restore, move to Space, and drag.
- Any item can be the parent of either kind:
  - pages under a chat (the chat opened them);
  - a chat under a page ("Ask about this page");
  - a chat under a chat (a follow-up or subagent).
- A chat's project comes from its pinned folder: a folder can be bound to a project (repo path and machine). A chat started in Today asks which project to use, or uses the Space default.

**Arc's three sections in every Space:**
1. **Favourites:** the icon grid at the top. It's shared across Spaces, as in Arc.
2. **Pinned:** bookmarked items and folders. Folders nest and can be renamed and collapsed. Pinned items never settle. A pinned page remembers its pinned URL and offers "Back to pinned page". A pinned chat stays put.
3. **Today:** scratch items sit below "+ New Tab", newest at the top. A Today item settles into Library › Settled after 24 hours without activity. Settings › "Settle Today items after" offers 12 hours, 24 hours, 7 days and Never, with a default of 24 hours. Nothing in Today shows a countdown, except a quiet "settles soon" on hover in the last hour.

The Library lists settled tabs and chats together, with kind icons, search and Restore. Restore puts an item back in Today.

## Moving items
- Drag a row:
  - onto a row to nest under it;
  - between rows to reorder;
  - into the Pinned area to pin it;
  - below the New Tab row to unpin it;
  - onto a folder to file it;
  - onto a Space chip to move it to that Space.
- Keyboard equivalents:
  - ⌥⌘↑ and ⌥⌘↓ move an item up or down;
  - ⌥⌘→ nests it under the item above, and ⌥⌘← un-nests it;
  - ⌘D pins or unpins it;
  - the context menu has Pin/Unpin, Add to Favourites, New folder from…, Move to Space ›, Settle, Close and Copy link.

## Contract additions (the harness relies on these)
- Section containers: `[data-section="favorites"]`, `[data-section="pinned"]` and `[data-section="today"]`. Each row sits inside exactly one of them. Favourites are `[data-pin]`, as before.
- Seed data in Space 1 must include:
  - a page with a chat child;
  - a chat with a chat child;
  - a chat with page children;
  - a pinned folder bound to a project, containing at least one chat and one page;
  - at least 2 chats and 2 pages in Today, one of each idle for more than 23 hours;
  - a long-titled item.
- `data-parent` works for any kind. Keep the old `data-kind="thread"` value for chats, so the v1 checks still run.
- `window.__clock.advance(ms)` moves the prototype's clock forward and runs the settle sweep.
- The context menu (`role="menu"`) has the items "Pin" or "Unpin", "Settle", "Close" and "Move to Space".
- ⌘D or Ctrl+D toggles the current item between Pinned and Today.
- ⌥⌘→ or Alt+Ctrl+→ nests the current item under the item above, and ⌥⌘← or Alt+Ctrl+← un-nests it.
- Library: `[data-library]` opens `[data-popover="library"]`. Its rows are `[data-settled-id]` and each has a Restore button.
- "Ask about this page": with a page current, ⌘⏎ or Ctrl+Enter in the field, or the page context-menu item "Ask about this page", creates a chat with `data-parent` set to that page.

## Rubric
Keep categories 1–6 from RUBRIC-FROZEN.md and add:

7. **One model and Arc's hierarchy.**
   - Tabs and chats behave identically: the same row anatomy, menus, nesting and lifecycle, so the kind shows only through the icon and content.
   - The Favourites, Pinned and Today sections and folder nesting read as clearly as in Arc.
   - The lifecycle (Today → settles after 24 hours → Settled → Restore; Pin to keep) is understandable without docs.
   - Every action has a keyboard path and a reverse path.

## Test
`./run2.sh variants/<X>` runs the v1 flows plus V2 flows. Hidden v2 flows run once at the end.

## Budget
≤3 build rounds, 3 Opus workers in round 1, council until pass, at most 5 rounds.
