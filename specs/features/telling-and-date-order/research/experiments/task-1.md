# Task 1: D-53 in the running app

**Date:** 2026-12-28. **Code:** `1fcc557c` (the source at `6702ca5d` is the same; that commit adds documents only).

**How:** `next dev`, Chromium at 1280×800, a made-up Novel project in a temporary projects folder. The Organizer was open on the folder "Characters", which holds one document, "Character Profile". "Item Profile" is a document in another folder. Each step was a real click, and the view was read 2 seconds after the last one.

| View | Clicks on the title "Character Profile" | Then click "Item Profile" in the tree | Result |
|---|---|---|---|
| Card list (Rows None, Columns Order) | 1 (control) | selected | switches to Edit |
| Card list | 2 | selected | **stays on the Organizer** |
| Grid (Rows Status, Columns Order) | 0 (control) | selected | switches to Edit |
| Grid | 1 (control) | selected | switches to Edit |
| Grid | 2 | selected | **stays on the Organizer** |

- Card list: **happens**.
- Grid: **happens**.

In both failing runs the tree and the metadata sidebar showed "Item Profile" while the work area still showed the Organizer on "Characters".

Each row was run once. The cause was not tested here; D-53 gives a reading of the code, which Task 5 tests before fixing.
