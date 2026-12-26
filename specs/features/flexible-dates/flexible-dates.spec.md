# Flexible dates

**Requirements:** [flexible-dates.requirements.md](flexible-dates.requirements.md)
**Evidence:** [research/spec-evidence.md](research/spec-evidence.md)

## Overview

Date fields hold a decade, year, month, day or time, approximate or not, BCE or
CE, typed into one box, for the writers in the
[pitch](flexible-dates.pitch.md). A **date field** is Event Date, Event End Date
or a custom field of type date; **understood** text is what the reader accepts;
**kept text** is any other stored value.

Surfaces: desktop browser, phone width, dark scheme (SR-18), packaged desktop
app (SR-11), home-network sharing on a second device (hardware), Android device
(hardware). Defects, in builds with this feature: D-45, D-48 and D-49 fixed
(SR-12, SR-25, SR-1, SR-7, SR-19); D-46 and D-50 fixed for date fields (SR-14,
SR-16); D-47 partly (SR-6, SR-8), as imported dates stay not understood
(FR-273).

## Goals

- No date is shown or worked out more precisely than given.
- Every consumer agrees on a value's meaning and order.
- A writer can see how text was read and why a date sits where it does.
- Stored days and times read as before.
- No stored value stops a view opening.

## Non-goals

- A "No date" group, order comparison or Organizer date order
  (`telling-and-date-order`).
- Seasons, centuries, ranges, relative time, invented calendars, calendar
  conversion.
- Cited-source dates, and record created and updated times.
- Non-English month names.
- Date fields in the Narratives tab; a date shown there stays a Text field.
- Previewing readings when a field's type changes to date.

## Spec requirements

1. SR-1: There MUST be one reader (text to date, or not understood), one display
   formatter and one comparison, pure and importable by the web app, the native
   (Android) backends and the CLI. Every consumer in
   [the consumer list](research/spec-evidence.md#consumers) that interprets a
   date value MUST use them. None MUST use `Date` or `Date.parse` to read,
   order or show a date field's value. [FR-274, FR-282, FR-279]
2. SR-2: The reader MUST trim, collapse inner spaces, ignore case, and accept
   only the whole of a string in this grammar. A year or decade under 1000
   needs an era at every precision, except in the `YYYY-MM-DD` forms.
   [FR-268, FR-269, FR-270]

   | Part | Accepted |
   | --- | --- |
   | Approximate prefix, optional | `c.`, `c`, `ca.`, `ca`, `circa`, `about`, `approx.`, `approximately`, `~`; the space after it is optional (`c.1850`, `c1850`, `~1850`) |
   | Era | `BCE`, `BC`, `CE`, `AD`, with or without dots, after the year; `AD` may also precede it. None means CE |
   | Year | 1 to 9999. `0` is not a year |
   | Month name | English, in full or its first three letters, with or without a full stop, and `Sept` |
   | Year precision | a year |
   | Month precision | month name, optional comma, year |
   | Day | `12 March 1847`, `12 March, 1847`, `March 12, 1847` or `March 12 1847` (ordinals such as `12th` allowed); or `YYYY-MM-DD` with no era |
   | Day with a time | a day, then a space, comma or `at`, then `H:mm` or `HH:mm` on the 24-hour clock (`9:30`, `21:30`), or `h:mm` with `am`, `pm`, `a.m.` or `p.m.`, the space before it optional; or `YYYY-MM-DDTHH:mm` |
   | Decade | optional `the`, a multiple of ten that is not a multiple of 100, then `s`, `'s` or `’s` (U+2019), optional era |
   | Explicit decade | optional `the`, a multiple of ten (including `0` and multiples of 100) and `s`, `'s` or `’s`, then `decade`, optional era (`the 1800s decade`, `0s decade CE`) |

3. SR-3: The reader MUST NOT accept, among others: `the 1800s`, `1900's`,
   `2000s`; `03/04/1850`, `25/12/1850`, `1847-03`; `'80s`; `185`, `March 850`,
   `12 March 850`, `850s`; a day its month never has (30 February); seconds or
   a time zone (so both Scrivener forms). 29 February is accepted only in a
   leap year by the Gregorian rule, applied to all years, with BCE years
   counted as in SR-4 (1 BCE and 5 BCE are leap years). [FR-270, FR-273]
4. SR-4: Years MUST be numbered as historians do, with no year zero: 1 BCE is
   followed by 1 CE. Day arithmetic and ordering MUST run through that step
   (internally, BCE year n is year 1 minus n). A CE decade `Ns` MUST cover years
   N to N+9 (N = 0: years 1 to 9). A BCE decade `Ns BCE` MUST cover years N+9
   BCE down to N BCE and start on 1 January N+9 BCE (N = 0: 9 to 1 BCE).
   [FR-268, FR-269, FR-282]
5. SR-5: An understood date MUST be stored as below, prefixed `c. ` when
   approximate. A CE year or decade under 1000 carries `CE` in every form but
   the ISO ones. Each stored form MUST read back to the same date. [FR-268,
   FR-269, FR-272]

   | Precision | CE | BCE |
   | --- | --- | --- |
   | Decade | `1880s`, `1800s decade`, `850s CE`, `800s decade CE` | `480s BCE`, `400s decade BCE` |
   | Year | `1847`, `850 CE` | `200 BCE` |
   | Month | `March 1847`, `March 850 CE` | `March 44 BCE` |
   | Day | `1847-03-04`, `0850-03-04` | `15 March 44 BCE` |
   | Time | `1847-03-04T21:30` | `15 March 44 BCE 21:30` |

6. SR-6: Text that is not understood MUST be stored exactly as typed. A stored
   value is a date if and only if the reader accepts it (a non-string never
   is); nothing else MUST mark the difference. Loading, viewing or committing
   an unchanged box MUST NOT rewrite a stored value. A separately stored
   `storyTime` MUST NOT be read or removed. [FR-272, FR-273, FR-276]
7. SR-7: The display form MUST be: `1880s`, `1800s decade`, `1847`, `850 CE`,
   `March 1847`, `12 March 1847`, `12 March 1847, 21:30`, with ` BCE` or `c. `
   where they apply; a CE year or decade under 1000 carries `CE`
   (`4 March 850 CE, 21:30`). Each MUST read back to the same date and MUST NOT
   depend on the device's locale or time zone. The merge dialog
   (`MergeDialog.tsx`) MUST show date-field values this way, or the kept text;
   the merge keeps the stored value. [FR-271, FR-273]
8. SR-8: Every date field, in the resource and folder sidebars, MUST be one text
   box whose visible label and accessible name are the field's current label.
   It replaces the date and time pickers. It MUST show the display form for an
   understood value and the stored text otherwise, with autocorrect and
   auto-capitalisation off. [FR-270, FR-281]
9. SR-9: While the writer types, a read-back below the box MUST update and
   MUST be tied to the box for screen readers, announced politely:
   `Read as <precision>: <display form>. <CE or BCE>.` then `Approximate.`
   when it is; the era sentence is left out when the display form states the
   era (`Read as year: c. 200 BCE. Approximate.`). Precision is `decade`,
   `year`, `month`, `day` or `day and time`. A decade adds its years, for
   example `Read as decade: 1880s (1880 to 1889). CE.` or
   `Read as decade: 480s BCE (489 to 480 BCE).` [FR-270]
10. SR-10: For text that is not understood the read-back MUST give the message
    of the first row that fits: [FR-270, FR-273]

    | Typed | Message |
    | --- | --- |
    | A multiple of 100 plus `s`, without `decade` | `Not understood. "1800s" could mean a century, which GetWrite does not support yet. For 1800 to 1809, write "the 1800s decade".` using the writer's number, era and that decade's years, and adding `CE` under 1000 where no era was typed (`the 800s decade CE`) |
    | All-numeric: after removing any approximate prefix, era and time, what is left is two or more groups of digits separated by `/`, `.`, `-` or spaces, at least one of them of one or two digits, and not `YYYY-MM-DD` | `Not understood. Write the month as a word, for example 12 March 1847.` |
    | Would be accepted with `CE` added after its year or decade | `Not understood. A year under 1000 needs CE or BCE, for example 850 CE.` |
    | Anything else | `Not understood.` |

    So `03/04/1850 21:30`, `c. 03/04/1850` and `1847-03` get the second message
    and `1847-1850` the last. In a sidebar each message ends
    `It will be kept as typed and left out of date order.` A box holding stored
    kept text MUST show that it is not understood without being focused, not by
    colour alone.
11. SR-11: The box MUST commit only on Enter or when focus leaves it, including
    on selecting another item or changing view; never on a keystroke. A commit
    MUST write to the item and field the text was typed for. Escape MUST restore
    the stored value without writing. Committing an empty box clears the value.
    A failed save MUST be reported as other sidebar saves are. For closing or
    quitting the desktop window, the box MUST register a `queued` flusher with
    `registerSaveFlusher` (`src/lib/pending-saves.ts`) that commits uncommitted
    text and passes the sidecar write to `trackSave` (false on failure). On
    closing or reloading a browser tab it MUST commit on `beforeunload` without
    holding the page; the browser may cancel that write, and a crash loses the
    text. In the folder sidebar a commit updates only the draft that Save
    writes; an unsaved draft is lost on close, as today. [FR-270]
12. SR-12: An end date MUST be worked out from a Duration only when the start is
    a day or a day with a time, by calendar arithmetic with no time zone. The
    result is cut to the start's precision, with `c. ` if the start has it. Any
    stored Event End Date (anything but absent, null or empty), kept text
    included, means none is worked out. With none stored, the sidebar MUST show
    the worked-out value under an empty Event End Date box, or say that none is
    worked out from a date vaguer than a day. Typing a value stores it; emptying
    the box returns to the worked-out one. A start that is kept text gives no
    end. [FR-271, FR-273]
13. SR-13: Position is the start of the period. The comparison MUST order by
    position; then decade, year, month, day, day and time; approximate marks
    ignored; then resource-tree order. [FR-282]
14. SR-14: The evaluator MUST apply SR-13 positions to a field only when the
    project's schema (stored, else default) types it `date`; other fields are
    unchanged. A queried value is read by SR-2 and covers its whole period, its
    approximate mark ignored. "Is on", "before", "after", "between" and "in the
    last" follow FR-279; `gte` and `lte` in a hand-written query mean not before
    the period starts and not after it ends; `in` means "is on" any listed
    value; `ne` means not "is on". "In the last" keeps its present spans and
    local zone, compared as local calendar time. A date comparison on kept text
    is neither true nor false: it stays so under `not`, and `and` and `or`
    combine it in the usual three-valued way. A resource matches only when the
    whole query is true. With no value (absent, null or empty text) a date
    comparison is false and `ne` true. `contains`, `matches` and `exists` act on
    the stored value as today. [FR-273, FR-279]
15. SR-15: Evaluation MUST fail with a message, never return an empty or
    string-compared result, when a date comparison's queried value is empty, not
    text or not understood (the amount and unit of "in the last" keep their own
    check). An unreadable schema MUST fail only a query with a condition on a
    field whose type comes from the schema, meaning any field that is not a
    built-in query field (`query-intrinsics.ts`). In the goal filter a failure
    is the existing "unavailable" state. [FR-279]
16. SR-16: Value boxes for date fields in the query builder, including both
    ends of "is between", MUST follow SR-8 to SR-10 and commit on Enter or focus
    leaving. A condition whose box is empty or not understood MUST NOT be saved
    or applied, or dropped from the query; beside the box it says `Enter a
    date.` or the SR-10 message. Reopening a saved query with such a value MUST
    show the condition with the stored value in its box (a non-text value as
    text), that message, and the evaluation error in place of results; save and
    apply stay refused until the writer corrects or removes it. A saved "is
    between" MUST reopen with both values shown. `createdAt` and `updatedAt`
    keep their date pickers, stored values, calendar-day comparison and "in the
    last" behaviour. [FR-279]
17. SR-17: The Timeline MUST place each item whose Event Date is understood at
    its position on an axis that works for BCE and long spans. Items in equal
    positions within one folder's row MUST be in tree order; items in different
    rows follow row order. Both hold as drawn and in keyboard order. Axis labels
    MUST carry the year (and BCE), MUST NOT collide into one unreadable run at
    long spans, and no label MUST be finer than the span needs.
    [FR-271, FR-282, FR-277]
18. SR-18: An item coarser than a day, or approximate, MUST be drawn as a
    dashed-outline bar with a light fill, with a minimum width that keeps the
    dashes visible, distinct from the solid bar, the pin and the diagonal
    "Outline" hatch. The outline MUST reach 3:1 contrast in both colour schemes
    and MUST NOT be red. Its label and accessible name MUST include the display
    form. With no end, it spans its period. A stored end that is a day includes
    that whole day; a coarser end runs to the end of its period; a timed end is
    its position. With a worked-out end the bar's length MUST be exactly the
    Duration, so a one-day event is not drawn as two. A bar is dashed if its
    start or end is vague. An end that is not understood, or whose period
    finishes before the start's position, is not drawn. [FR-277]
19. SR-19: No gap label MUST be shown between two items unless both are exact
    days or times. The tooltip MUST show the display form (no invented time,
    with the year), and no Duration row or "Point event" for a vague date with
    no stored Duration. `TimelineView/STYLE.md` MUST be updated to match.
    [FR-271]
20. SR-20: The Timeline MUST say how many items it leaves out because their
    Event Date is not understood (`1 date not understood`,
    `2 dates not understood`), whatever the POV filter and also when no item is
    drawn. [FR-277]
21. SR-21: Activating an item (click, tap, Enter, Space or a screen reader's
    activate) MUST, besides selecting the resource as now, open a labelled panel
    in the Timeline that is announced, stays without hover, and can be closed by
    a button and Escape, returning focus to the item. For an image or audio
    item the Timeline MUST stay open; selecting media anywhere else still opens
    the media view. It MUST show: the name;
    the date in its display form; `Placed at <day>` (`<day>, <time>` for a timed
    date)`, the start of the <decade, year, month, day or minute>`; and `Dates
    are ordered by where their period starts. On equal starts the broader date
    comes first. Approximate marks do not move a date. BCE comes before CE.
    Equal dates in the same row follow the order of the resource tree.` All of
    it MUST work at
    412 pixels wide. [FR-278]
22. SR-22: An Organizer card body showing a date field MUST show the display
    form, or the kept text. [FR-271, FR-273]
23. SR-23: A template value placed in a date field MUST pass through the reader
    after substitution, and so MUST a replacement value typed in the existing
    field type change dialog when the new type is date; each is stored per SR-5
    or SR-6. [FR-274, FR-273]
24. SR-24: The default labels MUST be "Event Date" and "Event End Date". On
    loading a project (the same path on web, desktop and Android), a build with
    this feature MUST change a stored label exactly equal to "Story Date" or
    "Story End Date" on `storyDate` or `storyEndDate` to the new one, once. That
    it ran MUST be recorded only when a stored schema was found and handled or
    this build first creates one; so a later rename is kept, and a label an
    older build writes into a schema-less project is still renamed. Keys, values
    and other labels MUST NOT change. The Timeline empty state, the feature
    toggle text and the query builder MUST use the new or current names.
    [FR-280]
25. SR-25: A kept or unexpected value MUST NOT stop the sidebar, Timeline,
    Organizer, Narratives tab or a query from opening. [FR-273]
26. SR-26: The in-app help and the handbook pages listed in
    [the evidence](research/spec-evidence.md#documentation) MUST be corrected.
    The handbook MUST tell writers to update every install before sharing or
    copying a project. The narratives page MUST keep advising a Text field for a
    telling's date that is to appear in that tab, and MUST NOT say that a Date
    field cannot take `c. 1850`. [FR-270, FR-280]

## Areas changed

- `docs/features/data/metadata.md`: date values, stored forms, kept text.
- `docs/features/word-count-goals.md`: date conditions in the goal filter.
- `docs/features/organizer-grid.md`: date fields in card bodies.
- `docs/architecture/code-map/models.md`: reader, comparison, query pipeline.
- `docs/glossary.md`: date, precision, position, kept text.
- No `docs/areas/` exists; no page covers Timeline or queries.

## Out of scope

- Converting imported Scrivener dates.
- Reporting kept text in query results or goal totals.

## Decisions

- OQ-281: older builds may fail on or overwrite a new date; accepted, with
  handbook advice (SR-26) and no guard release or separate storage.
  (Gate 5, 2026-12-24) Evidence: research/spec-evidence.md#older-builds
- OQ-282: leap days follow the Gregorian rule in all years. (Gate 5, 2026-12-24)
  Evidence: research/spec-evidence.md#leap-days
- A year under 1000 needs an era, ISO forms excepted. (Gate 5, 2026-12-24)
  Evidence: research/spec-evidence.md#era
- The Narratives tab lists no date fields. (Gate 5, 2026-12-24) Evidence:
  research/spec-evidence.md#narratives
- A type change to date previews no readings. (Gate 5, 2026-12-24) Evidence:
  research/spec-evidence.md#type-change
- A worked-out end's bar is exactly the Duration; the sidebar's end stays as
  computed today. (Gate 5, 2026-12-25) Evidence:
  research/spec-evidence.md#one-day-bar
- Activating an image or audio item on the Timeline keeps the Timeline open and
  shows its panel (SR-21); selecting media anywhere else still opens the media
  view. Otherwise its panel is never seen. (Owner, 2026-12-25) Evidence:
  research/experiments/task-24.md
- The SR-9 read-back does not repeat an era the display form already states;
  other CE dates still end `CE.`. The owner saw the doubled form on a second
  device and it read as an error. (Owner, 2026-12-26) Evidence:
  research/experiments/task-24.md
- On the Timeline, tree order between equal positions applies within a folder's
  row; items in different rows follow row order, drawn and by keyboard (SR-17).
  Each folder has its own row, and tree order across rows would make keyboard
  focus jump between rows. (Gate 8, 2026-12-26) Evidence:
  [AMD-2](../../amendments/2-timeline-equal-dates-follow-tree-order-within-a-row.md)

## Unverified

- Older-build behaviour is inferred.
- Whether an older build keeps the SR-24 record.
- Stored values with seconds or `Z` become kept text; none searched.
- SR-11 in practice; no Android close signal.
- Timeline cost and legibility over millennia; SR-18 contrast.
- Safari and Firefox.

## Outcome

Branch `feat/flexible-dates`; no pull request yet.

**Verified**, as recorded in
[task-24.md](research/experiments/task-24.md), which gives each check and its
commit:

- The end-to-end suite, on `ff4ac342`.
- App checks by the pipeline lead: desktop browser, phone width, dark scheme,
  queries, home-network sharing (`pnpm smoke:sharing`) and the unpacked desktop
  app closing and quitting with uncommitted text. Some were not repeated on
  `c25bfed2`.
- Owner hardware checks, on builds from `c25bfed2`: a second device over
  home-network sharing and the Android app.
- The SR-9 era wording changed after `c25bfed2` and the hardware checks. It is
  covered by unit tests.

**Not verified:**

- Safari and Firefox.
- Older builds opening a project with new-form dates, including whether they
  keep the SR-24 record.
- Timeline cost over very long spans.
- An audio item on the Timeline in the running app; component tests cover it.
- Stored values with seconds or `Z`: none searched.
- Uncommitted text when Android stops the app.

**Defects closed:** D-45, D-48 and D-49; D-46 and D-50 for date fields. All
five were filed and removed on this branch. D-47 stays open.
