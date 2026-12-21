# Architecture

Copper Code is a small app: one screen, one helper process, and adapters to the things it doesn't own. It contains no T3 Code source and no Copper source.

## The parts

```
app/      the screen: plain HTML, CSS and ES modules, no framework and no build step
server/   the helper: a plain Node HTTP server with no framework
shell/    the desktop window (Electron): real page tabs
test/     Playwright checks and unit tests
design/   the agreed clickable prototype (final-v3), with its briefs, rubric and ledger
```

`npm start` runs the helper, which serves the screen at `http://127.0.0.1:4317`.

## What owns what

| Data | Owner | Where it lives |
| --- | --- | --- |
| Chats: messages, steps, status, questions | The engine (a T3 Code server) | In the engine. Copper Code reads and writes through the engine's interface for outside programs |
| Organisation: Favourites, Pinned, Today, folders, nesting, order, Spaces, settle times | Copper Code | `~/.copper-code/state.json`, written by the helper. The demo keeps it in the window |
| Pages: address, title, icon, history | Copper Code | The same state file, plus the desktop window's live tabs |
| Asks raised through Copper Code's own tool | Copper Code | In the helper's memory and the state file, until answered |

A chat in the sidebar is an *item* that points at an engine chat. A page is an item that points at an address. Both are the same kind of row, and either can sit under the other.

## The source seam

The screen never talks to an engine directly. It talks to a **source**, an object with one fixed shape (`app/js/source/README.md` is the reference). There are two:

- `demo`: the prototype's built-in sample data and pretend agents. It needs no engine, and every screen check runs against it.
- `t3`: real chats from a T3 Code server, through the helper.

Everything the pretend agents do in the demo (reply, take steps, raise an ask, drive a tab) arrives through the same calls and events the real engine uses.

## The helper

- Serves `app/`.
- `GET /api/events`: a server-sent event stream to the screen (chat changed, ask raised, ask resolved).
- `/api/*`: what the screen needs: list chats, read a chat, start one, send, answer.
- Engine adapter for T3 Code (`server/engine.js`, over `server/mcp.js`): the server's MCP endpoint for listing, reading, starting, sending, answering and stopping, signed in through T3 Code's own approval page (OAuth). It looks at T3 every 2.5 seconds, or every second while a chat you opened is working, and only while a window is open.
- Keeps `connection.json` (the sign-in), `state.json` (your layout) and `links.json` (which T3 chat a chat made here became) in `~/.copper-code` (`server/home.js`).
- One window owns the layout at a time, the newest. An older one says so and stops saving.
- Copper Code's own MCP server for agents: "ask the person" and browser tools. Added in stage 4.
- Binds to `127.0.0.1` only, and answers only its own screen: another site's request, or another name pointed at this machine, gets a 403.
- Sends a content security policy, so nothing but the app's own files ever runs.

## The window

`shell/main.js` runs the helper inside the app (or uses one already on the port) and shows the screen. Each page tab is a `<webview>`: `app/js/pages.js` keeps them in one layer over the main view and lays each on its tab's pane, so redrawing the screen never touches a page, and menus and cards still open over it. At most 12 pages stay loaded; a tab beyond that loads again when you open it.

A page is a guest. It runs sandboxed in its own session, with no Node, no preload script and no access to the helper's screen. Only `http` and `https` load. It asks before using the camera, microphone, location, notifications or clipboard, and before opening another app.

## Rules

- An agent's message is Markdown, drawn by `app/js/md.js`, which escapes everything first. Never put engine text in the page as HTML.
- No framework and no bundler for the screen. Files are served as written.
- Runtime dependencies stay near zero. Add one only when writing the code by hand would be worse.
- The demo source must keep every screen check passing, so the design can't drift while the real engine is wired in.
- Never store an engine token in the repo or in the state file in plain sight of the screen. The helper holds it.
