| Round | Variant | Hypothesis | Checks | Hegemon read | Kept |
| --- | --- | --- | --- | --- | --- |
| 0 | baseline | static v3 mockup | see evidence/baseline | fails interaction by construction | — |
| 1 | A | faithful Copper (v3 as built) | 28/28 | polished, closest to mockup | council R1 |
| 1 | B | page-first: thread as document, tab cards, inspector sheet | 28/28 | most distinctive thread page | council R1 |
| 1 | C | one field: URL/search/ask + agent picker, keyboard column, hover cards | 28/28 | richest interaction | council R1 |
| 1 | council | R1 scores (MIN per variant, Astra/Opus/Gemini) | A 8/7/7 · B 8/6/6 · C 8/8/7 | unanimous pick: C | C carried forward as C2 |
| 2 | C2 | fix all 12 R1 blockers + nits on C | 28/28, probe 50/50 | verified sheet: waiting text, overlay, empty Space | council R2 |
| 2 | council | R2 C2 scores Astra/Opus/Gemini MIN | 8 / 9 / 9 | Astra: stale field after ⌘W, hover card offscreen at 390px | fix → C3 |
| 3 | C3 | fix Astra R2 blockers + 10 nits | 28/28, probe 72/72 | — | council R3 |
| 3 | council | R3 C3 MIN Astra/Opus/Gemini | 9 / 9 / 9 | consensus pass | final |
| 4 | final | C3 + context menu, swipe Spaces, council nits | 28/28, probe 93/93 | hidden flows checked below | shipped |
| v2-0 | final (v1 winner) | baseline for v2 | v1 28/28, V2 flows fail | — | start point |
| v2-1 | V2A | Arc literally, project-bound folders | 44/44, probe 33/33 | — | council v2 R1 |
| v2-1 | V2B | kindless items, split any two, ⌘[ ⌘], aging rows | 44/44, probe 73/73 | — | council v2 R1 |
| v2-1 | V2C | pinned folders are projects, rebind by drag, first-send chooser | 44/44, probe 59/59 | — | council v2 R1 |
| v2-1 | council | v2 R1 MIN per variant (Astra/Opus/Gemini) | V2A 8/8/9 · V2B 8/7/7 · V2C 8/8/7 | unanimous pick V2C | → V2C2 |
| v2-2 | V2C2 | fix 9 blockers + grafts + nits | 44/44, probe 110/110 | — | council v2 R2 |
| v2-2 | council | v2 R2 V2C2 MIN Astra/Opus/Gemini | 8 / 8 / 8 | 6 blockers: blank-parent orphan, dead split after settle, ⌘[ ⌘] in split, pinchip overlap, Settle on pinned, caption clipped | → V2C3 |
| v2-3 | V2C3 | fix 6 R2 blockers + nits | 44/44, probe 144/144 | — | council v2 R3 |
| v2-3 | council | v2 R3 V2C3 MIN Astra/Opus/Gemini | 8 / 8 / 8 | blockers: reopen overwrites bookmark; fav kids sectionless (Astra; 2 accepted); ⌘D round trip loses folder; split from blank crashes | → V2C4 |
| v2-4 | V2C4 | fix 4 R3 blockers + nits + reverse-path fuzz | 44/44, probe 182/182, fuzz 5/5 (V2C3: 4/5 seeds fail) | — | council v2 R4 |
| v2-4 | council | v2 R4 V2C4 MIN Astra/Opus/Gemini | 8 / 8 / 8 | 3 restore bugs: undo vs later child, ⌘D loses pinnedUrl, keys to moved folder orphan items | → V2C5 (structural fix) |
| v2-5 | V2C5 | structural place()/reconcile() for all restore paths + bigger fuzz | 44/44, probe 193/193, fuzz 10/10 (V2C4 6/10 fail) | — | council v2 R5 (final) |
| v2-5 | council | v2 R5 V2C5 MIN Astra/Opus/Gemini | 7 / 8 / 9 | FAIL after 5 rounds. Left: main view not redrawn when the open page is re-parented (draft sent to wrong chat); pin Undo reverts unrelated navigation | handed to Collin |
| v2-6 | Collin | approved 1 extra round after the R5 fail | — | — | → V2C6 |
| v3-0 | — | new experiment: agents hit you up, you watch less (Theo video 8m89zd891xo @12:00 + Collin) | BRIEF-v3.md, v3-flows.mjs (W1–W10), run3.sh | mock: ~/plans/copper-code-mockup/v4-*.png | waits on V2C6 as the base |
| v2-6 | V2C6 | re-render main after every move; scoped Undo; 3 new fuzz invariants | 44/44, probe 204/204, fuzz 10/10 (V2C5 0/10) | — | council v2 R6 (extra) |
| v3-1 | V3A | the card: floating ask card + pill, dictate into reply, take over/hand back | run3 59/59, v2 probe 204/204, asks 175/175, fuzz 5/5; carry-over 10/10 | — | council v3 R1 |
| v3-1 | V3B | the field answers: ask strip under the one field, no pop-up | run3 59/59, v2 probe 204/204, asks 175/175, fuzz 5/5; carry-over 10/10 | — | council v3 R1 |
| v3-1 | V3C | walkie-talkie: hold ⌥Space anywhere, auto-send after 3 s with Undo | run3 59/59, v2 probe 204/204, asks 152/152, fuzz 5/5; carry-over 10/10 | — | council v3 R1 |
| v2-6 | council | v2 R6 V2C6 MIN Astra/Opus/Gemini | 8 / 8 / 8 | FAIL (extra round). R5 bugs fixed; 9 new edge bugs → V2C6-carryover-bugs.md, folded into the v3 workers. Categories 1,2,3,5,6 at 9+ from all three; 8s are interaction edge cases | v2 closed without a pass |
| v3-1 | council | v3 R1 MIN per variant (Astra/Opus/Gemini) | V3A 8/7/8 · V3B 7/7/7 · V3C 7/8/8 | picks: Astra V3A, Opus V3C, Gemini V3C → V3C. Astra objects to auto-send as default | → V3C2 |
| v3-2 | V3C2 | fix 5 blockers + 8 grafts; confirm asks never auto-send; no invented speech | run3 59/59, v2 probe 204/204, asks 261/261, fuzz 5/5, 11/11 mutants caught | — | council v3 R2 |
| v3-2 | council | v3 R2 V3C2 MIN Astra/Opus/Gemini | 8 / 8 / 9 | Astra: second takeover loses first hand-back note; rejects auto-send default (2nd round, disputed → Collin). Opus: ⌘Z from composer undoes typing not the reply; rename button while driving | → V3C3 |
| v3-3 | V3C3 | fix R2 blockers + bugs; Collin: Enter sends by default (auto-send opt-in) | run3 59/59, v2 probe 204/204, asks 330/330 in both modes, fuzz 5/5 each | — | council v3 R3 |
| v3-3 | council | v3 R3 V3C3 MIN Astra/Opus/Gemini | 8 / 9 / 9 | Astra: Open chat + Enter answers the wrong (oldest) ask, final with no Undo; Undo after picking an answer loses the typed draft | → V3C4 |
| v3-4 | V3C4 | composer names the ask it answers; Undo restores the prior draft; 6 bugs + nits | run3 59/59, v2 probe 204/204, asks 415/415 both modes, fuzz 5/5 each; repro: V3C3 fails, V3C4 passes | — | council v3 R4 |
| v3-4 | council | v3 R4 V3C4 MIN Astra/Opus/Gemini | 8 / 8 / 9 | 3 draft-loss paths, all through the new composer "Answering" chip (Open chat over a draft; composer ends a drive; ⌘Z after dictation wipes the composer) | → V3C5: delete composer-answers, one place to answer |
| v3-5 | V3C5 | delete composer-answers: one place to answer; per-box undo; one text per browser ask | run3 59/59, v2 probe 204/204, asks 479/479 both modes, fuzz 5/5 each, 21/21 mutants; repro: V3C4 fails 5, V3C5 passes 5 | hegemon found + fixed R5-a before council | council v3 R5 (final) |
| v3-5 | council | v3 R5 V3C5 MIN Astra/Opus/Gemini | 9 / 9 / 9 | PASS: every member ≥9 on all 8 categories, no blockers | final polish → final-v3 |
| v3-5 | hidden | hidden-v3: V3C 2/6 → V3C5 6/6 · hidden-v2: V2C6 4/4, V3C5 4/4 · hidden-v1: V2C6 3/4, V3C5 3/4 (H2 "Pin adds a favourite tile" fails on both: Pin now means the Pinned section) | not worse than baseline | adopted |
| v3-6 | final-v3 | V3C5 + 13 non-blocking council bugs and nits | run3 59/59, v2 probe 204/204 (rerun by hegemon), asks 544/544 both modes (worker), fuzz 5/5 each; hidden-v3 6/6, hidden-v2 4/4, hidden-v1 3/4 (same as V2C6) | not re-scored by the council | shipped as the design |
