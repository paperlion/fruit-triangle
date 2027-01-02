# Known issues

These are observed problems or unverified visuals. They are not game rules.

## Release candidate, not ready for release

- A phone screenshot showed a blank 10×10 board on the installed release APK. Browser checks of the sized-board layout passed. The user's Xiaomi WebView, MIUI large text, elder mode, display zoom, and real-device play were not rechecked here.
- No Xiaomi phone was connected on the packaging machine. Real-device install, one-hour stability, FPS on device, and watched animations on device were not run.
- An API 34 emulator was present without `/dev/kvm`. Screencaps returned a black frame and `mCurrentFocus=null` after System UI ANRs. That emulator run is not a WebView pass.
- Human visual acceptance of fruit drawings, drink wrap, spout alignment, and trophy metals is still required.
- Image, music, and sound assets have no license record in the repository. Authorization is not claimed.

## Needs a human check

- The blueberry and the circular orange cross-section stay from the previous revision. A person should still approve those board drawings.
- The spout mouth sits over the glass center on 430×900, 430×700, and 390×700. A person should still watch a pour after the juicer appliance layout.
- Drink grip reaches for the table glass. Pickup, sip, satisfied hold, and return keep the large juicer glass in the child's hands. The sip, satisfied hold, and return were redrawn so the fingers wrap the glass with gaps between them, and the return keeps the empty glass in the hands. A person should still watch the motion and approve the wrap, including the short screens.
- The held drink glass is painted with the child, so its outline is close to the table glass and not a frame-by-frame copy of `glass-cup.png`. A person should still approve that handoff.
- Bomb and pistol drag previews now show count and score from the real item calculation. A person should still confirm the explosion and shot feel.
- Trophy metals need a human look on a phone-sized screen.
- Clear banners, score popups, and aim previews overlay the board. A person should confirm they do not hide a selected triangle.
- The restored play layout, original child scale, and full test toolbar need a human look on 430×900, 430×700, and 390×700.

## Retired, not bugs

- Peach and coconut are not board fruits. Older saves replace those cells with a remaining fruit.
- The old drink rule that always granted an item is superseded.
- Achievements and cosmetic collections are not missing features. They wait for confirmation.
- The extra player settings, first-run tutorial, forced 520ms preview wait, and later polish layout that shrank the board are retired. They are not missing features.
