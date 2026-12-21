# Hegemon v3: agents hit you up, you watch less

New experiment on top of the v2 winner. BRIEF.md and BRIEF-v2.md contracts still hold.

## Goal (Collin, 2026-12-20, after Theo's "Everything I Hate About T3 Code")
Theo at 12:00: "I don't think a thread where you see every step that your agents take is the right solution here. I think my agents actually need a hit-up-Theo tool. So instead of responding in the final message block before it sends end turn, the agents need a way to separately message you."

Collin: "We need to see what agents are doing less and allow them to hit you up better, so maybe an easy prompt pop-up to dictate and respond when an agent needs feedback or a human intervention for browser use."

Pass condition: the council gives ≥9 on every category, including the new category 8.

## The model
**Ask.** An agent can message you separately from its turn: `ask({ chat, kind, text, options, tab })`.
- `kind: "question"`: it needs a decision or feedback. It may carry 1–3 suggested answers.
- `kind: "browser"`: its browser use hit something only you can do (sign-in, 2FA, captcha, payment, a choice it shouldn't make). It names the tab and pauses there, and keeps working on anything else it can.

**Answering.** Wherever you are (a web page, another chat, another Space), the ask reaches you without taking keyboard focus. You can answer in at most two actions by click, keyboard or voice:
- pick a suggested answer;
- type a reply and press Enter;
- dictate: hold ⌥Space (or press the mic), talk, see the words appear, then send.
- "Later" puts it away without losing it. "Open chat" goes to the chat.

**Browser hand-off.** "Take over" brings that tab to the front with you in control and a clear "Hand back to <agent>" control, with an optional typed or dictated note. "Skip this step" tells the agent to carry on without it. Both are one action and both can be undone until the agent has moved on.

**See less.** A chat shows what matters by default: your messages, the agent's asks and its updates or results. The steps (tool calls, edits, searches) fold into one quiet line such as "Worked 6 min · 14 steps", which opens on demand. The choice is remembered per chat. Nothing but an ask interrupts you: no step notifications and no "done" pop-ups (a finished chat just shows its normal done state in the column).

**Never lost.** Every pending ask is counted in the Space header's "N need you" and on its row. Later, Esc, switching Space or reloading never drops one.
- An ask belongs to its chat and travels with it. Moving, pinning or nesting the chat keeps the ask. Closing or settling the chat takes its asks out of the count, and reopening or restoring brings them back.
- An existing chat that is waiting on you (the seeded "needs you" chats) is simply a chat with a pending ask. Its old inline quick replies become that ask.

## Contract additions (the harness relies on these)
- `window.__agent.ask({ chat, kind, text, options, tab })` raises an ask and returns its id. `chat` is a chat row id.
- At first load, Space 1 has at least one pending ask (from the seeded waiting chat). It is shown collapsed, not as an open pop-up.
- `[data-ask]`: the ask UI when one is presented. It contains the question text and names the chat.
- Inside it: `[data-ask-option]` buttons, `[data-ask-reply]` (text input), `[data-ask-mic]` (button with `aria-pressed`), `[data-ask-later]`, `[data-ask-open]`. For `kind: "browser"` also `[data-ask-takeover]` and `[data-ask-skip]`.
- `[data-ask-count]`: a visible element whose text includes the number of pending asks in the current Space.
- ⌘J or Ctrl+J presents the next pending ask from anywhere and puts focus in `[data-ask-reply]`. Esc is the same as Later.
- An ask arriving never moves `document.activeElement`. It is announced through an `aria-live` region.
- Answering (option click, or text plus Enter) appends a `[data-msg]` with that text to the ask's chat, clears that chat's waiting state and lowers the count.
- Dictation: pressing `[data-ask-mic]` (or holding Alt+Space) sets `aria-pressed="true"`. `window.__dictate(text)` feeds recognised words into `[data-ask-reply]` while listening. Pressing the mic again stops.
- Take over: `[data-ask-takeover]` makes the ask's tab current and shows `[data-handback]`. Clicking `[data-handback]` resolves the ask and hides the control.
- Steps: in a chat, `[data-step]` elements are not visible by default. `[data-steps-toggle]` shows and hides them and reflects state in `aria-expanded`.
- Reduced motion: the listening state has no running animation.

## Rubric
Categories 1–7 as before, plus:

8. **Attention.**
   - By default you see outcomes, not steps, and can still get to the steps in one action.
   - An ask reaches you anywhere without stealing focus or covering what you're doing.
   - You can answer in ≤2 actions by click, keyboard or voice, and dictation feels trustworthy (you see the words, you can fix them, nothing sends by surprise or it can be undone).
   - Browser hand-off and hand-back are obvious and reversible.
   - No ask is ever lost, and nothing else interrupts.

## Test
`./run3.sh variants/<X>` runs the v1 and V2 flows plus the W flows in v3-flows.mjs.

## Budget
≤3 build rounds, 3 Opus workers in round 1, council until pass, at most 5 rounds.
