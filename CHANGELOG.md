# Changelog

## Unreleased

- Kept the whole blueberry visible on the board. The fruit image itself was clipped on the left and right, so the sides of the berry were cut off.
- Redrew the orange as a front-facing circular cross-section with radial segments, white membranes, a small white center, and a peel ring.
- Removed coconut. Peach is not restored, and no replacement fruit was added. Older saves that contain peach or coconut replace those cells with a remaining fruit for that level.
- Recorded the current rules in AGENTS.md, GAME_SPEC.md, UI_SPEC.md, and TEST_PLAN.md.
- Added `npm run export_game_context` and `npm run run_all_tests`.
- Renamed the seventh fruit from peach to coconut, with coconut art and save migration from older peach saves.
- Aligned the spout, juice stream, and glass on one center anchor.
- Expanded the development debug panel. Debug changes do not write the player save.
- Tuned the drink handoff so the full glass is lifted, drained at the mouth, and returned empty. An awarded item flies in after the glass is back on the table.
- Moved the short-screen satisfied glass onto the child's hands at 430×700 and 390×700.
- Recorded the watched animation audit in TEST_PLAN.md. Older drink, medkit, and item-cost wording stays in GAME_SPEC.md as superseded.
- Redrew the orange as a half cut, clarified the apple silhouette, and updated kitchen decorations to that orange art.
- Pickup, sip, satisfied hold, and return now show the child's hands gripping the glass, with the sip juice lower than the full pickup glass.
- Restored the drink sequence so the child lifts the large juicer glass, drinks while the liquid drops, and returns that same empty glass under the spout.

## 2026-12-31

- Medkit auto-releases when moves hit zero and restores 10 moves.
- A finished drink adds 5000 score and awards an item 50% of the time.
- Bomb and pistol cost no move.
- Juice capacity is 200.

## Earlier on this branch

- Kitchen restyle, fruit cells, drink cycle, trophy room, test mode, pistol and medkit, and endless moves.
