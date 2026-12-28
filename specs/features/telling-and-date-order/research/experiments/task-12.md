# Task 12: comparison lists and lines

Base commit: `66eda491`. Date: 2026-12-28.

## What was built

- `OrderComparisonLists`: "As written" on the left, "Chronological order" on
  the right with a "No date" group under it (always shown), and an SVG of lines
  between them, `aria-hidden`, one line per dated document.
- `OrderComparison` shows the lists first, with "Lists" and "Table" buttons
  (`aria-pressed`) between the heading and the folder picker. At the `phone`
  tier it shows the table only and neither button.
- Activating a place calls `onSelect`, marks the document's other place
  (`aria-current`, a dashed outline and fill, and a thicker line), moves focus
  to it and scrolls it into view (`block: "nearest"`). Activating that one
  leads back. An undated document's two places are "As written" and "No date".
- The scroll is animated unless `.gw-reduced-motion` is on the root or the
  system asks for reduced motion.
- Document names are `--text-gw-body` (14px), in the lists and the table.
- Story `FiveHundredDocuments`: 500 documents, 25 undated.

## Choices to check

- **Focus moves to the other place.** SR-28 asks for the other place to be
  marked and in view; SR-8 asks that each place "lead to" the other by
  keyboard. Focus left on the first place would be off screen after the scroll.
  Activation in the table still keeps focus where it was.
- **SR-9, "the same information".** Read as: every FR-290 datum is in the two
  lists, taken together. "As written" items carry place, name, jump,
  chronological place or "No date", date or stored text, gap and measured-from.
  "Chronological order" and "No date" items carry name, place as written, date
  or stored text and jump; they do not repeat the gap, which is a step as
  written. No datum is left out of the lists.

## Results (from `frontend/`)

| Check                                              | Result                |
| -------------------------------------------------- | --------------------- |
| `pnpm test:ci OrderComparison`, before the lists   | 31 failed             |
| `pnpm test:ci OrderComparison`                     | 34 passed             |
| `pnpm test:ci timeline appShellTimeline structural-aria` | 253 passed in 8 files |
| `pnpm typecheck`                                   | exit 0                |
| `pnpm lint`                                        | exit 0, 0 errors      |

Three cases in `tests/timelineView.test.tsx` read the table, so they now choose
"Table" first. That file is not in the task's list.

## Timings with 500 documents

Measured in jsdom under Vitest on an Apple M4 Pro, five passes in one process,
with a throwaway test that was then removed. jsdom does no layout, paint or
scrolling and measures every box as zero, so these are React render and DOM
work only. They say nothing about responsiveness in a browser.

| Step                            | First pass | Passes 2 to 5 |
| ------------------------------- | ---------- | ------------- |
| First render of the lists       | 203 ms     | 83 to 101 ms  |
| Activating a place              | 12 ms      | 7 to 18 ms    |
| Switching from lists to table   | 95 ms      | 46 to 60 ms   |

## E2E cases (written, not run)

In `e2e/timeline-view.e2e.spec.ts`, at 1280×800:

- Task 9's two comparison cases now reach and choose "Table" on the desktop
  width;
- on `timeline-ordercomparison--five-hundred-documents`, light and dark: 14px
  names, text contrast, no sideways scroll, a line's ends level with its names;
  pointer travel to an off-screen place and back, with the mark and its
  contrast; keyboard travel with a 2px solid outline on the place reached.

## Not verified

- Nothing was seen in a real browser: layout, the lines, focus, contrast, dark
  scheme and the scroll rest on the E2E cases, which have not run.
- Responsiveness with 500 documents in a browser, including measuring 950 line
  ends and drawing 475 lines, was not measured.
- Storybook's accessibility add-on was not run; axe ran in jsdom, without its
  colour-contrast rule.
- At phone width the first render uses `useViewportTier`'s starting value,
  "desktop", until its effect runs.
