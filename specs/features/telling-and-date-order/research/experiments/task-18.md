# Task 18: in-app checks and version runs

Run by the pipeline lead on 2026-12-28, on made-up projects: a small one (11
items with varied dates, two unrecognised arrangements) and one of 500
documents with random dates. "First build" is `5ac76ecb`; "fixed build" is
`8995fdac`, which holds the fixes below. Its files were checked just before
they were committed.

## Automated checks

| Check           | First build                                          | Fixed build                     |
| --------------- | ---------------------------------------------------- | ------------------------------- |
| `pnpm test:e2e` | 368 passed, 2 failed, 1 passed on a retry, 1 skipped | 379 passed, 1 skipped           |
| `pnpm knip`     | exits 1, ten of its lines new from this feature      | exits 1, none of those ten left |

On the fixed build these also passed: root `format:check`; frontend typecheck,
lint (0 errors), `check:no-hex`, `test:ci` (16,228 passed, 8 expected failures,
1 skipped) and `build`; and the cli and electron typechecks, tests and builds.

The test that needed a retry was `metadata-sidebar.e2e.spec.ts:247`. It was not
investigated and passed first time in the second full run.

## In the app (`pnpm dev`, Chromium)

| Check                                                                                                                                                                                 | Build | Result                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | --------------------------------------- |
| Unrecognised arrangements (SR-27): project listed and opens, both shown unavailable with a reason, not applied; after saving another and renaming one, only that name changed on disk | First | Pass                                    |
| Order choices, "No date" and "Folders" columns, date not understood (SR-14, SR-20), 1280×800, dark                                                                                    | First | Pass                                    |
| "As written" keyboard drag moves only the dragged card; focus returns, visible (SR-22, SR-23)                                                                                         | First | Pass                                    |
| Chronological drag: within a row writes nothing and says why; to another row writes the status only (SR-21)                                                                           | First | Pass                                    |
| Card dropped where it was picked up writes nothing (SR-21)                                                                                                                            | First | Fail in Storybook, see fix 7            |
| The same, six cards by keyboard and one by mouse                                                                                                                                      | Fixed | Pass                                    |
| D-53 in list, grid and chronological grid, after one and two title clicks (SR-25)                                                                                                     | First | Pass                                    |
| Timeline "No date" group; comparison lists, lines, table, jumps and gaps                                                                                                              | First | Pass, except the layout in fixes 1 to 3 |
| The same table at both sizes, and the new gap wording                                                                                                                                 | Fixed | Pass                                    |
| Narrowing to a folder by keyboard                                                                                                                                                     | First | Pass, except the faint focus in fix 4   |
| Activating a place marks, focuses and shows the other one; the Timeline stays open (SR-28)                                                                                            | Both  | Pass                                    |
| Reduced motion: the scroll is immediate                                                                                                                                               | First | Pass                                    |
| Light scheme: lowest text contrast in the comparison 5.6:1                                                                                                                            | First | Pass                                    |
| Phone width 412×915: table only, no sideways scroll; undated and folder cards identified                                                                                              | First | Pass, except word breaks (fix 1)        |
| Timeline fields turned off with a grid ordered by Event End Date: source and rows kept, order back to "Folders first"; the saved arrangement gives the reason (SR-17, SR-18)          | Fixed | Pass                                    |

Contrast in the dark scheme was measured by the end-to-end suite, not by hand.
Accessible names were read by finding every control by role and name; no screen
reader was run.

## 500 documents

Development server, one run each, first build: Timeline opened in 87 ms, the
lists in 185 ms and the table in 208 ms; all 500 documents were in each. Moving
to a document's other place started within 80 ms. Scrolling the lists took a
median of 8.3 ms a frame, 10.2 ms at worst. Names are 14px. With random dates
the lines merge into a solid band; the "back" and "ahead" labels stay readable
and the selected line stands out.

## Older versions (SR-16)

Packaged apps, each with its own data folder and a copy of a project holding
"As written", chronological order by Event Date, by Event End Date and by a
custom field, and a plain "order".

|                                | Released 2.3.0                                                                   | Build of `1fcc557c`                       |
| ------------------------------ | -------------------------------------------------------------------------------- | ----------------------------------------- |
| Expected                       | Opens, keeps the values                                                          | Refuses the project                       |
| Project listed                 | Yes                                                                              | Yes, as "Cannot be opened", with a reason |
| Project opens                  | Yes                                                                              | No                                        |
| Arrangements listed or applied | No: it predates them                                                             | Not reachable                             |
| After a save                   | A project setting was changed and saved; all five arrangements identical on disk | No save possible; unchanged on disk       |

Both are as expected.

## Fixes from the in-app check

The jsdom test for fix 3 failed before the change. The Playwright cases for
fixes 1 to 5 were typechecked and linted but not run by the implementer, whose
sandbox has no Chromium.

1. Observed: comparison table names and dates broke mid-word ("Childhoo/d", "understoo/d") at 1280×800 with both sidebars open and at 412×915. Changed: fixed column widths, one set per width, with `break-word`, so only a word wider than its column breaks.
2. Observed: a three-digit place number wrapped. Changed: the number column is `4ch` wide and does not wrap. That width was too small: see fix 9.
3. Observed: activating a place scrolled the other one only just into view, cutting off its details. Changed: it is scrolled to the centre; reduced motion still turns the animation off.
4. Observed: keyboard focus in the folder picker's open list showed only as a faint fill. Changed: a 2px inset `focus-visible` outline in `gw-primary` on every item of the list.
5. Observed: two cases in `organizer-view.e2e.spec.ts` failed on every try. Changed: the reorder case waits for the "is over the list" announcement and for the dragged copy to move, and both cases find the drag handle inside its grid cell. Both cases still failed afterwards: see fixes 11 and 12.
6. Observed: knip reported ten exports of the feature that nothing imports. Changed: none of the ten is exported.

A second round of measurements in Chromium led to the fixes below. The unit
tests for fixes 7 and 8 failed before the change and pass after it. The
Playwright cases and the story were not run by the implementer.

7. Observed: with Status rows and chronological columns, picking up a card in a 610px cell and dropping it at once wrote the 96px row above (`status` = Final). Changed: over cells, collision detection picks the cell holding the card's centre, else the nearest, the rule the keyboard moves already used.
8. Observed: gap wording differed from SR-10 as amended (AMD-3). Changed: two dates to the day are one count in days, months or years; an overlap with an approximate date reads "about the same period".
9. Observed: `4ch` measured 26px and "8888" 31.2px. Changed: the number column is `2.5em` wide.
10. Observed: at 412px the long-names story gave the table 364px and the app 396px, and "written", "Chronological" and "Aftermath" broke in the story. Changed: the story takes back the preview padding, and the phone column shares were retuned. The end-to-end suite has since passed on it.
11. Observed: the pointer case of the folder picker failed in the in-dialog story, where the trigger keeps `:focus-visible`. Changed: the case uses a story outside a dialog.
12. Observed: the As written reorder case failed because the list scrolls on ArrowDown, and the chronological case expected a column in an announcement that names only the row. Changed: both wait for the dragged copy to move relative to the grid's card.
13. Added: an end-to-end case that a card dropped where it was picked up writes nothing.

Fixes 14 and 15 came from the code review.

14. Observed: with 500 documents, Timeline, Compare orders, Table, the document was 35124px high at 1280×800 and 63485px at 412×915, and wheel scrolling moved the app shell off screen. With `position: relative` on `.timeline-comparison` it was 800px. Changed: that rule. An end-to-end case covers both sizes.
15. Observed: after a source change to "This folder" whose folder read failed, a chronological order that no document offered stayed applied (SR-14). Changed: a failed folder read counts as settled, and the order is checked against the fields the documents offer. The unit tests for the failed read and for the pending read followed by a failure failed before the change and pass after it.

16. Observed: with a 50-document folder in the Organizer, Rows None and a word-count filter that kept all 50 cards, the document was 3755px high at 1280×800, and scrolling it moved the app shell off screen. Each card's hidden "Clear filters to reorder cards" text, and the grid's hidden "Rows" header, had `body` as `offsetParent`. This is also on main, and was found while checking fix 14. Changed: `position: relative` on the Organizer's scroll container. An end-to-end case covers 1280×800 and 412×915; it was not run by the implementer.
17. Observed: "drags in chronological order by keyboard" failed 26 of 40 repeats. A key sent as soon as the pick-up was announced moved the card in 3 of 16 runs, and after a 50ms pause in 16 of 16; dnd-kit adds its keydown listener in a `setTimeout` after the lift. Changed: every keyboard drag in `organizer-view.e2e.spec.ts` pauses 100ms after the announcement. No app code changed.

Fixes 14 and 15 came from a code review and are in `4684ee42`. On that code
`pnpm test:e2e` gave 381 passed and 1 skipped. In the app, with 500 documents in
the table, the document was as high as the window at both sizes, and scrolling
reached the last row with the app in place. Fix 15 was not exercised in the app.

Fixes 16 and 17 are in `adcb4d72`. On that code `pnpm test:e2e` gave 383 passed and
1 skipped, each keyboard drag case passed 40 of 40 repeats, and `test:ci` gave
16,231 passed, 8 expected failures and 1 skipped. In the app, the filtered
50-card folder kept the document at window height at both sizes, and a dragged
card followed the pointer in the list and the grid.
