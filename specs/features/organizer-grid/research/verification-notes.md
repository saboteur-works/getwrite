# Organizer grid: verification notes

Moved on 2026-12-26 from the developer page `docs/features/organizer-grid.md`
(now [docs/areas/organizer.md](../../../../docs/areas/organizer.md)), in its own
words. They describe the time of writing; the results that came later are in
[experiments.md](experiments.md).

## Status and records

Feature 109. The Organizer can lay its cards out as a grid of rows and columns chosen by field, set a field by dragging a card to a cell, show grouped lists on a phone, and save named arrangements. Spec: `specs/features/organizer-grid.md`. Records: `specs/features/organizer-grid/experiments.md` and `experiments/task-<n>.md`. Writer-facing page: [docs/user/handbook/views/organizer.md](../../../../docs/user/handbook/views/organizer.md). Merged, not yet released.

Device, paired-device and card-cap results are not in this document. They are recorded in `specs/features/organizer-grid/experiments/task-42.md`. This document states no cap figure, and nothing here says Android or a paired device was verified.

## Tests and stories

As recorded: the tests run in jsdom with fakes and say nothing about a browser or a device. The stories were type-checked and linted but not rendered or run under the a11y addon when recorded (`task-37.md`, `task-fixes-post-integration.md`). The phone e2e spec was written and not run when recorded (`task-39.md`). Any later e2e or Storybook run is not recorded in this document.

## Known limits

- Not measured: the first-paint flash of the phone layout (`useViewportTier` reads `matchMedia` after mount), focus after a drop in a real browser, the 360px and 767px layouts in a browser, a real screen reader, colour contrast, and the cost of recomputing the grid model on every render.
