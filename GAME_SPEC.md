# Game spec

Confirmed rules for the current game. Implementation status and open questions are separate. A bug is not a rule.

## Confirmed rules

### Board and clear

- The board is 10×10.
- The player taps three unfrozen fruits of the same kind. They must form an isosceles right triangle. The right angle may sit on any of the three, and the legs may follow a row, column, or diagonal.
- A successful clear removes fruit whose grid points lie inside or on the triangle. Fruit of other kinds inside the triangle still clear if they are not frozen.
- Frozen fruit is not cleared. Its ice takes the existing hit.
- Score is cleared count × 10 × integer side length × 2 when the triangle is diagonal.
- After three selected fruits, the play UI may show a clear preview. The preview uses the same triangle evaluation as the clear. A preview does not spend a move or change score.
- A successful triangle clear starts at once. There is no forced 520ms preview wait.

### Moves and difficulty

- Endless mode starts with 30 moves.
- A successful triangle clear costs 1 move. Refunds: 3–14 clears refund 0, 15–24 refund 1, 25–39 refund 2, 40 or more refund 3.
- Ordinary refunds do not raise moves above 30. A medkit may raise moves above 30, and a later ordinary refund does not clamp that surplus back to 30.
- Difficulty follows successful triangle clears, not score. Fruit kinds start at 4 and rise to 6. A newly unlocked kind enters only through later refills.
- Unlock order: apple, banana, kiwi, blueberry, grape, orange. There is no seventh fruit.
- Grapes unlock at level 2, after 20 triangle clears. The unlock clear still refills with the previous kinds, so the first grapes appear on a later refill.
- Ice targets rise with level. Ice is a single layer and does not immediately refreeze a cell that was just thawed.
- If the board has no legal triangle, bomb, pistol, or medkit may rescue. If none can be used, auto-shuffle costs 3 moves. If that cost cannot be paid, the run ends.

### Items

- The bar is magnifier, bomb, pistol, medkit. Counts have no cap. A count of 0 stays visible and cannot be used.
- Magnifier highlights the highest-scoring legal triangle, does not clear, and costs no move. The highlight is the real highest-scoring triangle from the current board search.
- Bomb clears the target cell and the surrounding 3×3, including ice and frozen fruit. Score is 10 per cleared fruit. It costs no move, gives no refund, and does not roll a triangle drop. Aiming shows the same 3×3 result the bomb will apply.
- Pistol clears every fruit of the aimed kind, including frozen fruit and its ice. Score is 10 per cleared fruit. It costs no move, gives no refund, and does not roll a triangle drop. Aiming shows the same same-kind result the shot will apply.
- Medkit costs no move. It adds 10 moves, refreshes fruit from the kinds allowed by the current level, keeps ice and score, and does not grant a normal clear reward.
- When moves hit zero and a medkit remains, the medkit releases on its own. The player does not need to tap it. If no medkit remains, the run ends.
- A successful triangle clear rolls one mutually exclusive drop from the cleared-count table. Pity grants one item after 20 successful triangle clears with no item.

### Juice

- Capacity is 200. Each actually cleared fruit adds 1. Triangle, bomb, and pistol clears count. Magnifier, medkit refresh, and auto-shuffle do not.
- Overflow carries to the next cup.
- A finished drink adds 5000 score, whether or not an item drops.
- A finished drink awards an item 50% of the time. The other 50% awards nothing.
- When an item is awarded, the weights are magnifier 50%, bomb 25%, pistol 20%, medkit 5%.
- Triangle-clear drops stay separate from drink rewards.

### Trophies and saves

- Bronze unlocks at 100,000 in one game, silver at 1,000,000, gold at 10,000,000.
- Each tier is awarded at most once per game. Totals accumulate. Reload or re-entry does not award the same game twice.
- Saves keep the run, juice, pending drink rewards, items, and trophies. Continue does not grant the same cup reward again.
- An endless run is written to the save while it is in play, and again when the app is paused, backgrounded, or closed. Continue restores that save. Debug changes still do not write the player save.
- An older save above capacity turns each full cup into a pending reward and keeps the leftover juice.
- An older save that still contains peach or coconut replaces those cells with a remaining fruit from that save's level, and drops peach and coconut from the unlock list. Peach is not restored, and no replacement fruit is added.
- The endless run is saved separately from other local flags. Extra player settings and tutorial completion are not current rules.

### Test mode and debug

- Test mode is opened from home 设置, then 测试模式, in a development build and in the separate test APK. Test boards are not written to the endless save.
- Test mode shows the full test toolbar: edit/play, freeze row, fruit tools, ice, thaw, and item inserts.
- The debug panel is available only in a development build and in the separate test APK. Its changes stay in the current session and do not write the player save or trophy records.
- A development build and the separate test APK have a debug button that awards a trophy for testing. That award stays in the current session.
- A release build hides the debug panel, the test-mode entry, and development logs. Settings in a release build keep exit.

### Presentation helpers that do not change rules

- Clear feedback labels follow cleared count: 3–5 and 6–14 stay quiet or modest, 15–24 show 精彩, 25–39 show 太棒了, and 40 or more show 完美消除. These labels do not change refunds or score.
- There is no first-run tutorial.
- Settings open test mode and exit. Volume sliders, large text, high contrast, animation speed, reduced motion, and tutorial replay are not current settings.
- Achievements and cosmetic collections are not current rules. They stay a design proposal until confirmed.

## Superseded wording

These older prompt lines are not current rules:

- Juice capacity 1000, or 100.
- A finished cup always grants one item.
- Drink rewards listed only as magnifier 50%, bomb 25%, pistol 20%, medkit 5%, with no 50% miss and no 5000 score.
- “200 clears grants 1 item” as the drink rule. The confirmed rule is capacity 200, plus 5000 score, plus a 50% item chance.
- Medkit adds 5 moves.
- A moves-exhausted prompt that waits for the player to tap the medkit.
- Bomb or pistol costs 1 move, or cannot be used at 0 moves because of that cost.
- The seventh fruit is peach, watermelon, lemon, or coconut.
- Shuffle is a player item.
- Juice is visual only and does not change score.
- The later polish layout that reserved a status slot and shrank the board.
- A forced 520ms wait after a valid triangle before the clear starts.
- Separate music and sound volumes, large text, high contrast, animation speed, and reduced motion as player settings.
- A first-run tutorial, including tutorial replay from settings.

## Implementation status

- The confirmed rules above are implemented in config, save restore, and the play UI.
- Blueberries stay fully visible inside their cells. The orange is a front-facing circular cross-section. Coconut is removed.
- Clear previews, drink animation, bomb and pistol aim previews, trophy award, and the trophy room are in the current UI.
- The play layout and full test toolbar match the layout from before the later visual polish. The child at the bottom keeps the original display scale.
- The 10×10 board stays square and keeps layout priority. Board size follows the available play viewport. The juicer, child, and glass scale together in leftover space.
- The debug panel can set juice, queue a drink, set moves to 1, add items, add score, and award a trophy for testing. Those actions do not write the player save.
- A release build hides the debug panel and the test-mode entry. The separate test APK keeps them.

## Open questions

- None held open after the later confirmed drink, medkit, and item-cost rules.
- Visual approval of the blueberry, the circular orange cross-section, spout alignment, drink handoff, and trophy metals still needs a human look. That is a check, not an open rule conflict.
- Achievements and cosmetic collections wait for a later confirmation.
