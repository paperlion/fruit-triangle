# Test plan

## Automated

- `npm test` covers triangle rules, board rules, items, endless moves, juice, saves, trophies, medkit auto-release, drink score and 50% item chance, free bomb and pistol, and peach-to-coconut save migration.
- `npm run simulate` plays endless games.
- `npm run build` builds the production bundle.
- `npm run run_all_tests` runs test, simulate, build, and `export_game_context`.

## Browser checks

Watch the running game. Do not mark a check passed from code alone.

- Home buttons, both new-game confirms, continue, and trophy room.
- New endless board shows apple, banana, kiwi, and blueberry. Grapes appear after the early set.
- Coconut art and cream cell appear when coconut is on the board. An older peach save continues as coconut.
- Test-mode board shows a half-cut orange, a round apple with stem and leaf, and a brown coconut with white flesh. Trophy-room decorations use the same half-cut orange.
- Drink pickup lifts the same large juicer glass. The sip shows that glass at the mouth with a lower liquid level. Satisfied hold and return keep that same empty glass.
- Selected fruit stroke, ice overlay, and juice fill against capacity 200.
- Pour leaves the spout and enters the glass, with the spout over the glass center.
- Drink pickup, sip, and return use the same large glass. A finished drink shows +5000. An item flies in only when one is awarded.
- Medkit auto-release at 0 moves ends with restored moves and a lower medkit count.
- Bomb and pistol leave moves unchanged. Drag shows the item following the pointer, bomb range, and pistol same-kind highlight. Explosion and shot animations play before settle.
- Dev debug panel can set up juice, drink, moves, items, score, and coconut without changing the stored endless save.

## Animation audit

Watch the running game. Record what was seen. Do not treat a screenshot-only pass as a finished human approval.

- Triangle clear: slice or gather, juicer run, pour from the spout into the glass, then gravity and refill.
- Drink: notice, pickup of the same full glass, sip while the level falls, satisfied hold of the empty glass, return of that glass to the table, then an awarded item flies to the bar.
- Bomb: drag follower, 3×3 range, explosion, then settle. Moves stay the same.
- Pistol: drag follower, crosshair, same-kind highlight, shot, then settle. Moves stay the same.
- Medkit: heal wash and `+10步`. At 0 moves a remaining medkit releases on its own.
- Spout, stream, and glass share one center on 430×900, 430×700, and 390×700.

## Not automated

Animation timing, hand alignment, coconut drawing approval, and spout alignment need a watched browser check.
