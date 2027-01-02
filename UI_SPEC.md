# UI spec

Confirmed presentation rules. Bugs and unverified visuals belong in `KNOWN_ISSUES.md`, not here.

## Confirmed presentation

- The game is a warm cartoon fruit-juice kitchen for a phone portrait screen. Large type, large fruit, large buttons, and high contrast. Readable for older players. No emoji or placeholder art.
- Home, play, pause, settings, new-game confirm, game over, trophy award, and the trophy room share the kitchen scene, palette, lighting, outlines, and the same child.
- Play layout, top to bottom: score and remaining moves, the 10×10 board, four item buttons, juice spout, glass cup, and the child beside the cup.
- The play board keeps the size from before the later visual polish. Score popups, clear banners, and aim previews overlay the board and do not reserve a layout slot that shrinks the board.
- The 10×10 board has layout priority. The board and every cell stay square. Board size comes from the available play viewport. The top bar and item bar may scale. The juicer area uses leftover space and does not squash the board. The juicer, child, and glass share one logical stage and scale together. The glass stays under the spout.
- The child at the bottom of the play screen keeps the original display scale, including during the drink.
- The juicer is a cartoon appliance. The board sits in the fruit container. Item buttons read as appliance controls. The spout sits over the glass center.
- The glass has visible thickness and a liquid surface. The cup level follows cleared fruit / 200. The cup shows no progress number.
- The board stays the visual priority. Fruit sits fully inside its own cell and does not overlap a neighbor. Each fruit has a low-saturation cell color: apple light pink, banana light yellow, blueberry light blue, kiwi light green, orange light orange, grape light purple `#e6d8f0`.
- The whole blueberry stays visible on the board, including its sides and crown. The apple is round with a top dip, stem, and leaf. The orange is a front-facing circular cross-section: a complete circle with radial segments, thin white membranes, a small white center, and an orange peel ring. Grapes stay. Coconut is not on the board.
- Selected fruit uses a dark or gold stroke that does not replace the cell color. Ice is a separate overlay.
- After two same-kind fruits are selected, possible third corners may highlight. After three valid fruits, the triangle and the cells that would clear may stay visible as a preview. The preview uses the same evaluation as the clear. The clear starts immediately. There is no forced 520ms preview wait.
- Bomb aim shows the 3×3 and the real bomb count and score. Pistol aim shows the same-kind cells and the real pistol count and score.
- After a clear, fruit gathers, the juicer runs, juice pours from the spout into the glass, and the cup level follows cleared fruit / 200.
- Clear feedback and score popups sit off the fruit. Tiers follow cleared count: 15–24 精彩, 25–39 太棒了, 40 or more 完美消除.
- A full cup starts the drink, about 3–4 seconds at standard speed: idle blink and breath, notice the full glass, lean, grip the table glass, lift that same large juicer glass, drink while the liquid drops along the tilt, satisfied smile, then return that empty glass under the spout. Hands wrap that glass during lift, sip, satisfied hold, and return, with the fingers curling around the glass and gaps between them. The return keeps the empty glass in the hands until it is set down. An awarded item flies to the bar after the glass is back. The drink does not freeze board settlement.
- Bomb and pistol keep click, drag preview, and their own animations. Bomb uses fuse, range highlight, and explosion. Pistol uses crosshair, same-kind highlight, and the shot animation.
- Medkit shows a heal wash and a floating `+10步`.
- Trophy room is a wooden cabinet with bronze, silver, and gold, their counts, and unlock conditions for unearned trophies. The three metals look metallic.
- Settings open test mode and exit in a development build and in the separate test APK. They do not include volume sliders, large text, high contrast, animation speed, reduced motion, or tutorial replay.
- A release build hides the test-mode entry. Settings then keep exit and return.
- There is no first-run tutorial.
- Test mode shows the full test toolbar, with every tool button visible and usable.
- A development build and the separate test APK may show the debug panel. A release build does not. Debug action buttons, including the trophy test button, stay visible and clickable. The debug panel does not hide those buttons under a tutorial card or below an un-scrolled fold.

## Implementation status

- Kitchen layout, fruit cells, trophy room, drink sequence, item animations, and previews are in the current UI.
- This revision keeps the circular orange cross-section, the unclipped blueberry, the shared spout/glass anchor, and the large juicer glass through the drink.
- The restored play layout, original child scale, and full test toolbar are in the current UI.
- The play board is sized from the available viewport, stays square, and keeps a CSS and JavaScript fallback for older WebView builds.
- A release build hides the debug panel and the test-mode entry. The separate test APK keeps them.

## Open questions

- Human visual check of fruit silhouettes, spout-to-glass alignment, drink handoff, trophy metals, and bomb/pistol drag previews.
- Achievements and cosmetic collections are not part of this presentation until confirmed.
