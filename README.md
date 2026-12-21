# Copper Code

Browser tabs and coding-agent chats in one quiet sidebar.

> **Status: early.** Today this repo runs the full design against built-in sample data. Real chats, the desktop window and the agent tools are being added in the stages listed under [Roadmap](#roadmap).

Copper Code is **unofficial**. It is not affiliated with, endorsed by or maintained by T3 Tools, Inc. It contains no T3 Code source. It uses a T3 Code server you already run as its engine, through the interface that server offers to outside programs.

## The idea

A chat with a coding agent and a web page are the same kind of thing in the sidebar. Either can be a favourite, be pinned, sit in a folder, or sit under the other.

- **A chat is a tab.** The pages a chat opened hang under it. A chat you started about a page hangs under that page.
- **Favourites, Pinned and Today.** Favourites are an icon grid shared across Spaces. Pinned holds what you keep, in folders, and a folder can be a project. Today holds scratch tabs and chats, which settle into the Library after 24 hours idle.
- **Spaces.** A name, an emoji and a colour the whole column wears.
- **Agents ask you.** An agent can message you separately from its chat. A quiet chip appears wherever you are. Answer by click, by keyboard, or hold a key and talk. Nothing sends until you press Enter.
- **You watch less.** A chat shows your messages, the agent's questions and its results. Its steps fold into one line, and Stop ends its turn.
- **Browser hand-off.** When an agent gets stuck on a page, it pauses there and asks. You take over the tab, then hand it back.

The design was settled on a clickable prototype, kept in [`design/final-v3.html`](design/final-v3.html).

## Run it

Needs Node 22 or later.

```sh
git clone https://github.com/collinrijock/copper-code.git
cd copper-code
npm start
```

Then open `http://127.0.0.1:4317`. It starts with sample data and pretend agents, so you can try everything without an engine.

## How it's built

One screen, one small helper process, and adapters. There is no framework and no build step. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Tests

```sh
npm install
npx playwright install chromium
npm test          # unit, contract and audit checks, about half a minute
npm run test:full # also the long interaction probes, about 3 minutes
```

The checks drive the screen in a real browser with Playwright.

## Roadmap

1. **Repo and screen** (this stage): the design split into plain files behind a data seam, with its checks.
2. **Real chats**: list, open, start, send and answer questions on a T3 Code server.
3. **The app window**: a desktop shell with real page tabs.
4. **Agents reach you, and drive tabs**: an "ask the person" tool and browser tools for agents.
5. **Voice and packaging**.

## Credits

- **[T3 Code](https://github.com/pingdotgg/t3code)** by T3 Tools, Inc. is the engine Copper Code talks to. "T3 Code" and the T3 marks belong to T3 Tools, Inc.
- **[Copper](https://github.com/copper-browser/Copper)** by Collin Rijock and Felipe Arce is the browser whose look and sidebar this follows.
- **[1bye (Yurii Hulyk)](https://github.com/1bye/t3code)** wrote Sidebar Profiles for T3 Code, the idea behind Spaces here.
- The hierarchy of Favourites, Pinned and Today follows Arc.
- The font is [Inter](https://github.com/rsms/inter), under the SIL Open Font License.
- The first version of Copper Code was a fork of T3 Code's web client. It is kept at [collinrijock/copper-code-t3-fork](https://github.com/collinrijock/copper-code-t3-fork).

## License

[MIT](LICENSE).
