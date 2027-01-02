# Test plan

## Automated

- `npm test` covers triangle rules, board rules, items, endless moves, juice, saves, trophies, medkit auto-release, drink score and 50% item chance, free bomb and pistol, save migration that removes peach and coconut, clear previews, clear-count banners, and emotion order.
- `npm run simulate` plays a short endless sample.
- `npm run simulate_balance` plays at least 10000 fixed-seed games and writes a balance report. It does not change balance numbers.
- `npm run build` builds the production bundle.
- `npm run test:browser` opens a development build at 430×900, 430×700, and 390×700. It fails if required buttons are missing, covered, outside the viewport, or not clickable; if a valid triangle waits before the clear starts; if a clear, bomb, or pistol animation does not finish; or if the board jumps in size. It also checks the full test toolbar, the debug action buttons, and the trophy test button.
- `npm test` also covers square board sizing from the smaller available side.
- `npm run test:layout` opens a development build at 320×568, 360×640, 360×800, 393×873, 412×915, and 430×932, with DPR 1/2/3, larger font, a simulated missing `aspect-ratio`, and a zoomed page. It fails if the board is not square, if any of the 100 cells is missing or overlapping, if item buttons cannot be clicked, if a mapped triangle or bomb drag misses the board, if the pour mouth is not over the glass, or if the page scrolls or clips the HUD, child, juicer, or glass.
- `npm run run_all_tests` runs test, simulate, build, browser regression, layout compatibility, and `export_game_context`.
- `npm test` also covers the development/test/release debug-tool flags.
- `npm run android:pipeline` builds the release and test web bundles, checks that a release preview hides the debug panel and test entry, checks that a test preview keeps them, checks save and restore on the preview, and packages the Android APK and AAB when the SDK and signing files are present. It records `adb devices`. It does not treat a missing phone as a device pass.

## Browser checks

Watch the running game. Do not mark a check passed from code alone.

- Home buttons, both new-game confirms, continue, settings, and trophy room.
- New endless board shows apple, banana, kiwi, and blueberry. The whole blueberry stays visible. Grapes appear after the early set.
- An older save that contains peach or coconut continues with a playable board and no peach or coconut.
- Test-mode board shows a circular orange cross-section, a round apple with stem and leaf, and no coconut.
- Test mode shows the full test toolbar. Every tool button is visible and clickable at 430×900, 430×700, and 390×700.
- Selecting three valid fruits starts the clear immediately, without a forced 520ms preview wait.
- Bomb and pistol aim show the real cells, count, and score. Moves stay unchanged. Drag still shows the range and plays the item animation.
- Drink grip reaches for the table glass. Pickup lifts that same large juicer glass. Hands wrap that glass. The sip shows that glass at the mouth with a lower liquid level. Satisfied hold and return keep that same empty glass in the hands, with the same wrapping grip.
- Selected fruit stroke, ice overlay, and juice fill against capacity 200.
- Pour leaves the spout and enters the glass, with the spout over the glass center.
- A finished drink shows +5000. An item flies in only when one is awarded.
- Medkit auto-release at 0 moves ends with restored moves and a lower medkit count.
- Settings open test mode and exit in a development build and in the test APK. A release build hides the test-mode entry. Volume sliders, large text, high contrast, animation speed, reduced motion, and tutorial replay are absent.
- After an endless run, continue restores the board, juice, items, and score, including after a reload.
- There is no first-run tutorial card.
- Trophy award does not cover the board for long. Trophy room shows the wood cabinet and metallic bronze, silver, and gold.
- Dev debug panel can set up juice, drink, moves, items, score, and a test trophy without changing the stored endless save. Debug action buttons stay visible and clickable without a tutorial cover, including at 430×700 and 390×700.

## Animation audit

Watch the running game. Record what was seen. Do not treat a screenshot-only pass as a finished human approval.

- Triangle clear: slice or gather, juicer run, pour from the spout into the glass, then gravity and refill. The clear starts without a forced preview wait.
- Drink: idle blink, notice, lean, grip of the table glass, lift of that same full large glass, sip while the level falls along the tilt, satisfied hold of the empty glass, return of that glass to the table, then an awarded item flies to the bar.
- Bomb: drag follower, 3×3 range, count and score preview, explosion, then settle. Moves stay the same.
- Pistol: drag follower, crosshair, same-kind highlight, count and score preview, shot, then settle. Moves stay the same.
- Large clear of 15 or more shows the matching banner without covering fruit.
- Medkit: heal wash and `+10步`. At 0 moves a remaining medkit releases on its own.
- Trophy award and trophy room.
- Spout, stream, and glass share one center on 430×900, 430×700, and 390×700.
- The child at the bottom keeps the original display scale on those three viewports.

## Not automated

Animation timing, hand alignment, fruit drawing approval, spout alignment, and trophy metal approval need a watched browser check.
