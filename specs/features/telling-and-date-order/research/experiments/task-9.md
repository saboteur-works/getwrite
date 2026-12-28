# Task 9: comparison table and folder narrowing

Base commit: `91f632d7`. Date: 2026-12-28.

## What was built

- A "Compare orders" button (`aria-pressed`) in `TimelineView`. While it is
  pressed, `OrderComparison` takes the chart's place. No work-area view was
  added.
- `OrderComparison` takes `documents` (the project in As written order),
  `folders`, `onSelect` and `className`. It holds the folder chosen, chosen
  with `FolderTreePicker`, whose root option reads "Whole project".
- `buildComparisonRows` (exported from `OrderComparison.tsx`) calls
  `orderByTelling` and `getGapsAsWritten` over the scope alone and returns one
  `ComparisonRow` per document, in As written order. Task 12's lists can read
  the same rows: `chronologicalPlace` is null for an undated document.
- `OrderComparisonTable` columns: "As written", "Document",
  "Chronological order", "Date", "Gap from previous". "back" and "ahead" are
  written beside the chronological place. The date is `formatDisplayDate`.
- A narrowed folder that is no longer in the project is reported in a status
  line, and the whole project is shown.

## For Task 12

- The table is shown at every width, and nothing reads `useViewportTier` yet:
  there are no lines to withhold. Task 12 has to hide its offer of lines when
  the tier is `phone`.

## Behaviour to know

- Switching to the comparison unmounts the chart, so its zoom and
  point-of-view filter start again on return. The folder chosen likewise starts
  again at "Whole project".
- Inside the folder picker's list, focus is marked by the picker's existing
  background fill, not by an outline. The picker was not changed.

## Results (from `frontend/`)

| Check                                                          | Result                |
| -------------------------------------------------------------- | --------------------- |
| `pnpm test:ci OrderComparison` before the component existed    | 1 file failed to load |
| `pnpm test:ci timelineView`, new view cases, before the toggle | 3 failed, 35 passed   |
| `pnpm test:ci OrderComparison`                                 | 15 passed             |
| `pnpm test:ci timeline`                                        | 246 passed in 7 files |
| `pnpm test:ci appShellTimeline structural-aria`                | 13 passed in 2 files  |
| `pnpm typecheck`                                               | exit 0                |
| `pnpm lint`                                                    | exit 0, 0 errors      |

## E2E cases (written, not run)

In `e2e/timeline-view.e2e.spec.ts`, on the story
`workarea-timelineview--comparison`, at 1280×800 and 412×915, light and dark:

- the button, the folder picker and the document names are reached by keyboard
  with a 2px solid outline; a subfolder scope is chosen and left by keyboard;
  Enter and Space select, keep focus and open no dialog;
- heading, name, jump label and stored text are at least 4.5:1 on the painted
  background; the comparison does not scroll sideways; at phone width no lists
  or lines control exists.

## Not verified

- Nothing was seen in a real browser: layout, the phone-width table, focus,
  contrast and dark scheme rest on the E2E cases, which have not run.
- That the app keeps the Timeline open on activation was not tested through
  `AppShell`; the view test shows the host is told before the selection.
- Responsiveness with many documents was not measured.
