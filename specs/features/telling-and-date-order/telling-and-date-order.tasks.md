# Telling and date order: tasks

**Spec:** [telling-and-date-order.spec.md](telling-and-date-order.spec.md) (SR-N)
**Evidence:** [research/spec-evidence.md](research/spec-evidence.md)

Commands run from `frontend/`. "Checks pass" means `pnpm typecheck`,
`pnpm lint` and the named `pnpm test:ci` filters exit 0. No implementer task
needs `next build` or `build:native`. Extend the named existing test files
before adding one. No `any`. Read a component's source and stories before using
its props. Red marks nothing new and `mid` never colours text (SR-23).

"E2E cases" are Storybook Playwright cases written by the task and covered by
typecheck and lint; the lead runs the suite in Task 18. In them desktop is
1280×800, phone is 412×915 and dark is the dark colour mode.

Task 1 is the lead's and runs before the first implementer wave. Task 18 is the
lead's Stage 8.5 run. Implementers take Tasks 2 to 17.

**Release condition, the owner's (SR-30), not a task:** no release is cut from
main before this feature merges, and an install built from main is updated
before it opens a project holding a new order value.

### Task 1: Reproduce D-53 in the running app (pipeline lead)
**What:** A record of whether D-53 happens in the running app, in the card list and in the grid, made before any code of this feature merges (SR-25).
**Files:** `specs/features/telling-and-date-order/research/experiments/task-1.md`
**Done when:** Under `pnpm dev` in a real browser at 1280×800, the file records, for the card list and separately for the grid: click a card's title, click the same title again, select another document in the tree, and which view shows; with the commit, and "happens" or "does not happen" for each.
**Depends on:** none
**Estimate:** 1
**Notes:** SR-25 puts this before the fix, so it cannot wait for Stage 8.5.
**Done:** [x]

### Task 2: Ordering, places and jumps
**What:** A pure model that takes documents in As written order and a date field and returns each As written place, the chronological order, the undated documents with any stored text not understood, and each jump as "back" or "ahead" (SR-2, SR-6, SR-7).
**Files:** `frontend/src/lib/models/telling-order.ts`, `frontend/tests/unit/telling-order.test.ts`, `specs/features/telling-and-date-order/research/experiments/task-2.md`
**Done when:** Checks pass for `telling-order`, with cases for: equal positions (`compareFlexibleDates` returns 0) following As written; "3 May 1894" then "1894" as a jump back; adjacent equal dates never a jump; undated documents skipped for jumps; places counted from 1 over the list given; folders in the input playing no part; no React, JSON, `node:*` or `Date` in the module.
**Depends on:** none
**Estimate:** 3
**Notes:** The caller supplies tree order (`resolveSmartFolderSource` in `organizerSource.ts`) and narrows the list first. The comparison and the Organizer both use this module.
**Done:** [x]

### Task 3: Gaps between Event Dates
**What:** A pure function for the gap between two dates, and for each document's gap from the last dated document as written (SR-10, SR-11).
**Files:** `frontend/src/lib/models/telling-gap.ts`, `frontend/tests/unit/telling-gap.test.ts`, `specs/features/telling-and-date-order/research/experiments/task-3.md`
**Done when:** Checks pass for `telling-gap`, with a case for every one of the twelve gaps SR-10 lists, word for word, and for: "earlier" where the date goes back; "same period" for overlapping periods and two equal days, a jump included; "about"; a shortest of zero; no gap for the first dated document or an undated one; the named measured-from document after an undated one; the same results under two different `TZ` values.
**Depends on:** none
**Estimate:** 5
**Notes:** Build on `flexible-date.ts`, whose `start` and exclusive `end` are minutes. Do not change `flexible-date-span.ts`; the chart's labels stay as they are (SR-12).
**Done:** [x]

### Task 4: New stored order values and the seed refusal
**What:** Stored values for "As written" on "This folder" and "Chronological order" by a date field, accepted on save and load, and refused from a project type's or module's seed (SR-15, SR-29).
**Files:** `frontend/src/lib/models/organizer-grid-types.ts`, `frontend/src/lib/models/schemas.ts`, `frontend/src/lib/api/schemas.ts`, `frontend/src/lib/models/organizer-arrangements-core.ts`, `frontend/src/lib/models/project-creator.ts`, `frontend/components/WorkArea/Views/OrganizerView/organizerAxisFields.ts`, `frontend/components/WorkArea/Views/OrganizerView/organizerGridModel.ts`, `frontend/components/WorkArea/Views/OrganizerView/organizerDropModel.ts`, `frontend/components/WorkArea/Views/OrganizerView/organizerArrangementAvailability.ts`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerGridToolbar.tsx`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerGridView.tsx`, `frontend/components/WorkArea/Views/OrganizerView/useOrganizerGridDrag.ts`, `frontend/tests/unit/organizer-grid-types.test.ts`, `frontend/tests/unit/organizer-arrangements-core.test.ts`, `frontend/tests/unit/organizer-arrangements-config.test.ts`, `frontend/tests/unit/organizer-arrangements-route.test.ts`, `frontend/tests/unit/project-type-arrangements-creation.test.ts`, `specs/features/telling-and-date-order/research/experiments/task-4.md`
**Done when:** Checks pass for `organizer` and `project-type`, and `pnpm cli:build` from the root exits 0. Tests show: each new value saved, loaded and surviving a project load; neither is a field axis; Rows refuses both; unknown values and reserved keys still refused; "order" loaded and not rewritten; each new value refused by the project type check with its arrangements message, and skipped from a module seed with the "invalid" warning.
**Depends on:** none
**Estimate:** 5
**Notes:** SR-29 needs its own refusal: module seeds go through `validateOrganizerArrangementDraft`, the validator for normal saves. "As written" on any source but "This folder" stays stored as "order". The organizer component edits are only the type guards needed to compile. Record the stored spellings in the results file.
**Done:** [x]

### Task 5: D-53, a title click must not swallow the next view switch
**What:** If Task 1 saw D-53, a fix so the next selection switches the view as usual while a title click still keeps the Organizer open; otherwise a record that it was not reproduced (SR-25).
**Files:** `frontend/components/Layout/AppShell.tsx`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerView.tsx`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerGridView.tsx`, `frontend/tests/appShellOrganizerTitleClickViewSuppression.test.tsx`, `specs/features/telling-and-date-order/research/experiments/task-5.md`
**Done when:** First, the existing `AppShell` test is extended with the D-53 steps for the list and the grid, and its result before any fix is recorded. Then one of: (a) Task 1 says "happens": the new case fails before the fix and passes after it, the existing cases pass, and checks pass for `appShell` and `organizer`; (b) Task 1 says "does not happen": no file under `components/` or `src/` changes, and the file records Task 1's result beside the test's, including any disagreement. Desktop browser: the in-app check after a fix is Task 18's.
**Depends on:** 1, 4
**Estimate:** 3
**Notes:** No cause is assumed; test it before fixing. Depends on 4 only because both edit `OrganizerGridView.tsx`. If the app shows it where the test does not, report to the lead with the evidence.
**Done:** [x]

### Task 6: Keep arrangements this version does not recognise
**What:** A stored arrangement with a valid id and name but an unknown source or axis value, or an unknown field at any depth, is kept through every configuration write, listed as unavailable with a reason, never applied, and renameable and deletable (SR-27).
**Files:** `frontend/src/lib/models/organizer-grid-types.ts`, `frontend/src/lib/models/schemas.ts`, `frontend/src/lib/api/schemas.ts`, `frontend/src/lib/models/organizer-arrangements-core.ts`, `frontend/components/WorkArea/Views/OrganizerView/organizerArrangementAvailability.ts`, `frontend/components/WorkArea/Views/OrganizerView/useOrganizerArrangements.ts`, `frontend/tests/unit/organizer-arrangements-config.test.ts`, `frontend/tests/unit/organizer-arrangements-core.test.ts`, `frontend/tests/unit/project-crud-core-listing.test.ts`, `frontend/tests/organizerArrangementAvailability.test.ts`, `frontend/tests/organizerArrangementControls.test.tsx`, `frontend/tests/useOrganizerArrangements.test.tsx`, `specs/features/telling-and-date-order/research/experiments/task-6.md`
**Done when:** Checks pass for `organizer`, `project-crud-core`, `project-config` and `goal`, and `pnpm cli:build` from the root exits 0. With made-up entries (a new string axis value, a new axis object kind, a new source kind, an extra field at the top and nested): the project lists and opens; adding, renaming and deleting another arrangement, a project rename, a preference save and a tag creation each leave them deep-equal; renaming one changes only its name; the client load keeps every field; it shows as unavailable with its reason and is not applied, remembered ones included. API and draft input still refuse all of these. A list over 50, a name over 100 characters and a non-UUID id are refused as before. The new values of Task 4 read as recognised. Desktop browser: the in-app check is Task 18's.
**Depends on:** 4
**Estimate:** 8
**Notes:** Tolerance belongs to reading stored data only. `OrganizerArrangementListSchema` sits inside `ProjectSchema`, and the client schema drops unknown fields. Comes after Task 4 so that tolerance cannot hide a new value missing from one of the schema copies.
**Done:** [x]

### Task 7: Timeline "No date" group
**What:** The Timeline's always-shown "No date" group, and the panel's tie sentence reading "follow As written" (SR-3, SR-28, SR-1).
**Files:** `frontend/components/WorkArea/Views/TimelineView/TimelineView.tsx`, `frontend/components/Timeline/Timeline.tsx`, `frontend/components/Timeline/TimelineNoDate.tsx`, `frontend/components/Timeline/TimelinePanel.tsx`, `frontend/components/Timeline/types.ts`, `frontend/components/Timeline/timeline.css`, `frontend/stories/WorkArea/TimelineView.stories.tsx`, `frontend/tests/timelineView.test.tsx`, `frontend/tests/component/Timeline.test.tsx`, `frontend/e2e/timeline-view.e2e.spec.ts`, `specs/features/telling-and-date-order/research/experiments/task-7.md`
**Done when:** Checks pass for `timeline`, with tests for: As written order; every kind of document; stored text marked "not understood"; the group shown when empty and when no document is dated; unchanged by the point-of-view filter; the "N dates not understood" line kept; activation by click and keyboard selecting and keeping the Timeline, with no panel or editor; no write dispatched (SR-19). Desktop browser, phone width, dark: E2E cases for the group visible without scrolling the time axis and reached by keyboard with visible focus, run in Task 18.
**Depends on:** 2
**Estimate:** 5
**Notes:** `TimelineView` drops documents with no stored date today. The group sits outside the axis's scroll container.
**Done:** [x]

### Task 8: Organizer order choices
**What:** Columns offers "Folders first", "As written" and "Chronological order" by each date field, with the field named, the defaults and the source-change rules (SR-14, SR-15's readings, SR-1).
**Files:** `frontend/components/WorkArea/Views/OrganizerView/useOrganizerPicks.ts`, `frontend/components/WorkArea/Views/OrganizerView/useOrganizerArrangements.ts`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerGridToolbar.tsx`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerToolbarArea.tsx`, `frontend/components/WorkArea/Views/OrganizerView/organizerAxisFields.ts`, `frontend/components/WorkArea/Views/OrganizerView/organizerGridModel.ts`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerView.tsx`, `frontend/tests/organizerGridToolbar.test.tsx`, `frontend/tests/organizerAxisFields.test.ts`, `frontend/tests/organizerGridModel.test.ts`, `frontend/tests/useOrganizerArrangements.test.tsx`, `frontend/tests/organizerView.test.tsx`, `frontend/tests/a11y/organizerArrangementControls.a11y.test.tsx`, `frontend/e2e/organizer-view.e2e.spec.ts`, `specs/features/telling-and-date-order/research/experiments/task-8.md`
**Done when:** Checks pass for `organizer`, with tests for: "Folders first" only on "This folder"; only the date fields the metadata sidebar offers for the cards; Event Date and Event End Date only while `features.timeline` is on, the view on or off; both defaults; a chosen order kept across a source change where offered, a saved arrangement's order counting as chosen; stored "order" read both ways and saved back as "order"; no "Order" entry or "Document order" heading; the field in use named on screen; no write on choosing (SR-19). Desktop browser, phone width, dark: E2E cases choosing an order by keyboard with the named field visible, run in Task 18.
**Depends on:** 5, 6
**Estimate:** 5
**Done:** [x]

### Task 9: Comparison table and folder narrowing
**What:** The comparison inside the Timeline view, holding the table and narrowing to one folder and back, shown as the table only at 767px or less (SR-4, SR-5, SR-6, SR-9, SR-11, SR-13, SR-28).
**Files:** `frontend/components/WorkArea/Views/TimelineView/TimelineView.tsx`, `frontend/components/Timeline/OrderComparison.tsx`, `frontend/components/Timeline/OrderComparisonTable.tsx`, `frontend/components/Timeline/timeline.css`, `frontend/stories/Timeline/OrderComparison.stories.tsx`, `frontend/stories/WorkArea/TimelineView.stories.tsx`, `frontend/tests/component/OrderComparison.test.tsx`, `frontend/tests/timelineView.test.tsx`, `frontend/e2e/timeline-view.e2e.spec.ts`, `specs/features/telling-and-date-order/research/experiments/task-9.md`
**Done when:** Checks pass for `OrderComparison` and `timeline`, with tests for: one row per document in scope in As written order; FR-290's columns, headed "As written" and "Chronological order"; "back" and "ahead" in text; "No date" and stored text for undated ones; a folder and its subfolders, with places, jumps and gaps over that scope only, and a way back to the whole project; no effect from the point-of-view filter, Event End Date or Duration; no new work-area view; activation selecting only; no write dispatched (SR-19); existing chart tests unchanged (SR-12). Desktop browser, phone width, dark: E2E cases for keyboard narrowing and activation with visible focus, and at phone width the table with no offer of lines, run in Task 18.
**Depends on:** 3, 7
**Estimate:** 5
**Notes:** Uses Tasks 2 and 3 as they are. `useViewportTier` gives the phone tier; `FolderTreePicker` exists for choosing a folder.
**Done:** [x]

### Task 10: "As written" cards and drag
**What:** "As written" on "This folder" interleaves folder and document cards as the tree does, and reorders by drag under today's rules and refusals (SR-14, SR-22).
**Files:** `frontend/components/WorkArea/Views/OrganizerView/organizerSource.ts`, `frontend/components/WorkArea/Views/OrganizerView/useOrganizerSourceData.ts`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerView.tsx`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerGridView.tsx`, `frontend/components/WorkArea/Views/OrganizerView/organizerGridModel.ts`, `frontend/components/WorkArea/Views/OrganizerView/organizerOrderDrop.ts`, `frontend/components/WorkArea/Views/OrganizerView/useOrganizerCardReorder.ts`, `frontend/components/WorkArea/Views/OrganizerView/useOrganizerGridDrag.ts`, `frontend/tests/organizerSource.test.ts`, `frontend/tests/organizerOrderDrop.test.ts`, `frontend/tests/useOrganizerCardReorder.test.ts`, `frontend/tests/organizerView.test.tsx`, `frontend/tests/organizerGridWiring.test.tsx`, `frontend/e2e/organizer-view.e2e.spec.ts`, `specs/features/telling-and-date-order/research/experiments/task-10.md`
**Done when:** Checks pass for `organizer`, with tests for: interleaving with ties putting the folder first; a drag changing only the dragged card's place among its siblings, in the list and with a field on Rows; the filter, other-row, descendants and smart-folder refusals; the other-row refusal message naming the order by SR-1's names; "Folders first" order and drag unchanged. Desktop browser, dark: E2E case for a keyboard drag with visible focus, run in Task 18.
**Depends on:** 8
**Estimate:** 5
**Notes:** D-59 is out of scope: leave the "Folders first" drag as it is. The phone layout has no drag.
**Done:** [x]

### Task 11: Unavailable date orders and the open grid
**What:** Saved arrangements whose date order cannot apply say why, and an open grid that loses its date field returns to the default order (SR-17, SR-18).
**Files:** `frontend/components/WorkArea/Views/OrganizerView/organizerArrangementAvailability.ts`, `frontend/components/WorkArea/Views/OrganizerView/useOrganizerArrangements.ts`, `frontend/components/WorkArea/Views/OrganizerView/useOrganizerPicks.ts`, `frontend/tests/organizerArrangementAvailability.test.ts`, `frontend/tests/organizerArrangementControls.test.tsx`, `frontend/tests/useOrganizerArrangements.test.tsx`, `specs/features/telling-and-date-order/research/experiments/task-11.md`
**Done when:** Checks pass for `organizer`, with tests for: a deleted field, a field changed to another type, and Event Date and Event End Date with `features.timeline` off, each unavailable with its own text, renameable, deletable and stored unchanged, and usable again when undone; an open grid keeping source and rows and taking SR-14's default, with no message for a custom field; a remembered unavailable arrangement falling back to the whole default with a message. Desktop browser and phone width: reason text in the existing controls, covered by the component test.
**Depends on:** 8
**Estimate:** 3
**Done:** [x]

### Task 12: Comparison lists and lines
**What:** The two lists, "As written" left and "Chronological order" right, with lines, jump labels, a "No date" group and each place leading to the other (SR-6, SR-8, SR-9, SR-23, SR-28).
**Files:** `frontend/components/Timeline/OrderComparison.tsx`, `frontend/components/Timeline/OrderComparisonLists.tsx`, `frontend/components/Timeline/timeline.css`, `frontend/stories/Timeline/OrderComparison.stories.tsx`, `frontend/tests/component/OrderComparison.test.tsx`, `frontend/e2e/timeline-view.e2e.spec.ts`, `specs/features/telling-and-date-order/research/experiments/task-12.md`
**Done when:** Checks pass for `OrderComparison`, with tests for: the lists and the table giving the same information; no line for an undated document and the "No date" group shown when empty; "back" and "ahead" in text; 500 documents all in the accessibility tree with no card or row limit; activation by click and keyboard marking the other place, bringing it into view and selecting without leaving; scroll animation off under reduced motion; no offer of lines at phone width. A 500-document story exists. Desktop browser, dark: E2E cases for normal text size, and pointer and keyboard travel to an off-screen place, with visible focus, run in Task 18.
**Depends on:** 9
**Estimate:** 8
**Notes:** Responsiveness at 500 documents is unmeasured; record timings. Lines are decorative to assistive technology: the text carries what they show.
**Done:** [x]

### Task 13: Chronological order in the grid
**What:** Dated cards in chronological order within each cell, a "No date" column and a group of folder cards, each headed in text (SR-2, SR-20).
**Files:** `frontend/components/WorkArea/Views/OrganizerView/organizerGridModel.ts`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerGridView.tsx`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerGrid.tsx`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerGridCell.tsx`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerCard.tsx`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerView.tsx`, `frontend/stories/WorkArea/OrganizerGrid.stories.tsx`, `frontend/stories/WorkArea/OrganizerCard.stories.tsx`, `frontend/tests/organizerGridModel.test.ts`, `frontend/tests/organizerGrid.test.tsx`, `frontend/tests/organizerCard.test.tsx`, `frontend/tests/a11y/organizerGrid.a11y.test.tsx`, `frontend/e2e/organizer-view.e2e.spec.ts`, `specs/features/telling-and-date-order/research/experiments/task-13.md`
**Done when:** Checks pass for `organizer`, with tests for: cards in `telling-order` order per cell and staying in their row or rows; "No date" shown when empty; the folder group, in tree order, only when there are folder cards; stored text and "not understood" for every card body setting; filters applied; past 500, the same cards kept as today's order keeps, then shown chronologically, with "N not shown"; no write on choosing (SR-19). Desktop browser, dark: E2E case for the column, group and headings, run in Task 18.
**Depends on:** 2, 10
**Estimate:** 5
**Notes:** Apply the cap to the source order before sorting. "No date" and the folder group are told apart from the field "None" line by their headings.
**Done:** [x]

### Task 14: Chronological order on a phone
**What:** The phone grouped lists in chronological order, each undated card saying "No date" and each folder card identified as a folder (SR-20).
**Files:** `frontend/components/WorkArea/Views/OrganizerView/OrganizerPhoneGroups.tsx`, `frontend/components/WorkArea/Views/OrganizerView/organizerGridModel.ts`, `frontend/tests/organizerPhoneGroups.test.tsx`, `frontend/e2e/organizer-grid-phone.e2e.spec.ts`, `specs/features/telling-and-date-order/research/experiments/task-14.md`
**Done when:** Checks pass for `organizer`, with tests for the two identifications, the order within and without row groups, and stored text with its mark. Phone width, dark: E2E case at 412×915, run in Task 18.
**Depends on:** 13
**Estimate:** 3
**Done:** [x]

### Task 15: Drag in chronological order
**What:** A drop within a row writes nothing and says why; a drop in another row sets only the row field (SR-21, SR-23).
**Files:** `frontend/components/WorkArea/Views/OrganizerView/useOrganizerGridDrag.ts`, `frontend/components/WorkArea/Views/OrganizerView/organizerDropModel.ts`, `frontend/components/WorkArea/Views/OrganizerView/organizerOrderDrop.ts`, `frontend/components/WorkArea/Views/OrganizerView/OrganizerGridView.tsx`, `frontend/tests/organizerDropModel.test.ts`, `frontend/tests/useOrganizerGridDrag.test.tsx`, `frontend/tests/organizerGridKeyboard.test.tsx`, `frontend/e2e/organizer-view.e2e.spec.ts`, `specs/features/telling-and-date-order/research/experiments/task-15.md`
**Done when:** Checks pass for `organizer` and `useOrganizerGridDrag`, with tests for: no write and the reason in the status text within a row, into or out of "No date" included; another row writing only the row field, "No date" at either end included, with no move or date write; the same by keyboard with announcements; "Folders first" and "As written" still writing nothing on a drop into another row under their order. Desktop browser, dark: E2E case for both drops by keyboard with visible focus, run in Task 18.
**Depends on:** 13
**Estimate:** 3
**Done:** [x]

### Task 16: Handbook and help text
**What:** The order names in the handbook and help, and the corrected sentence on the tree's order (SR-1, SR-26).
**Files:** `docs/user/handbook/views/organizer.md`, `docs/user/handbook/views/timeline.md`, `frontend/components/help/help-content.ts`, `specs/features/telling-and-date-order/research/experiments/task-16.md`
**Done when:** `pnpm typecheck` and `pnpm test:ci help` pass; a `git grep -n -i` over `docs/user/handbook` and `frontend/components` for "Document order", "resource-tree order", "Resource Tree order" and "order of the resource tree" leaves no name for an order other than "As written", "Chronological order" or "Folders first", with each remaining hit listed and explained in the results file; the Organizer page no longer says the tree lists documents first. The pages describe the "No date" group, the comparison, the order choices and the drag rules as built. Desktop browser and phone width: help text only.
**Depends on:** 11, 12, 14, 15
**Estimate:** 3
**Done:** [x]

### Task 17: Area pages
**What:** The three area pages the spec lists under Areas changed.
**Files:** `docs/areas/organizer.md`, `docs/areas/organizer-arrangements.md`, `docs/areas/work-area.md`, `specs/features/telling-and-date-order/research/experiments/task-17.md`
**Done when:** `organizer.md` covers the order choices, "No date" column, folder group and drag rules; `organizer-arrangements.md` covers the stored values, their reading and availability, and unrecognised arrangements; the new `work-area.md` covers the Timeline's "No date" group and comparison; each statement matches the merged code and every relative link resolves.
**Depends on:** 11, 12, 14, 15
**Estimate:** 3
**Done:** [x]

### Task 18: Stage 8.5 e2e, app checks and version runs (pipeline lead)
**What:** The e2e suite, then the checks needing the running app and released or older builds (SR-8, SR-16, SR-24, SR-25, SR-27).
**Files:** `specs/features/telling-and-date-order/research/experiments/task-18.md`
**Done when:** First, `pnpm test:e2e` passes in the main checkout, outside the command sandbox, with nothing on port 6006, and root `pnpm knip` shows no new failure; a failure returns to an implementer and the run is repeated. Then the file records pass or fail with commit for: desktop browser 1280×800, phone width 412×915 and dark colour scheme under `pnpm dev` (the "No date" group, the comparison, narrowing, each order choice and both drags, by keyboard alone, with visible focus and accessible names, AA contrast, reduced motion); with 500 documents in scope, names readable at normal text size, both places reachable by pointer and keyboard, and how responsive it is; D-53 in list and grid, if Task 5 fixed it. Desktop browser (SR-27): on a made-up project whose `project.json` holds an unrecognised arrangement, under `pnpm dev`, the project is listed and opens, the arrangement shows as unavailable with its reason and is not applied, and after a save from the app (such as adding another arrangement) the entry is unchanged on disk. Packaged desktop app (SR-16): released 2.3.0 and a build of `1fcc557c` are each run on a copy of a project holding every new stored value, recording for each whether the project is listed and opens, whether arrangements are listed and apply, and whether a save keeps the values, beside the expectation (2.3.0 opens and keeps them; the `1fcc557c` build refuses the project).
**Depends on:** 16, 17
**Estimate:** 8
**Notes:** Build `1fcc557c` in a separate clone, not a worktree. The packaged build needs the sandbox off (root `CLAUDE.md`, Surfaces), and the 2.3.0 app may have to come from the owner. Keep the owner's real projects and installed app out of the runs.
**Done:** [x]

## Summary
- Total tasks: 18
- Total estimated effort: 81 story points
- Critical path: Tasks 4 → 6 → 8 → 10 → 13 → 15 → 16 → 18
- Risks: Task 6 is large, changes a schema every project read passes through, and SR-27 is untested. Task 12's lines over 500 documents have no measurement behind them. Layout, contrast, focus and dark scheme are first seen in a real browser in Task 18, so a failure there reopens Tasks 7 to 15 late. SR-16 depends on obtaining and running two older builds, and a result other than the expected one goes back to the owner. Waves after Task 1: 2, 3, 4; then 5, 6, 7; then 8, 9; then 10, 11, 12; then 13; then 14, 15; then 16, 17; then 18.
