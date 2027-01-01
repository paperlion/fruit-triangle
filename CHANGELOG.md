# Changelog

## Unreleased

- Added triangle, bomb, pistol, and magnifier previews that use the same calculations as the real clears.
- Stretched the drink to about 3–4 seconds: notice, lean, grip, lift, sip with falling liquid, satisfied hold, and return. Grip reaches for the table glass. Pickup, sip, satisfied hold, and return keep that large juicer glass in the child's hands.
- Showed the juicer as a cartoon appliance, thickened the glass, and added a liquid surface.
- Placed the spout mouth over the glass center, and moved clear banners, score popups, and aim previews into the slot between the board and the item bar.
- Added clear-count banners for 精彩, 太棒了, and 完美消除 without changing refunds or score.
- Added separate saved music and sound volumes, large text, high contrast, animation speed, reduced motion, and a skippable first-run tutorial.
- Unified menu, pause, settings, trophy award, and trophy room styling. Trophy metals use a metallic finish.
- Added ART_STYLE_GUIDE.md and a P2 design proposal for achievements and cosmetics. Those collections are not built.
- Added a 10000-game fixed-seed balance simulation. Balance numbers were not changed.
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
- Pickup, sip, satisfied hold, and return show the child's hands wrapping the large juicer glass. The sip glass sits at the mouth, and the liquid line steps down from the full pickup glass. Short screens enlarge that held glass so the grip and the falling liquid stay readable.
- Restored the drink sequence so the child lifts the large juicer glass, drinks while the liquid drops, and returns that same empty glass under the spout.
- Redrew the sip, satisfied hold, and return so the fingers wrap the large glass instead of reading as one block. The return frame keeps the empty glass in the child's hands.
- Widened the finger gaps on the sip, satisfied hold, and return so each finger stays separate while the glass is held, including on short screens.

## 2026-12-31

- Medkit auto-releases when moves hit zero and restores 10 moves.
- A finished drink adds 5000 score and awards an item 50% of the time.
- Bomb and pistol cost no move.
- Juice capacity is 200.

## Earlier on this branch

- Kitchen restyle, fruit cells, drink cycle, trophy room, test mode, pistol and medkit, and endless moves.
