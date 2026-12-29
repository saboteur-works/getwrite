# Task 7: Timeline "No date" group

Base commit: `046d9344`.

## What was built

- `TimelineView` takes As written order from `resolveSmartFolderSource` and the
  undated documents from `orderByTelling(…, "storyDate").undated`. No second
  ordering was written.
- `TimelineNoDate` is a region named "No date". `Timeline` draws it whenever it
  is given `undated`, also when the list is empty; a caller that gives no list
  gets no group, so "none" is never claimed for data that was not supplied.
- It sits above the time axis, outside the axis's scroll container, with its own
  scroll and a height of at most `min(30vh, 220px)`.
- A stored value not understood reads "<stored>, not understood" inside the
  document's button.
- Activation calls the host's `onSelectItem`, then selects. No panel is opened.
  A date panel already open for a chip stays open.
- The panel's tie sentence now ends "follow As written".
- `AppShell.tsx` is unchanged: the group uses the same `onSelectItem` call as
  the chips.

## Results (from `frontend/`)

| Check | Result |
| --- | --- |
| `pnpm test:ci timeline` before the implementation | 23 failed, 220 passed |
| `pnpm test:ci timeline` | 243 passed in 7 files |
| `pnpm test:ci appShellTimeline structural-aria` | 13 passed in 2 files |
| `pnpm typecheck` | exit 0 |
| `pnpm lint` | exit 0, 0 errors |

## E2E cases (written, not run)

In `e2e/timeline-view.e2e.spec.ts`, on the story
`workarea-timelineview--no-date-group`, at 1280×800 and 412×915, light and dark:

- the group and its documents are wholly in view, stay put when the axis is
  scrolled to its end, and their text is at least 4.5:1 on the painted
  background;
- Tab from "Zoom in" reaches the first document with a 2px solid outline; Enter
  and Space select, keep focus and open no dialog.

## Seen while working, not changed

`styles/getwrite-utilities.css` sets `--timeline-bg: var(--color-gw-chrom2)`.
A search of `styles/` found `--color-gw-chrome2` defined and no
`--color-gw-chrom2`. What that does on screen was not observed. The contrast
case reads the nearest ancestor that paints a background.

## Not verified

- Nothing was seen in a real browser: layout, focus ring, contrast and dark
  scheme rest on the E2E cases above, which have not run.
- That the app keeps the Timeline open on activation was not tested through
  `AppShell`; the component test shows the host is told before the selection.
