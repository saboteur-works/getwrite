# Telling and date order

**Requirements:** [telling-and-date-order.requirements.md](telling-and-date-order.requirements.md)
**Evidence:** [research/spec-evidence.md](research/spec-evidence.md)

## Overview

The Timeline gains a "No date" group and a comparison of the order as written
with the chronological order. The Organizer can order its cards by either. The
[pitch](telling-and-date-order.pitch.md) says who this is for and why.
**Document**, **undated**, **As written** and **Chronological order** mean what
the requirements file says.

## Goals

- A writer can see where the telling jumps back or ahead.
- No undated document drops out of sight.
- The Organizer works in either order.
- Looking or sorting changes nothing in the project's documents.

## Non-goals

- Reordering documents by drag in chronological order.
- Treating a jump as a mistake.
- Comparing by any date field other than Event Date.
- Events apart from documents, and changes to how dates are entered or ranked.

## Spec requirements

1. SR-1: Picker entries, headings, table headers, messages and documentation MUST use "As written", "Chronological order" and "Folders first". The Organizer's "Order" entry and "Document order" heading MUST go. The Timeline panel's "follow the order of the resource tree" MUST read "follow As written". [FR-283, FR-294]
2. SR-2: The comparison and the Organizer MUST use one ordering. Chronological order is the position of the date (flexible-dates SR-13), then As written. Folder rows play no part in it. [FR-283]
3. SR-3: The Timeline's "No date" group MUST list its documents in As written order, with any stored value not understood shown as text and marked "not understood". It MUST always be shown, also when it is empty or no document is dated, and MUST be reachable without scrolling the time axis. The point-of-view filter MUST NOT change it. The "N dates not understood" line stays. [FR-284]
4. SR-4: The comparison MUST be part of the Timeline view, so it is there only while `features.timelineView` is on, and MUST NOT be a new work-area view. It MUST list every document in scope, of every kind. Event End Date and Duration MUST have no effect on it. [FR-285]
5. SR-5: Narrowing MUST offer one folder with its subfolders, and a way back to the whole project. Places (counted from 1), jumps and gaps MUST be worked out over the documents in scope only. The point-of-view filter MUST have no effect. [FR-286]
6. SR-6: In the comparison, an undated document MUST have its As written place, be listed under "No date" on the chronological side and have no line to a chronological place. Its stored text MUST show as in SR-3. That "No date" group MUST be shown even when empty. [FR-287]
7. SR-7: Each jump MUST carry the text "back" (the next dated document as written comes earlier in chronological order) or "ahead" (it comes later), in the lists and the table. "Equal dates" means equal positions under flexible-dates SR-13. [FR-288]
8. SR-8: With 500 documents in scope, names MUST be readable at the interface's normal text size, and either place of a document MUST lead to its other place by pointer and by keyboard. There MUST be no card or row limit, and every document MUST be reachable by assistive technology too. [FR-289]
9. SR-9: The table MUST have one row per document in scope, in As written order, with the columns FR-297 names and the jump labels. It and the two lists MUST give the same information. [FR-297]
10. SR-10: Gaps are between Event Dates. Overlapping periods MUST read "about the same period" where either date is approximate, and "same period" where neither is. When both are given to the day (approximate or not) and do not overlap, the gap MUST be one count, not a range, rounded down: days under 2 months, months under 2 years, then years, months and years counted by the calendar, and never hours. Any other gap MUST run from the shortest to the longest the two dates allow. A day or coarser date is its whole period; a time is an exact moment. The shortest runs from the end of the earlier date to the start of the later, the longest from the start of the earlier to the end of the later. Both MUST be whole units rounded down, months and years counted by the calendar, in one unit chosen by the longest: minutes under 1 hour, hours under 2 days, days under 2 months, months under 2 years, then years. A shortest of zero is written as is. Counting MUST run correctly across BCE and CE and MUST NOT depend on the device's time zone. Tests MUST include these gaps: 12 March to 14 March, "2 days later"; 12 March to 14 March 21:30, "1 to 2 days later"; 21:30 to 22:15 on one day, "45 minutes later"; 1847 to 12 March 1848, "2 to 14 months later"; c. 1850 to the 1880s, "about 29 to 40 years later"; March 1848 to 12 June 1848, "2 to 3 months later"; the 1850s to the 1880s, "20 to 40 years later"; the 1850s to the 1860s, "0 to 20 years later"; 490 BCE to 480 BCE, "9 to 11 years later"; 1847 to 1848, and 1 BCE to 1 CE, "0 to 2 years later"; 12 March 1847 21:30 to 12 March 1849 08:00, "23 months later"; 12 March to 13 March, "1 day later"; 1 March 1847 to 6 March 1887, "40 years later". [FR-297]
11. SR-11: The first dated document and each undated document MUST have no gap. After an undated document, the gap MUST name the document it is measured from. [FR-297]
12. SR-12: The gaps of FR-297 MUST show in the comparison's table and in its two lists. They do not apply to the existing chart, where flexible-dates SR-19 stands: a gap label appears only between two exact days or times. [FR-297]
13. SR-13: At 767px wide or less, the comparison MUST show the table and MUST NOT offer the lines. [FR-291]
14. SR-14: Where the Organizer's Columns offered "order", it MUST offer "Folders first" ("This folder" source only), "As written", and "Chronological order" by a date field, offering only the date fields the metadata sidebar offers for the cards. Event Date and Event End Date are offered only while `features.timeline` is on, whether or not the Timeline view is on. The field in use MUST be named on screen. The default MUST be "Folders first" for "This folder" and "As written" for other sources. Changing the source MUST keep an order the writer chose where the new source offers it ("As written" stays "As written" on "This folder"). Where the writer chose none, or the new source does not offer it, the new source's default applies. An applied saved arrangement's order counts as chosen, the default order included. In "This folder", "As written" MUST interleave folder and document cards. [FR-294, FR-283]
15. SR-15: A stored Columns value of "order", in a saved arrangement or a project type's seed, MUST read as "Folders first" with the "This folder" source and as "As written" with any other source, and MUST NOT be rewritten. Those two readings MUST still be saved as "order". "As written" on "This folder" and "Chronological order" by each date field MUST have stored values of their own, and MUST NOT be stored as a field axis. Saving MUST accept the new order values and still refuse unknown ones. [FR-294]
16. SR-16: Before release, the released 2.3.0 app and a build of main from before this feature MUST each be run, in the real app, on a project holding every new stored value. The record MUST say whether the project is listed and opens, whether its arrangements are listed and apply, and whether a save by the old version keeps the values. Expected: 2.3.0 opens the project and keeps the values; the build of main refuses the project. [FR-294]
17. SR-17: A saved arrangement that FR-294 makes unavailable, or that is ordered by Event End Date while the Timeline fields are off, MUST say why in text, MUST still allow rename and delete, and MUST be stored unchanged. [FR-294]
18. SR-18: When the Timeline fields are turned off, an open grid ordered by Event Date or Event End Date MUST keep its source and rows and change only its order (SR-14's default). An open grid ordered by a custom date field that is deleted or changed to another type MUST do the same, with no message. On opening the Organizer, a remembered arrangement that is unavailable MUST still fall back to the whole default arrangement with a message (organizer-grid SR-16). [FR-294]
19. SR-19: Opening or narrowing the comparison, and choosing an order, MUST NOT write to any document, folder or date. [FR-293]
20. SR-20: In chronological order, dated cards, a "No date" column and a group of folder cards, each with a text heading, MUST be distinct, and where Rows is a field each card MUST stay in its row or rows. A date not understood MUST show its stored text and mark whatever the card body setting. The "No date" column MUST be shown even when empty; the folder group MUST appear only when there are folder cards. On a phone, each undated card MUST say "No date" and each folder card MUST be identified as a folder. Filters and the reported 500-card limit apply: the limit MUST keep the cards today's order would keep (organizer-grid SR-12), which are then shown chronologically, with "N not shown". [FR-295]
21. SR-21: In chronological order, a drop that stays in its row MUST write nothing and say why in the grid's status text. A drop in another row MUST set the row field only, also when it starts or ends in "No date". This replaces organizer-grid SR-9 (OQ-15), "a drop into another row writes nothing", for chronological order only; it stands for "Folders first" and "As written". [FR-296]
22. SR-22: "As written" MUST allow reorder by drag under the same rules and refusals as "order" today. A drag there MUST change only the dragged card's place among its siblings. [FR-294, FR-283]
23. SR-23: The "No date" group, comparison, narrowing and order choice MUST work by keyboard alone, with visible focus, and have accessible names and roles; row drags in chronological order included. Jumps, direction and "not understood" MUST be in text, not colour alone. Red MUST NOT mark any of them, and `mid` MUST NOT colour text. Contrast MUST meet WCAG 2.1 AA in both colour schemes, and any scrolling animation MUST respect reduced motion. [FR-292, FR-288]
24. SR-24: The new parts MUST be checked in a real browser at 1280×800 and 412×915, and in the dark colour scheme. [FR-289, FR-291, FR-292]
25. SR-25: D-53 MUST first be reproduced in the running app, in the card list and the grid, and the result recorded. Only if it happens MUST it be fixed, so that the next selection switches the view as usual while a title click still keeps the Organizer open. No cause is assumed. (The nearest product requirement: the work area's views.) [FR-13]
26. SR-26: `docs/user/handbook/views/organizer.md` MUST no longer say the resource tree lists documents first and folders after them: the tree orders a folder's items by their position, folders and documents mixed. [FR-283]
27. SR-27: A stored arrangement is unrecognised when it has a valid id and name but holds a source or axis value this version does not know, or an unknown field at any depth. It MUST be kept unchanged through every configuration write, listed as unavailable with a reason in text, never applied, and still renameable and deletable. Renaming MUST change only its name and keep everything else, and a test MUST show it. It MUST NOT stop the project from being listed or opened, or make any other read of the project's configuration fail. This MUST NOT loosen what this version refuses in API input or in what it writes itself. A list over 50 arrangements, a name over 100 characters and other malformed entries, such as a non-UUID id, are not covered and are refused as today. [FR-183, FR-294]
28. SR-28: Activating a document in the Timeline's "No date" group, the two lists or the table MUST select it and keep the Timeline open, and MUST NOT open the date panel or the editor. In the lists it MUST also mark the document's other place and bring it into view. [FR-285, FR-289]
29. SR-29: A project type's or module's seed MUST NOT supply a new order value. The seed check MUST refuse it clearly, as it refuses other unsupported values. [FR-294]
30. SR-30: Release condition: a release MUST NOT be cut from main before this feature merges, and an install built from main MUST be updated before it opens a project holding a new order value. [FR-294]

## Areas changed

- `docs/areas/organizer.md`: the order choices, the "No date" column, the folder group and drag rules.
- `docs/areas/organizer-arrangements.md`: the new stored order values, their reading and availability, and unrecognised arrangements.
- `docs/areas/work-area.md` (new): the Timeline's "No date" group and comparison.

## Out of scope

- D-58, compile's order when a folder and a document tie. It stays logged.
- Gap labels and row ordering on the existing Timeline chart.
- The resource tree's and compile's ordering.
- D-59, a drag in "Folders first" moving folders ahead of documents in the tree. Today's drag behaviour there is unchanged.
- Seeding the new orders from a project type or module.

## Decisions

- D-53 is part of this feature, reproduced before any fix. (Owner, 2026-12-28) Evidence: [research/spec-evidence.md#scope](research/spec-evidence.md#scope)
- D-58 is logged only and out of scope. (Owner, 2026-12-28) Evidence: [research/spec-evidence.md#scope](research/spec-evidence.md#scope)
- The handbook's sentence on the tree's order is corrected. (Owner, 2026-12-28) Evidence: [research/spec-evidence.md#handbook](research/spec-evidence.md#handbook)
- OQ-297: an unreleased build of today's main may refuse a project holding a new order value. In exchange, this version keeps and tolerates arrangements it does not recognise (SR-27), and SR-30 is the release condition. The new orders get their own stored values. Rejected: no tolerance, a disguised field axis, and a separate setting. (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#older-versions](research/spec-evidence.md#older-versions)
- OQ-298: a range is rounded down, in the units SR-10 names, and a shortest of zero is written as is. (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#gap-ranges](research/spec-evidence.md#gap-ranges)
- OQ-299: today's drag behaviour in "Folders first" stays, logged as D-59. (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#folders-first-drag](research/spec-evidence.md#folders-first-drag)
- OQ-300: Event End Date follows Event Date's rules when the Timeline fields are off. (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#end-date](research/spec-evidence.md#end-date)
- OQ-301: an open grid returns to its default order, with no message, when its custom date field is deleted or changed to another type. (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#owner-answers](research/spec-evidence.md#owner-answers)
- OQ-302: the 500-card limit keeps the cards today's order would keep. (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#card-limit](research/spec-evidence.md#card-limit)
- OQ-303: "No date" is always shown; the folder group only when there are folder cards. (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#owner-answers](research/spec-evidence.md#owner-answers)
- OQ-304: activation selects and stays in the Timeline (SR-28). (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#owner-answers](research/spec-evidence.md#owner-answers)
- OQ-305: seeding the new orders is out of scope. (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#owner-answers](research/spec-evidence.md#owner-answers)
- SR-27 does not cover over-limit or malformed entries. Accepted cost: the limits of 50 arrangements and 100 characters cannot be raised later without locking out people on this version. Rejected: covering the two limits, since nothing planned needs it. (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#owner-answers](research/spec-evidence.md#owner-answers)
- A saved arrangement's order counts as chosen when the source changes. Rejected: starting fresh, which would discard a deliberately saved order. (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#owner-answers](research/spec-evidence.md#owner-answers)
- The owner confirmed that an unrecognised arrangement can be renamed, changing only its name. (Gate 5, 2026-12-28) Evidence: [research/spec-evidence.md#owner-answers](research/spec-evidence.md#owner-answers)
- Gaps show in the comparison's two lists as well as in its table. SR-12 had said the table only; it now keeps them off the existing chart and no longer off the lists. (Owner, 2026-12-28) Evidence: [research/spec-evidence.md#gaps-after-the-in-app-check](research/spec-evidence.md#gaps-after-the-in-app-check)
- An overlapping gap reads "about the same period" where either date is approximate, and "same period" where neither is. (Owner, 2026-12-28) Evidence: [research/spec-evidence.md#gaps-after-the-in-app-check](research/spec-evidence.md#gaps-after-the-in-app-check)
- A gap between two dates given to the day is one count in days, months or years by its size, never hours. FR-290 is replaced by FR-297 ([AMD-3](../../amendments/3-telling-gaps-between-days-use-larger-units.md)). Accepted cost: odd days are dropped at longer distances. (Owner, 2026-12-28) Evidence: [research/spec-evidence.md#gaps-after-the-in-app-check](research/spec-evidence.md#gaps-after-the-in-app-check)

## Unverified

- Statements about behaviour before this feature come from reading code, except where the evidence or a task record says something was run.
- Whether a Timeline with 500 documents stays responsive outside one run of each step on a development server ([task-18](research/experiments/task-18.md)).
- Home-network second device and Android: nothing here claims them.

## Outcome

Branch `feat/telling-and-date-order`.

**Verified**, as recorded in [task-18.md](research/experiments/task-18.md) by
the pipeline lead, on made-up projects. The first build is `5ac76ecb`; the fixed
build is `8995fdac`.

- `pnpm test:e2e` on the fixed build: 379 passed, 1 skipped. `pnpm knip` still
  exits 1, with none of the ten lines this feature had added.
- Every other CI check and build on the fixed build, `test:ci` included.
- App checks under `pnpm dev` in Chromium: desktop, phone width, dark and light
  schemes, keyboard use and reduced motion. Several were run on the first build
  only; the record says which.
- 500 documents, one run of each step on the first build's development server:
  all 500 were in the lists and the table.
- SR-16: release 2.3.0 opens a project holding the new order values and keeps
  them through a save; a build of `1fcc557c` lists it as "Cannot be opened".
- SR-27: unrecognised arrangements are shown unavailable with a reason and not
  applied, and renaming one changed only its name on disk.
- D-53 was reproduced before any fix ([task-1.md](research/experiments/task-1.md))
  and passed afterwards in the card list, the grid and the chronological grid.

**Found and fixed in the check:** a grid card picked up and dropped in place
could be written to a shorter neighbouring row (seen in Storybook). The
nearest-centre rule the grid then used is also on `main` at `1fcc557c`, where
this was not run. Release 2.3.0 has no grid.

**Found and fixed in code review** (`4684ee42`): with a long comparison table, hidden
text stretched the page and scrolling moved the app off screen; and a
chronological order could stay applied after a source change when folder details
could not be read. `pnpm test:e2e` then gave 381 passed, 1 skipped.

**Also fixed** (`adcb4d72`), already on `main`: filtering a large folder in the
Organizer stretched the page in the same way. The final `pnpm test:e2e` gave 383
passed, 1 skipped.

**Changed after approval:** FR-290 is replaced by FR-297
([AMD-3](../../amendments/3-telling-gaps-between-days-use-larger-units.md)).

**Not verified:**

- A screen reader.
- A second device over home-network sharing, and Android.
- Safari and Firefox.
- `pnpm smoke:sharing`, the hosted smoke run book and this branch's packaged
  desktop app were not run; the task list cites none of them.
- Responsiveness with 500 documents in a production or packaged build.

**Release condition (SR-30):** no release is cut from `main` before this feature
merges, and an install built from `main` is updated before it opens a project
holding a new order value.

**Defects closed:** D-53. D-58 and D-59, found while specifying this feature,
stay open.

**Commits:** the co-author lines of the commits for tasks 2 to 17 name Claude
Sonnet 5.6.
