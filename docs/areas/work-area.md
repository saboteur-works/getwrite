# Work area: the Timeline's "No date" group and order comparison

**Code:** `frontend/components/WorkArea/Views/TimelineView/`, `frontend/components/Timeline/`

The writer's page is [timeline.md](../user/handbook/views/timeline.md). This page covers these two parts of the Timeline view; other areas of the work area have their own pages, under `docs/areas/` or `docs/features/`.

## Features

- [telling-and-date-order](../../specs/features/telling-and-date-order/telling-and-date-order.spec.md): the "No date" group, and the comparison of the order as written with the chronological order. Its Organizer parts are in [organizer.md](organizer.md).
- [flexible-dates](../../specs/features/flexible-dates/flexible-dates.spec.md): what counts as a date, how dates are ordered and shown, and the chart itself.

## How it works

### The view

Both parts are inside `TimelineView.tsx`, so they are there only while `features.timelineView` is on. Neither is a work-area view of its own. Both use Event Date (`storyDate`) and no other date: Event End Date and Duration have no effect on them.

**As written** is the resource tree's order with folders left out. `TimelineView` takes it from `resolveSmartFolderSource` (`OrganizerView/organizerSource.ts`) over every resource, so documents of every kind are in it.

Activating a document in either part calls the host's `onSelectItem` and then selects it. `AppShell.tsx` uses that call to keep the Timeline open for a selection made here, images and audio included. No date panel or editor is opened.

Neither part writes to a document, folder or date.

### The "No date" group

`TimelineNoDate.tsx` lists, in As written order, the documents with no Event Date and those whose stored value is not understood; the latter show "_stored text_, not understood". It is drawn above the time axis, outside the axis's scrolling container, with its own scroll, so reaching it does not need the axis to be scrolled. It is shown also when no document is dated, and when it is empty it reads "No documents without a date". The point-of-view filter does not change it. The chart's "N dates not understood" line is separate and stays.

### The comparison

A **Compare orders** toggle button replaces the chart with `OrderComparison.tsx` while pressed. Returning to the chart starts its zoom and point-of-view filter again, and the comparison starts again at "Whole project" each time it is opened.

The scope is the whole project, or one folder and its subfolders, chosen with `FolderTreePicker` (its root entry, "Whole project", is the way back). Places, jumps and gaps are worked out over the documents in scope only, with places counted from 1. The point-of-view filter has no effect. If the chosen folder leaves the project, a status line says so and the whole project is shown.

`buildComparisonRows` makes one row per document, in As written order, from two pure modules:

- **Order and jumps** (`lib/models/telling-order.ts`, `orderByTelling`, shared with the Organizer's [chronological order](organizer.md#chronological-order)). Chronological places count dated documents only; equal positions follow As written. A jump is a step, as written, from one dated document to the next dated one that is not next in chronological order. It is marked on the document arrived at as "back" or "ahead", in text.
- **Gaps** (`lib/models/telling-gap.ts`). Each dated document after the first has a gap from the last dated document before it as written, which is named when an undated document stands between them. Undated documents have none.

Gap wording:

- Two dates given to the day, approximate or not: one count from start to start, rounded down and counted by the calendar, in days under 2 months, months under 2 years, then years, and never hours ("2 days later", "40 years later").
- Any other two dates: the shortest to the longest they allow, in whole units rounded down, in one unit chosen by the longest (minutes under 1 hour, hours under 2 days, days under 2 months, months under 2 years, then years). A shortest of zero is written ("0 to 2 years later"), and equal ends are written as one value.
- A later document in the telling with an earlier date reads "earlier".
- Overlapping periods read "same period", or "about the same period" where either date is approximate.
- "about" leads a gap where either date is approximate.

Counting is on the calendar positions of `flexible-date.ts`, with no time zone.

### Lists and table

At tablet and desktop widths, **Lists** (the first shown) and **Table** buttons choose the form. At the phone tier (below 768px) only the table is shown, and neither button.

`OrderComparisonTable.tsx` has one row per document in As written order, with the columns "As written", "Document", "Chronological order", "Date" and "Gap from previous". The jump is beside the chronological place, an undated document reads "No date" there, and an empty cell shows a dash that assistive technology reads as "None".

`OrderComparisonLists.tsx` puts an "As written" list beside a "Chronological order" list with a "No date" group under it. Both groups of the right side are always there ("No document is dated.", "Every document has a date."). Each dated document's two places are joined by a line in an SVG hidden from assistive technology; every place says in text its other place, its date or stored text and its jump. A place in the "As written" list also shows the gap and, where needed, what it is measured from. No row is left out, however many there are.

Activating a place selects the document, marks its other place (`aria-current`, a dashed outline and fill, and a thicker line), moves focus there and scrolls it into view. The scroll is animated unless reduced motion is set in the app or by the system. In the table, activating a name selects only.

The gaps show in the table and the lists (SR-12), not on the chart.

## Tests and stories

In `frontend/tests/`: `component/OrderComparison.test.tsx`, `component/Timeline.test.tsx`, `timelineView.test.tsx`, `unit/telling-order.test.ts` and `unit/telling-gap.test.ts`. Stories: `stories/Timeline/OrderComparison.stories.tsx` (with a 500-document one) and `stories/WorkArea/TimelineView.stories.tsx`. E2E: `e2e/timeline-view.e2e.spec.ts`.

## Known limits

- How the lists behave in a browser with several hundred documents has not been measured; the only figures are jsdom render times ([task-12.md](../../specs/features/telling-and-date-order/research/experiments/task-12.md)).
- The viewport hook starts at "desktop" until its first effect runs, so a phone's first render of the comparison is the desktop form.
