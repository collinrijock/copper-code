// The pretend web: what a tab shows until the desktop window has real ones (stage 3).
import { cap, esc, host, qOf, use } from "../util.js";

const KNOWN = { "news.ycombinator.com": "hn", "example.com": "ex", "github.com": "gh", "webkit.org": "wk", "are.na": "ar", "x.com": "x", "itch.io": "it", "collinrijock.com": "pe" };

/* a typed address: which pretend page is there */
const visit = (url) => ({ site: KNOWN[host(url)] || "gen" });
/* words searched from the field: the results page */
const search = (q) => ({ url: "google.com/search?q=" + encodeURIComponent(q), title: `${q} - Google Search`, site: "se", fav: ["G", "#3b73d9"], q });

function html(p) {
  switch (p.site) {
    case "gh": return `<div class="s-gh"><div class="repo">${use("i-gh", 16)}<span>collinrijock /</span><b>copper-code</b><span class="pubtag">Private</span></div>
      <div class="tabsrow"><span class="on">Code</span><span>Issues 4</span><span>Pull requests 2</span><span>Actions</span></div>
      <div class="files"><div class="fh"><b>collinrijock</b> Tabs hang under their chats · 12m ago</div>
      <div class="fr"><span>apps/desktop</span><span>One item tree for tabs and chats</span><span>12m</span></div>
      <div class="fr"><span>apps/web</span><span>Palette searches open tabs</span><span>1d</span></div>
      <div class="fr"><span>packages/t3</span><span>Rebase on T3 v0.1.17</span><span>3h</span></div>
      <div class="fr"><span>README.md</span><span>Explain Spaces and projects</span><span>2d</span></div></div>
      <div class="readme"><h1>Copper Code</h1><p>Browser tabs and coding-agent chats, in one sidebar. A chat is a tab; what it opens hangs under it.</p><div class="shot"></div></div></div>`;
    case "ghn": return `<div class="s-gh"><div class="repo">${use("i-gh", 16)}<b>Notifications</b></div>
      <div class="notif"><div><b>copper-code #214</b> Tabs under their threads<span>review requested · 12m</span></div><div><b>copper #88</b> Lazy tab restore<span>CI passed · 1h</span></div><div><b>hullabaloo #41</b> Slope fix for the dodo ragdoll<span>comment · 3h</span></div></div></div>`;
    case "dev": return `<div class="s-dev"><div class="dc"><div class="f">copper-code</div><div class="r on">${use("i-claude", 12)}<span>Tabs under their threads</span></div><div class="r k"><span>collinrijock/copper-code</span></div><div class="r k"><span>localhost:5733</span></div><div class="r">${use("i-claude", 12)}<span>⌘K searches open tabs</span></div><div class="f">Copper</div><div class="r">${use("i-codex", 12)}<span>WebKit tab restore is slow</span></div></div>
      <div class="dm"><div class="lbl">copper-code · dev build 0.3.0-dev.41</div>Tabs render under the chat that opened them. Checking that closing a chat closes what's under it…</div>
      <div class="cursor">${use("i-cursor", 16)}<span>Claude</span></div></div>`;
    case "wk": return `<div class="s-wk"><div class="bar1"><b>WebKit</b><span>Blog</span><span>Downloads</span><span>Feature Status</span></div><article><h2>Faster session restore</h2><div class="by">Dec 12, 2026 · by the WebKit team</div><p>Restoring a large session used to create a web view for every tab. Safari now creates only the visible tab's view and restores the rest the first time you focus them.</p><pre>configuration.restoresLazily = true
webView.restoreSessionState(state)</pre><p>On a 40-tab session this cuts launch from 6.1 s to 0.7 s on an M3 MacBook Air.</p></article></div>`;
    case "hn": return `<div class="s-hn"><div class="hd"><span class="y">Y</span><b>Hacker News</b><span>new | past | comments | ask | show | jobs | submit</span></div><ol>
      <li><a>WebKit Features in Safari 26.4</a> <span class="sub">(webkit.org)</span><div class="sub">231 points by jrmo 5 hours ago | 97 comments</div></li>
      <li><a>Arc stops working on December 22</a> <span class="sub">(arc.net)</span><div class="sub">1,204 points by seldo 9 hours ago | 640 comments</div></li>
      <li><a>The Agent Client Protocol, one year in</a> <span class="sub">(agentclientprotocol.com)</span><div class="sub">143 points by sb 6 hours ago | 52 comments</div></li>
      <li><a>Why I keep my tabs on the side</a> <span class="sub">(collinrijock.com)</span><div class="sub">96 points by fvdl 2 hours ago | 41 comments</div></li></ol></div>`;
    case "ar": return `<div class="s-ar"><h2>Browsers</h2><div class="by">Collin Rijock · 38 blocks · updated 2 days ago</div><div class="grid"><div class="blk">Arc's sidebar, 2022</div><div class="blk">OmniWeb tab drawer</div><div class="blk">Copper paper column</div><div class="blk">Safari 15 compact tabs</div><div class="blk">Vertical tabs in Edge</div><div class="blk">Stack browser cards</div></div></div>`;
    case "x": return `<div class="s-x"><div class="xh">Home</div><div class="post"><div class="av" style="background:#c26a3a"></div><div><div class="n"><b>Collin</b> <span>@collinrijock · 2h</span></div>Copper Code: your agent chats live in the browser sidebar, and the tabs they open hang right under them.</div></div><div class="post"><div class="av" style="background:#2f7de1"></div><div><div class="n"><b>WebKit</b> <span>@webkit · 5h</span></div>Safari 26.4 restores big sessions up to 8× faster.</div></div></div>`;
    case "ex": return `<div class="s-ex"><div><h1>Example Domain</h1><p>This domain is for use in documentation examples without needing permission. Avoid use in operations.</p><p><a>Learn more</a></p></div></div>`;
    case "se": { const q = qOf(p.url) ?? p.q ?? ""; return `<div class="s-se"><div class="q">${esc(q)}</div><div class="res"><div class="u">stackoverflow.com › questions</div><div class="l">${esc(cap(q))} - Stack Overflow</div><div class="d">Answers and discussion about ${esc(q)}, with the accepted answer from 2025.</div></div><div class="res"><div class="u">developer.apple.com › documentation</div><div class="l">WKWebView | Apple Developer Documentation</div><div class="d">An object that displays interactive web content, such as for an in-app browser.</div></div></div>`; }
    case "gd": return `<div class="s-gd"><nav><b>Godot Docs 4.6</b><span>Getting started</span><span>Manual</span><span>Class reference</span><span>Control</span></nav><div class="c"><h2>Control</h2><p>Base class for all GUI controls. Adapts its position and size based on its parent control. Use <a>containers</a> to lay out children automatically.</p><p>Inherits: <a>CanvasItem</a> &lt; <a>Node</a> &lt; <a>Object</a></p></div></div>`;
    case "it": return `<div class="s-it"><div class="ih">itch.io <span>Upload new project</span></div><div class="ib2"><div><b>1,284</b><span>Views this week</span></div><div><b>212</b><span>Downloads</span></div><div><b>$148</b><span>Revenue</span></div></div></div>`;
    case "itl": return `<div class="s-it"><div class="ih">itch.io</div><div class="lg"><b>Log in to your itch.io account</b><label>Username or email</label><span class="bx">collinrijock</span><label>Password</label><span class="bx"></span><span class="go">Log in</span><span class="sm">You'll be asked for your two-factor code next.</span></div></div>`;
    case "pe": return `<div class="s-pe"><h2>Collin Rijock</h2><p>I build quiet tools: a browser called Copper and the agents that work inside it.</p><p>Elsewhere: GitHub, X.</p></div>`;
    case "ghr": return p.url.endsWith("/releases") ? `<div class="s-gh"><div class="repo">${use("i-gh", 16)}<span>pingdotgg /</span><b>t3code</b><span class="pubtag">Public</span></div>
      <div class="tabsrow"><span>Code</span><span>Issues 61</span><span>Pull requests 18</span><span class="on">Releases</span></div>
      <div class="notif"><div><b>v0.1.17</b> Thread tabs API, faster sidebar<span>Latest · 2d</span></div><div><b>v0.1.16</b> Harness picker per thread<span>1w</span></div><div><b>v0.1.15</b> Machine load in usage<span>2w</span></div></div></div>`
      : `<div class="s-gh"><div class="repo">${use("i-gh", 16)}<span>pingdotgg /</span><b>t3code</b><span class="pubtag">Public</span></div>
      <div class="tabsrow"><span>Code</span><span>Issues 61</span><span>Pull requests 18</span><span class="on">Releases</span></div>
      <div class="readme"><h1>v0.1.17</h1><p>Threads can now list the browser tabs they opened, and the sidebar renders nested items without a re-layout. Harness versions show in thread details.</p><p style="color:var(--gh-mut)">38 commits to main since v0.1.16 · released 2 days ago</p></div></div>`;
    case "ghi": return `<div class="s-gh"><div class="repo">${use("i-gh", 16)}<span>collinrijock /</span><b>copper</b><span class="pubtag">Private</span></div>
      <div class="tabsrow"><span>Code</span><span class="on">Issues 4</span><span>Pull requests 1</span></div>
      <div class="notif"><div><b>#91</b> Folders pop open after relaunch<span>opened 2d ago</span></div><div><b>#88</b> Lazy tab restore<span>in review</span></div><div><b>#84</b> Arc import misses nested folders<span>opened 1w ago</span></div><div><b>#79</b> Dark mode favicon contrast<span>opened 2w ago</span></div></div></div>`;
    case "arc": return `<div class="s-wk"><div class="bar1"><b>Arc Help Center</b><span>Getting started</span><span>Sidebar</span><span>Spaces</span></div><article><h2>Archived Tabs</h2><div class="by">Updated 3 months ago</div><p>Arc keeps your sidebar tidy by archiving tabs you haven't looked at in a while. Unpinned tabs archive after 12 hours by default; you can change that to a day, a week or a month in Settings.</p><p>Pinned tabs and Favourites never archive. To keep something, pin it or drop it into a folder.</p><p>Archived tabs live in the Library, where you can search them and restore them to your sidebar.</p></article></div>`;
    default: return `<div class="s-gen"><div><b>${esc(host(p.url))}</b><span>${esc(p.url)}</span></div></div>`;
  }
}

export const web = { visit, search, html };
