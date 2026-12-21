# The source

The screen never talks to an engine. It talks to a **source**: one object with the shape below. `index.js` picks it: `demo.js`, or `t3.js` once you have connected a T3 Code server, which it reaches through the helper.

The screen keeps its own copy of what the source tells it (the store), and changes that copy at once when you act: your message shows, an ask you answered leaves the count, a tab you took over is yours. The source hears of it through a call, and says what the agent does through events.

## Calls

Calls that change something return nothing the screen waits for. A source may answer later, with an event.

| Call | What it does |
| --- | --- |
| `load()` → `Promise<Start>` | Everything the screen needs before it draws: the catalog (agents, machines, usage) and the layout to start from. |
| `listChats()` → `Promise<ChatSummary[]>` | Every chat the engine has, without messages. |
| `readChat(id)` → `Promise<Chat>` | One chat with its messages, tasks and open asks. `null` if there is none. |
| `startChat({ id, agent, model, effort, machine, dir })` | A new chat. The screen makes the sidebar item first and passes its `id`; the source uses that id for the chat in every call and event. |
| `send(chat, text)` | A plain message from you. It answers no ask. |
| `answerAsk(chat, ask, text)` | Your answer to an ask: the suggested answer you picked, or what you typed or dictated. |
| `stop(chat)` | Stop the agent's turn. The source says when it has, with a `chat` event. |
| `skipAsk(chat, ask, note)` | "Skip this step" on a browser ask. `note` is what you had typed, or `""`. |
| `takeOver({ chat, tab, ask })` | You are driving this tab; the agent leaves it alone. `ask` is the browser ask it belongs to, or `null`. |
| `handBack({ chat, tab, ask, note })` | The tab is the agent's again. With `ask`, the hand-back also settles that ask and `note` goes with it. Without, any ask stays open, and a note you typed follows as a plain message through `send`. |
| `on(event, fn)` | Listen for an event. |
| `start()` | Begin delivering events. Until then the source holds whatever it has to say. The screen calls it once, after the first draw. |

`answerAsk`, `skipAsk` and `handBack` with an `ask` are called when your answer can no longer be undone (5 seconds after you gave it, or sooner if its Undo goes away), not when you click. Until then the answer is the screen's alone.

## Events

| Event | Payload | When |
| --- | --- | --- |
| `chat` | `{ chat, add?, ...facts }` | A chat changed. `add` is new messages, in order. `facts` is any of the `ChatSummary` fields that changed. `status` says where its turn stands: `"working"`, `"idle"` or `"failed"`. A chat with an open ask shows as waiting on you whatever its status. |
| `ask` | `{ id, chat, kind, text, options?, confirm?, tab?, page? }` | An agent needs you. See `Ask` below. |
| `ask-resolved` | `{ ask, how }` | An ask is settled: `how` is `"answered"`, `"skipped"` or `"handed"`. The screen has already settled the ones you answered here; one settled anywhere else stops needing you. |

## Shapes

```js
Start = {
  // the catalog
  agents:   { [key]: { name, short, ver, icon, models: [string] } },
  picks:    [{ agent, model, effort }],          // the choices offered when you ask from the field
  machines: [{ name, load, note }],              // load in percent
  here:     string,                              // the name of this machine
  usage:    { tightest: { pct, name, resets }, limits: [{ icon, name, tone, hour5, week, resets5, resetsWeek }] },
  // the layout to start from when this window has no saved session
  spaces:   [{ id, name, emoji, def, cur }],     // def: default project folder, cur: the item open there
  folders:  [{ id, space, parent, name, color, repo, machine, open, ord }],
  items:    [Item],
}

Item = { id, kind: "page" | "chat", section: "fav" | "pinned" | "today" | "settled", space, folder, parent, ord, lastActive, settledAt,
         // a page also has
         title, url, fav, site, driving,         // driving: an agent is driving this tab
         // a chat also has
         proj }                                  // the folder whose project it runs in; the rest of a chat comes from readChat

ChatSummary = { id, title, agent, model, effort, status, machine, dir, branch, changes, ctx, tokens, limit, started }
Chat        = ChatSummary & { msgs: [Msg], tasks: [[done, text]], asks: [Ask] }

Msg = ["you", text]
    | ["agent", markdown]
    | ["meta", text]                             // a one-line result, such as "Edited 2 files"
    | ["steps", minutes, [text]]                 // the work folded into "Worked 6 min · 14 steps"

Ask = { id, kind: "question" | "browser", text, options: [string], confirm: boolean, tab, page }
```

For a `browser` ask, `tab` is the item id of the tab the agent paused on. If the sidebar has no such tab, the chat's first tab stands in; if it has none, `page` (`{ title, url, fav, site }`) is opened under the chat. `confirm: true` marks an ask that must never be sent by a timer.

## Pages, until stage 3

The desktop window will show real tabs. Until then the source draws them, through `web`:

| Call | What it does |
| --- | --- |
| `web.visit(url)` → `{ site }` | The facts the source wants kept on a page that was just sent to this address. |
| `web.search(words)` → `{ url, title, fav, site, q }` | The page a search from the field opens. |
| `web.html(page)` → `string` | What the tab shows. |

## Optional

- `name`: `"demo"` turns the test hooks on (`window.__agent`, `window.__dictate`, `window.__clock`, `window.__probe`).
- `keep`: `{ load(), save(state), clear() }`, where the layout is kept. Without it the layout lives in this window only.
- `trim(items)`: the items to keep, without what the engine already has (messages).
- `engine`: the engine's name, for "T3 Code isn't answering".
- `reset()`: forget everything the source remembers in this window. "Reset the prototype" calls it.
- `agent`: the demo's pretend agents, published as `window.__agent`. `agent.ask({ chat, kind, text, options, tab, confirm })` raises an ask and returns its id; `agent.settle(ask, how)` settles one without you.

## The demo source

`demo-data.js` holds all the sample data, `demo-web.js` the pretend sites, and `demo.js` the pretend agents: a reply 0.9 s after your message or final answer, then its steps and result 2.6 s later.

It remembers two things across a reload, in this window's `sessionStorage`: how many asks it has raised, and the turns under way. Everything else about a session is the screen's (`persist.js`).

It is given one thing the interface does not have: `look(chat)`, what an agent can see of the chat it works in (is it open, where it runs, the page it hangs under). The prototype's agents stop when their chat is closed, and this is how the demo keeps that.

## A real engine

`t3.js` sets `lazy`, and the screen then works a little differently (`../sync.js`):

- `load()` returns the catalog and `projects: [{ dir, name }]`. `now()` returns the chats and open asks as they are, which go into your saved layout before the first draw.
- `readChat(id)` is called when a chat is opened, not at the start. After that the source sends the whole chat in a `chat` event when it changes, as `msgs`; the screen draws again only from the first message that differs.
- `pages: [{ url, title? }]` on a chat: its pull requests and the pages its agent opened. Each becomes a tab under the chat, once.
- `configure(chat)`: the model or effort was changed.
- More events: `arrived` (a chat the layout has not seen), `unsent` `{ chat, text, says }` (a message that did not go, so its words return to the composer), `engine` `{ ok, says, signedOut }` (away, or back), `elsewhere` (another window took over).
- A chat that runs in the engine is `fixed`: it stays in the project it started in, wherever its row is filed.

## Not here yet

Ticking a task, and moving a chat to another machine, change the store only. Browser asks, take over and hand back do nothing with T3 Code until stage 4.
