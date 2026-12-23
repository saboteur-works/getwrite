# Open follow-ups

### FU-12: Leave the unused image library out of the desktop app

- Feature: signed-desktop-builds
- What: remove `sharp`'s platform binaries and `libvips` from the packaged app in `electron/scripts/after-pack.cjs`. Next copies them into the standalone server, and image optimization is off (`images.unoptimized` in `frontend/next.config.mjs`), so nothing should load them. `libvips` is LGPL-3.0 and ships with no licence text. If they stay, their notices have to be added.
- Why deferred: found by the npm licence check; it changes what the desktop app contains, so it needs the owner's approval and a run of the packaged app.
- Raised: 2026-12-22
