# UI spec

Confirmed presentation rules. Bugs and unverified visuals belong in `KNOWN_ISSUES.md`, not here.

## Confirmed presentation

- The game is a warm cartoon fruit-juice kitchen for a phone portrait screen. Large type, large fruit, large buttons, and high contrast.
- Home, play, and the trophy room share the kitchen scene, palette, and the same child.
- Play layout, top to bottom: score and remaining moves, the 10×10 board, four item buttons, juice spout, glass cup, and the child beside the cup.
- The board stays the visual priority. Fruit sits fully inside its own cell. Each fruit has a low-saturation cell color: apple light pink, banana light yellow, blueberry light blue, kiwi light green, orange light orange, grape light purple `#e6d8f0`, coconut light cream `#f3ead8`. The coconut label is 椰子.
- Apple, orange, and coconut stay easy to tell apart by shape. The apple is round with a top dip, stem, and leaf. The orange is a half cut with orange flesh, a white center, and radial segments. The coconut is a brown shell opened to white flesh.
- During pickup, sip, satisfied hold, and return, the child's hands grip the glass. Pickup shows a full glass. The sip shows the liquid lower in that same glass.
- Selected fruit uses a dark or gold stroke that does not replace the cell color. Ice is a separate overlay.
- The spout, juice stream, and glass share one horizontal anchor at the glass center.
- After a clear, fruit gathers, the juicer runs, juice pours from the spout into the glass, and the cup level follows cleared fruit / 200. The cup shows no progress number.
- A full cup starts the drink: the child faces the cup, picks up that same glass, drinks while the level falls, looks satisfied, and puts the empty cup back. An awarded item flies to the bar after the glass is back.
- Bomb and pistol keep click, drag preview, and their own animations. Bomb uses fuse, range highlight, and explosion. Pistol uses crosshair, same-kind highlight, and the shot animation.
- Medkit shows a heal wash and a floating `+10步`.
- Trophy room is a wooden cabinet with bronze, silver, and gold, their counts, and unlock conditions for unearned trophies.
- Test mode tools stay usable without being the endless play layout.
- A development build may show the debug panel. Production play does not.

## Implementation status

- Kitchen layout, fruit cells, trophy room, drink sequence, and item animations are in the current UI.
- This revision adds coconut art and a shared spout/glass anchor, and expands the dev debug panel.

## Open questions

- Human visual check of coconut on the board, fruit silhouettes, spout-to-glass alignment, drink handoff, and bomb/pistol drag previews.
