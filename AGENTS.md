# Agent workflow

Read this file before changing the fruit-triangle game.

## Permanent workflow

1. Read `GAME_SPEC.md`, `UI_SPEC.md`, `TEST_PLAN.md`, `CHANGELOG.md`, and `KNOWN_ISSUES.md`.
2. Compare the new request with those docs and with the current code, config, assets, tests, and git history. Do not assume an older prompt still matches the project.
3. Confirm the scope. Later confirmed rules win. Older wording that disagrees is superseded, not an open conflict, once a later user decision has settled it.
4. Update the requirement docs before or with the code change. Keep confirmed rules separate from implementation status and open questions. Do not write a bug as an official rule.
5. Implement only the confirmed scope. Do not drop a feature just because a new prompt omitted it. Do not restore a retired rule.
6. Update tests for the changed behavior.
7. Run the full regression pipeline: `npm run run_all_tests`.
8. Update `CHANGELOG.md` and `KNOWN_ISSUES.md`.
9. Run `npm run export_game_context`.
10. Report what changed, what was verified in the running game, and what still needs a human check. Do not mark an animation or layout check as passed unless the running game was watched.

## Current confirmed rules

- Juice capacity is 200 cleared fruits.
- A finished drink adds 5000 score and awards an item 50% of the time. When an item is awarded, the weights are magnifier 50%, bomb 25%, pistol 20%, medkit 5%.
- When moves hit zero, a remaining medkit releases on its own and restores 10 moves.
- Bomb and pistol cost no move.
- Grapes stay in the fruit set and appear after the early fruit set.
- The fruit set is apple, banana, kiwi, blueberry, grape, and orange. Coconut is removed. Peach is not restored. Older saves that contain peach or coconut replace those cells with a remaining fruit.
- The orange stays a front-facing circular cross-section. Blueberries stay unclipped inside their cells.
- Drink animation uses the large juicer glass, and the child's hands hold that glass.
- Keep the play layout, original child display scale, and full test toolbar from before the later visual polish. Do not restore the polish layout that shrank the board.
- The 10×10 board has layout priority. The board and every cell stay square. Size the board from the available play viewport. Scale the top bar and item bar as needed. The juicer area uses leftover space and must not squash the board. The juicer, child, and glass share one logical stage and scale together. The glass stays under the spout.
- A successful triangle clear starts immediately. Do not add back a forced 520ms preview wait.
- Do not restore the extra player settings or the first-run tutorial.
- Keep bomb and pistol drag range and their own animations.
- A development build has a separate debug button that awards a trophy for testing. Debug action buttons and test toolbar buttons must stay visible and clickable.
- A release build hides the debug panel, the test-mode entry, and development logs. The separate test APK may keep those tools, including 发奖杯.
- Gameplay balance numbers stay unchanged unless a later confirmation changes them.
- Achievements and cosmetic collections stay a design proposal until confirmed.

## Commands

```bash
npm install
npm run dev
npm test
npm run build
npm run run_all_tests
npm run export_game_context
npm run android:pipeline
```
